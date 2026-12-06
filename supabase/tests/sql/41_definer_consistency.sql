-- Review of 6 Dec 2026: every rights check refuses an account that must still change its first password or
-- whose address the hospital does not allow, and undoing an import records who did it from the account itself.
begin;
\ir ../local/fixtures.sql

-- An account that must change its first password has no rights -----------------------------------------------
select tests.login('sup_a');
select tests.ok((select public.is_asset_manager()), 'a supervisor manages assets');
select tests.ok((select public.role_has_permission('asset.create')), 'and may create them');
select tests.ok(tests.count('select * from public.platform_list_departments()') > 0, 'and lists the departments');
reset role;
update public.profiles set password_change_required = true where id in (tests.uid('sup_a'), tests.uid('platform'));
select tests.login('sup_a');
select tests.ok(not (select public.is_asset_manager()), 'until the first password is changed: no asset management');
select tests.ok(not (select public.role_has_permission('asset.create')), 'no permissions');
select tests.eq(tests.count('select * from public.platform_list_departments()'), 0, 'and no departments');
select tests.login('platform');
select tests.ok(not (select public.is_platform_admin()), 'the platform owner too');
reset role;
update public.profiles set password_change_required = false where id in (tests.uid('sup_a'), tests.uid('platform'));

-- An address the hospital does not allow ---------------------------------------------------------------------
select tests.service();
insert into public.ip_access (organization_id, mode, addresses) values (tests.org('A'), 'ENFORCE', '[{"ip":"203.0.113.0/28"}]');
select tests.login('sup_a');
select set_config('request.headers', '{"cf-connecting-ip":"192.0.2.44"}', true);
select tests.ok(not (select public.is_asset_manager()), 'outside the allowed addresses: no asset management');
select tests.ok(not (select public.role_has_permission('asset.create')), 'no permissions');
select tests.eq(tests.count('select * from public.platform_list_departments()'), 0, 'and no departments');
select set_config('request.headers', '{"cf-connecting-ip":"203.0.113.5"}', true);
select tests.ok((select public.role_has_permission('asset.create')), 'inside them, as before');
select tests.login('platform');
select set_config('request.headers', '{"cf-connecting-ip":"192.0.2.44"}', true);
select tests.ok((select public.is_platform_admin()), 'the platform owner is never held to a hospital''s addresses');
select set_config('request.headers', '', true);

-- Undoing an import is recorded under the signed-in account's name ------------------------------------------
reset role;
insert into public.asset_imports (organization_id, id, file_name) values (tests.org('A'), 'batch-1', 'list.xlsx');
select tests.login('admin_a');
select public.platform_undo_asset_import(tests.org('A'), 'batch-1', 'Someone Else');
reset role;
select tests.eq((select undone_by_name from public.asset_imports where id = 'batch-1'), 'Admin A',
  'the name the app sends is not trusted');

rollback;
