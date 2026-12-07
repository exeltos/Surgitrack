-- A Sterilization user (not supervisor) takes an instrument of a Set out of use, as the app saves it: a
-- standalone record with no Set. Moving it out of its Set any other way is still refused.
begin;
\ir ../local/fixtures.sql

reset role;
update public.instruments set state = 'IN_PREPARATION' where organization_id = tests.org('A') and id = 'tool-a1';
insert into public.instruments (organization_id, id, barcode, code, name, department, mode, set_id, state)
  values (tests.org('A'), 'tool-r2', 'T000980', 'T1', 'Forceps', 'Theatre', 'SET_MEMBER', 'set-a1', 'IN_PREPARATION');

select tests.login('ster_a');
select tests.eq(tests.rows($$update public.instruments set mode = 'STANDALONE', set_id = null, state = 'RETIRED',
  retired_at = 'now', retired_reason = 'Κατεστραμμένο' where organization_id = tests.org('A') and id = 'tool-a1'$$), 1,
  'a Sterilization user retires a damaged instrument of a Set');
reset role;
select tests.eq((select row(mode, set_id, state)::text from public.instruments
  where organization_id = tests.org('A') and id = 'tool-a1'),
  row('STANDALONE', null::text, 'RETIRED')::text, '... it is out of use and out of its Set');

select tests.login('ster_a');
select tests.eq(tests.rows($$update public.instruments set mode = 'STANDALONE', set_id = null, state = 'IN_DEPARTMENT'
  where organization_id = tests.org('A') and id = 'tool-r2'$$), 1, 'a Sterilization user takes one out of its Set…');
reset role;
select tests.eq((select row(mode, set_id, state)::text from public.instruments
  where organization_id = tests.org('A') and id = 'tool-r2'),
  row('SET_MEMBER', 'set-a1', 'IN_PREPARATION')::text, '… which is refused: it stays in its Set');

select tests.login('ster_a');
select tests.eq(tests.rows($$update public.instruments set mode = 'STOCK', set_id = null, state = 'RETIRED'
  where organization_id = tests.org('A') and id = 'tool-r2'$$), 1, 'a retirement into Stock…');
reset role;
select tests.eq((select row(mode, set_id, state)::text from public.instruments
  where organization_id = tests.org('A') and id = 'tool-r2'),
  row('SET_MEMBER', 'set-a1', 'IN_PREPARATION')::text, '… is refused too');

rollback;
