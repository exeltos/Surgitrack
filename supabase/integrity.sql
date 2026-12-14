-- Data integrity checks, run every night by .github/workflows/backup.yml against the live database (and in
-- supabase/tests/sql/07_integrity.sql). One row per problem found: hospital, check, how many. No rows: all good.
-- The database has no foreign key from instruments to Sets on purpose: devices sync offline and send each
-- collection on its own, so a new Set's instruments may arrive before the Set. These checks catch what such
-- keys would have refused, after the fact and without losing a write.
-- States, modes and unique barcodes are already enforced by the tables' own constraints.
with problems(organization_id, check_name, n) as (
  select i.organization_id, 'instrument in a Set that does not exist', count(*)
    from public.instruments i
   where i.set_id is not null
     and not exists (select 1 from public.instrument_sets s where s.organization_id = i.organization_id and s.id = i.set_id)
   group by 1
  union all
  select organization_id, 'Set member without a Set', count(*)
    from public.instruments where mode = 'SET_MEMBER' and set_id is null group by 1
  union all
  select organization_id, 'Set on an instrument that is not a Set member', count(*)
    from public.instruments where mode <> 'SET_MEMBER' and set_id is not null group by 1
  union all
  -- A Set counted short (the department's count or Sterilization's receipt check) holds fewer than its members
  -- until the shortage is resolved: its open «Έλλειψη» report explains the difference.
  select s.organization_id, 'Set count differs from its instruments', count(*)
    from public.instrument_sets s
   where s.actual <> (select count(*) from public.instruments i
                       where i.organization_id = s.organization_id and i.set_id = s.id and i.state <> 'RETIRED')
     and not exists (select 1 from public.issues r
                      where r.organization_id = s.organization_id and r.status = 'OPEN' and r.type = 'Έλλειψη'
                        and r.asset like s.barcode || ' %')
   group by 1
  union all
  -- Ready straight from a sterilization stage (logged by the database) with no release of a passed cycle
  -- within 12 hours either side. Each change is looked at by two nightly runs, once it is 12 hours old, so a
  -- device that syncs late is not blamed.
  select t.organization_id, 'ready without a passed release', count(*)
    from public.release_transitions t
   where t.changed_at between now() - interval '60 hours' and now() - interval '12 hours'
     and not exists (
       select 1 from public.sterilization_releases r
         join public.sterilization_cycles c
           on c.organization_id = r.organization_id and c.id = r.cycle_record_id and c.asset_id = r.asset_id
        where r.organization_id = t.organization_id and r.asset_id = t.asset_id
          and r.decision = 'RELEASED' and r.physical_parameters_ok and r.packaging_integrity_ok
          and r.biological_indicator_result is distinct from 'FAIL'
          and c.result = 'PASSED'
          and r.created_at between t.changed_at - interval '12 hours' and t.changed_at + interval '12 hours')
   group by 1
)
select coalesce(o.name, p.organization_id::text) as hospital, p.check_name, sum(p.n)::int as n
  from problems p left join public.organizations o on o.id = p.organization_id
 group by 1, 2
 order by 1, 2;
