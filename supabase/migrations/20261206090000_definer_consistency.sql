-- Review of the security definer functions, 6 Dec 2026.
--
-- 1. Every rights check now treats an account like current_role() and current_org_id() do: an account that
--    must still change its first password, or (for hospital staff) whose address is blocked, has no rights.
--    The platform owner stays exempt from address blocks, as before.
-- 2. Undoing an asset import records the name of the signed-in account, not a name the app sends.
-- 3. pg_net moves out of the public schema (its functions stay in schema net, so the scheduled jobs that
--    call net.http_post are unchanged).

create or replace function public.is_platform_admin() returns boolean language sql stable security definer
  set search_path = public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and active=true and role='ADMIN'
    and organization_id is null and not password_change_required)
$$;

create or replace function public.is_asset_manager() returns boolean language sql stable security definer
  set search_path = public as $$
  select public.is_platform_admin() or (public.current_org_id() is not null and exists (
    select 1 from public.profiles p
     where p.id = auth.uid() and p.active
       and (p.role = 'ADMIN' or (p.role = 'STERILIZATION' and p.supervisor))))
$$;

create or replace function public.platform_list_departments()
  returns table(id uuid, organization_id uuid, name text, code text, active boolean)
  language sql security definer set search_path = public as $$
  select d.id, d.organization_id, d.name, d.code, d.active from public.departments d
   where public.is_platform_admin() or d.organization_id = public.current_org_id()
   order by d.name
$$;

create or replace function public.role_has_permission(p_permission text) returns boolean
  language plpgsql stable security definer set search_path = public as $$
declare
  me public.profiles%rowtype;
  overrides jsonb;
  supervisor_only constant text[] := array['asset.barcode.reissue','asset.create','asset.edit','asset.delete',
    'asset.duplicate','asset.usage.configure','asset.composition.manage','overview.view'];
  viewer_defaults constant text[] := array['asset.registry.view','asset.detail.view','stock.manage','issue.view',
    'history.view','reports.view','traceability.view','overview.view'];
  department_defaults constant text[] := array['asset.detail.view','department.workspace','department.dispatch',
    'issue.view','issue.create','history.view','counts.record'];
  sterilization_defaults constant text[] := array['asset.registry.view','asset.detail.view','asset.create',
    'asset.edit','asset.delete','asset.duplicate','asset.photos.manage','asset.barcode.reissue',
    'asset.usage.configure','asset.composition.manage','stock.manage','sterilization.workspace',
    'sterilization.receive','sterilization.prepare','sterilization.cycle','sterilization.deliver','issue.view',
    'issue.create','history.view','reports.view','traceability.view','counts.record','overview.view'];
  defaults text[];
  protected text[];
  unavailable text[];
begin
  if public.is_platform_admin() then return true; end if;
  -- current_org_id() is null for an inactive account, one that must change its password, or a blocked address.
  select * into me from public.profiles where id = auth.uid() and active and organization_id = public.current_org_id();
  if me.id is null or me.organization_id is null then return false; end if;
  if me.role = 'ADMIN' then return true; end if;
  if me.role = 'STERILIZATION' and p_permission = any (supervisor_only) then return me.supervisor; end if;
  case me.role
    when 'STERILIZATION' then
      defaults := sterilization_defaults;
      protected := array['asset.detail.view','sterilization.workspace','sterilization.receive',
        'sterilization.cycle','sterilization.deliver','history.view','traceability.view'];
      unavailable := array['department.workspace','department.dispatch','studio.manage'];
    when 'DEPARTMENT' then
      defaults := department_defaults;
      protected := array['asset.detail.view','department.workspace','department.dispatch','issue.create',
        'history.view'];
      unavailable := array['asset.registry.view','asset.create','asset.edit','asset.delete','asset.duplicate',
        'asset.photos.manage','asset.barcode.reissue','asset.usage.configure','asset.composition.manage',
        'stock.manage','sterilization.workspace','sterilization.receive','sterilization.prepare',
        'sterilization.cycle','sterilization.deliver','reports.view','traceability.view','overview.view',
        'studio.manage'];
    when 'VIEWER' then
      return p_permission = any (viewer_defaults);
    else
      return false;
  end case;
  if p_permission = any (unavailable) then return false; end if;
  if p_permission = any (protected) then return true; end if;
  select hs.role_permissions -> me.role::text into overrides
    from public.hospital_settings hs
   where hs.organization_id = me.organization_id
   order by (hs.id = 'state') desc, hs.updated_at desc
   limit 1;
  if jsonb_typeof(overrides) = 'array' then return overrides ? p_permission; end if;
  return p_permission = any (defaults);
end
$$;

-- The undo is recorded under the signed-in account's own name; p_by stays for the apps already installed.
create or replace function public.platform_undo_asset_import(p_org uuid, p_batch text, p_by text) returns integer
  language plpgsql security definer set search_path = public as $$
declare
  v_barcodes text[];
  v_ids text[];
  v_used integer;
  v_deleted integer;
  v_by text := (select nullif(btrim(name), '') from public.profiles where id = auth.uid());
begin
  if not public.can_import_assets(p_org) then raise exception 'forbidden'; end if;
  -- Runs with the owner's rights, so the trial lock the tables enforce is checked here too.
  if not public.is_platform_admin() and (select public.current_org_locked()) then
    raise exception 'hospital_locked';
  end if;
  perform 1 from public.asset_imports where organization_id = p_org and id = p_batch and undone_at is null for update;
  if not found then raise exception 'import_not_found'; end if;
  perform 1 from public.instruments where organization_id = p_org and extra->>'importBatch' = p_batch for update;
  perform 1 from public.instrument_sets where organization_id = p_org and extra->>'importBatch' = p_batch for update;
  perform 1 from public.instruments t where t.organization_id = p_org and t.set_id in (
    select s.id from public.instrument_sets s where s.organization_id = p_org and s.extra->>'importBatch' = p_batch)
    for update;
  select coalesce(array_agg(barcode), '{}') into v_barcodes from (
    select barcode from public.instruments where organization_id = p_org and extra->>'importBatch' = p_batch
    union all
    select barcode from public.instrument_sets where organization_id = p_org and extra->>'importBatch' = p_batch) b;
  select coalesce(array_agg(id), '{}') into v_ids from (
    select id from public.instruments where organization_id = p_org and extra->>'importBatch' = p_batch
    union all
    select id from public.instrument_sets where organization_id = p_org and extra->>'importBatch' = p_batch) i;
  select
    (select count(*) from public.instruments where organization_id = p_org and extra->>'importBatch' = p_batch
        and (coalesce(uses, 0) > 0 or coalesce(sterilizations, 0) > 0 or state not in ('IN_DEPARTMENT', 'IN_STOCK')
             or (set_id is not null and set_id not in (select id from public.instrument_sets
                  where organization_id = p_org and extra->>'importBatch' = p_batch))))
    + (select count(*) from public.instrument_sets where organization_id = p_org and extra->>'importBatch' = p_batch
        and (coalesce(uses, 0) > 0 or state not in ('IN_DEPARTMENT', 'IN_STOCK')))
    + (select count(*) from public.instruments t where t.organization_id = p_org
        and t.extra->>'importBatch' is distinct from p_batch
        and t.set_id in (select id from public.instrument_sets where organization_id = p_org and extra->>'importBatch' = p_batch))
    + (select count(*) from public.movements where organization_id = p_org and split_part(asset, ' · ', 1) = any (v_barcodes))
    + (select count(*) from public.issues where organization_id = p_org and split_part(asset, ' · ', 1) = any (v_barcodes))
    + (select count(*) from public.receipts where organization_id = p_org and asset_id = any (v_ids))
    + (select count(*) from public.deliveries where organization_id = p_org and asset_id = any (v_ids))
    + (select count(*) from public.preparations where organization_id = p_org and asset_id = any (v_ids))
    + (select count(*) from public.workflow_checkpoints where organization_id = p_org and asset_id = any (v_ids))
    + (select count(*) from public.sterilization_cycles where organization_id = p_org and asset_id = any (v_ids))
    + (select count(*) from public.sterilization_releases where organization_id = p_org and asset_id = any (v_ids))
    + (select count(*) from public.surgical_counts where organization_id = p_org and set_id = any (v_ids))
    into v_used;
  if v_used > 0 then raise exception 'import_in_use:%', v_used; end if;
  delete from public.instruments where organization_id = p_org and extra->>'importBatch' = p_batch;
  get diagnostics v_deleted = row_count;
  delete from public.instrument_sets where organization_id = p_org and extra->>'importBatch' = p_batch;
  update public.asset_imports set undone_at = now(), undone_by_name = coalesce(v_by, 'Διαχειριστής')
   where organization_id = p_org and id = p_batch;
  return v_deleted;
end
$$;

-- pg_net cannot be moved in place (it is not relocatable): it is recreated in schema extensions. Nothing
-- depends on it, and its request queue only holds the last few minutes of calls.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_net' and extnamespace = 'public'::regnamespace) then
    drop extension pg_net;
    create extension pg_net schema extensions;
  end if;
end
$$;
