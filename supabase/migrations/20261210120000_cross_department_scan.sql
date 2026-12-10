-- A department person sends or picks up another department's Set or instrument (the phone app), where the hospital
-- allows it (Ρυθμίσεις › Αποστείρωση › κανόνες), with a reason picked from the list:
--   «Ελεγχόμενη παραλαβή από άλλο τμήμα» (receiptPolicy.allowCrossDepartmentHandover, on unless turned off):
--     sending to Sterilization, «Στο τμήμα» → «Προς αποστείρωση»;
--   «Ελεγχόμενη παράδοση σε άλλο τμήμα» (receiptPolicy.allowCrossDepartmentDelivery, off unless turned on):
--     the pickup, «Έτοιμο για παραλαβή» → «Στο τμήμα», and its delivery record.
-- Every other change to another department's items stays refused, as before.

create or replace function public.cross_department_allowed(p_at text) returns boolean
language sql stable security definer set search_path = public as $fn$
  select case p_at
    when 'RECEIPT' then coalesce((
      select (h.sterilization_workflow->'receiptPolicy'->>'allowCrossDepartmentHandover')::boolean
        from public.hospital_settings h where h.organization_id = public.current_org_id() and h.id = 'state'), true)
    when 'DELIVERY' then coalesce((
      select (h.sterilization_workflow->'receiptPolicy'->>'allowCrossDepartmentDelivery')::boolean
        from public.hospital_settings h where h.organization_id = public.current_org_id() and h.id = 'state'), false)
    else false
  end
$fn$;
revoke all on function public.cross_department_allowed(text) from public, anon;
grant execute on function public.cross_department_allowed(text) to authenticated;

create or replace function public.department_guard_set() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare
  r public.instrument_sets%rowtype;
  base jsonb := coalesce(old.extra, '{}'::jsonb);
  sterile jsonb := jsonb_strip_nulls(jsonb_build_object(
    'sterileUntil', base->'sterileUntil', 'sterilizedOn', base->'sterilizedOn', 'sterilizedTime', base->'sterilizedTime'));
begin
  if public.is_platform_admin() or public."current_role"() is distinct from 'DEPARTMENT' then
    return new;
  end if;
  -- Another department's: only its sending or pickup, where the hospital allows it; nothing else changes.
  if old.department is distinct from public.caller_department_name_internal() and not (
    (new.state = 'PENDING_STERILIZATION' and old.state = 'IN_DEPARTMENT' and public.cross_department_allowed('RECEIPT'))
    or (new.state = 'IN_DEPARTMENT' and old.state = 'READY_FOR_PICKUP' and public.cross_department_allowed('DELIVERY'))
  ) then
    return old;
  end if;
  r := old;
  if new.state = 'PENDING_STERILIZATION' and old.state = 'IN_DEPARTMENT' then
    r.state := new.state;
    r.extra := nullif(
      (base - 'sterileUntil' - 'sterilizedOn' - 'sterilizedTime' - 'dispatchedSterile')
        || case when sterile = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('dispatchedSterile', sterile) end,
      '{}'::jsonb);
  elsif new.state = 'IN_DEPARTMENT' and old.state = 'PENDING_STERILIZATION' then
    -- Its dispatch taken back: the sterile dates it had come back.
    r.state := new.state;
    r.extra := nullif((base - 'dispatchedSterile') || coalesce(base->'dispatchedSterile', '{}'::jsonb), '{}'::jsonb);
  elsif new.state = 'IN_DEPARTMENT' and old.state = 'READY_FOR_PICKUP' then
    -- Picked up from Sterilization: still sterile, so its sterile dates stay.
    r.state := new.state;
  end if;
  if new.uses = coalesce(old.uses, 0) + 1 and old.state in ('IN_DEPARTMENT', 'PENDING_STERILIZATION') then
    r.uses := new.uses;
  end if;
  if new.actual between 0 and greatest(coalesce(old.expected, 0), coalesce(old.actual, 0)) then
    r.actual := new.actual;
  end if;
  r.patient_code := new.patient_code;
  r.updated_at := new.updated_at;
  r.updated_by := new.updated_by;
  return r;
end $fn$;

create or replace function public.department_guard_instrument() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare
  r public.instruments%rowtype;
  base jsonb := coalesce(old.extra, '{}'::jsonb);
  stripped jsonb := nullif(coalesce(old.extra, '{}'::jsonb) - 'sterileUntil' - 'sterilizedOn' - 'sterilizedTime', '{}'::jsonb);
  sterile jsonb := jsonb_strip_nulls(jsonb_build_object(
    'sterileUntil', base->'sterileUntil', 'sterilizedOn', base->'sterilizedOn', 'sterilizedTime', base->'sterilizedTime'));
  most integer := case
    when coalesce(old.multi_use, false) and old.max_uses is not null then greatest(old.max_uses - coalesce(old.uses, 0), 1)
    else 1 end;
begin
  if public.is_platform_admin() or public."current_role"() is distinct from 'DEPARTMENT' then
    return new;
  end if;
  -- Another department's: only its sending or pickup, where the hospital allows it; nothing else changes.
  if old.department is distinct from public.caller_department_name_internal() and not (
    (new.state = 'PENDING_STERILIZATION' and old.state = 'IN_DEPARTMENT' and public.cross_department_allowed('RECEIPT'))
    or (new.state = 'IN_DEPARTMENT' and old.state = 'READY_FOR_PICKUP' and public.cross_department_allowed('DELIVERY'))
  ) then
    return old;
  end if;
  r := old;
  if new.state = 'PENDING_STERILIZATION' and old.state = 'IN_DEPARTMENT' then
    r.state := new.state;
    r.extra := nullif(
      (base - 'sterileUntil' - 'sterilizedOn' - 'sterilizedTime' - 'dispatchedSterile')
        || case when sterile = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('dispatchedSterile', sterile) end,
      '{}'::jsonb);
  elsif new.state = 'IN_DEPARTMENT' and old.state = 'PENDING_STERILIZATION' then
    r.state := new.state;
    r.extra := nullif((base - 'dispatchedSterile') || coalesce(base->'dispatchedSterile', '{}'::jsonb), '{}'::jsonb);
  elsif new.state = 'IN_DEPARTMENT' and old.state = 'READY_FOR_PICKUP' then
    r.state := new.state;
  elsif new.state = 'RETIRED' and old.state in ('IN_DEPARTMENT', 'PENDING_STERILIZATION')
    and old.max_uses is not null and new.uses >= old.max_uses and new.uses <= coalesce(old.uses, 0) + most then
    r.state := new.state;
    r.extra := stripped;
    r.retired_at := new.retired_at;
    r.retired_reason := new.retired_reason;
    r.set_id := null;
  end if;
  if (old.max_uses is not null or coalesce(old.wear_check, false))
    and new.uses > coalesce(old.uses, 0) and new.uses <= coalesce(old.uses, 0) + most
    and old.state in ('IN_DEPARTMENT', 'PENDING_STERILIZATION') then
    r.uses := new.uses;
  end if;
  r.updated_at := new.updated_at;
  r.updated_by := new.updated_by;
  return r;
end $fn$;

-- The pickup's delivery record: their own department as before, or another one where the hospital allows it.
alter policy deliveries_insert on public.deliveries with check (
  ((organization_id = (select public.current_org_id())) or (select public.is_platform_admin()))
  and (
    (select public.app_record_writable('deliveries'::text))
    or (
      organization_id = (select public.current_org_id())
      and (select public."current_role"()) = 'DEPARTMENT'
      and received_by_user_id = (select auth.uid())::text
      and (department = (select public.caller_department_name()) or (select public.cross_department_allowed('DELIVERY')))
    )
  )
);
