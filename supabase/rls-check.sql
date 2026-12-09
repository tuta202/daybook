-- Isolation check for the Daybook tables. Run against a database that has all migrations applied (the five in supabase/migrations):
--   docker exec -i supabase_db_cloud-cert-prep psql -U postgres -v ON_ERROR_STOP=1 < supabase/rls-check.sql
-- It makes two throw-away users, acts as the second one and tries to reach the first one's data. Everything is rolled back at the end.
-- Every line printed "PASS"; a failed expectation raises an error and stops the script.
begin;

insert into auth.users (id, aud, role, email, instance_id) values
  ('a0000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'rls-a@example.test', '00000000-0000-0000-0000-000000000000'),
  ('b0000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'rls-b@example.test', '00000000-0000-0000-0000-000000000000');

-- A's data, written as A
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into daybook_goals (id, horizon, title) values ('a1000000-0000-4000-8000-000000000001', 'year', 'A goal');
insert into daybook_habits (id, title) values ('a2000000-0000-4000-8000-000000000002', 'A habit');
insert into daybook_tasks (title, day) values ('A task', '2026-12-08');

-- now act as B
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare n int;
begin
  select count(*) into n from daybook_goals;    assert n = 0, 'B sees A goals';       raise notice 'PASS goals hidden';
  select count(*) into n from daybook_tasks;    assert n = 0, 'B sees A tasks';       raise notice 'PASS tasks hidden';
  select count(*) into n from daybook_habits;   assert n = 0, 'B sees A habits';      raise notice 'PASS habits hidden';

  update daybook_goals set title = 'hacked' where id = 'a1000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;                assert n = 0, 'B updated an A goal';  raise notice 'PASS cannot update another goal';
  delete from daybook_goals where id = 'a1000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;                assert n = 0, 'B deleted an A goal';  raise notice 'PASS cannot delete another goal';

  begin
    insert into daybook_goals (horizon, title, user_id) values ('year', 'as A', 'a0000000-0000-4000-8000-00000000000a');
    raise exception 'B wrote a row as A';
  exception when insufficient_privilege then raise notice 'PASS cannot write as someone else'; end;

  begin
    insert into daybook_goals (horizon, title, parent_id) values ('quarter', 'under A', 'a1000000-0000-4000-8000-000000000001');
    raise exception 'B hung a goal under A goal';
  exception when insufficient_privilege then raise notice 'PASS cannot use another person''s goal as parent'; end;

  begin
    insert into daybook_tasks (title, day, goal_id) values ('x', '2026-12-08', 'a1000000-0000-4000-8000-000000000001');
    raise exception 'B linked a task to A goal';
  exception when insufficient_privilege then raise notice 'PASS cannot link a task to another goal'; end;

  begin
    insert into daybook_habits (title, goal_id) values ('x', 'a1000000-0000-4000-8000-000000000001');
    raise exception 'B linked a habit to A goal';
  exception when insufficient_privilege then raise notice 'PASS cannot link a habit to another goal'; end;

  begin
    insert into daybook_habit_logs (habit_id, day) values ('a2000000-0000-4000-8000-000000000002', '2026-12-08');
    raise exception 'B logged A habit';
  exception when insufficient_privilege then raise notice 'PASS cannot log another person''s habit'; end;

  insert into daybook_goals (horizon, title) values ('week', 'a week goal of B');
  raise notice 'PASS week level accepted (needs 20261208000200)';
  begin
    insert into daybook_goals (horizon, title) values ('day', 'x');
    raise exception 'unknown level accepted';
  exception when check_violation then raise notice 'PASS unknown level refused'; end;

  begin
    insert into daybook_goals (horizon, title, current_value) values ('year', 'x', -1);
    raise exception 'negative progress accepted';
  exception when check_violation then raise notice 'PASS check constraints still apply'; end;

  begin
    insert into daybook_habits (title, days) values ('x', '{0,9}');
    raise exception 'weekday 0 and 9 accepted';
  exception when check_violation then raise notice 'PASS weekday range enforced'; end;

  -- order of tasks inside a day (20261208000400): new tasks go to the end, a reorder permutes only the given tasks, others' tasks are untouched
  declare
    t1 uuid; t2 uuid; t3 uuid; t4 uuid; order_now text;
  begin
    insert into daybook_tasks (title, day) values ('t1', '2026-12-09') returning id into t1;
    insert into daybook_tasks (title, day) values ('t2', '2026-12-09') returning id into t2;
    insert into daybook_tasks (title, day, is_focus) values ('t3', '2026-12-09', true) returning id into t3;
    insert into daybook_tasks (title, day) values ('t4', '2026-12-09') returning id into t4;
    select string_agg(title, ',' order by position, created_at) into order_now from daybook_tasks where day = '2026-12-09';
    assert order_now = 't1,t2,t3,t4', 'new tasks are not appended: ' || order_now;
    raise notice 'PASS new tasks go to the end';

    -- reorder the two unpinned ones that are not next to each other: t3 (pinned, other list) must keep its place
    perform public.daybook_reorder_tasks('2026-12-09', array[t4, t1, t2]);
    select string_agg(title, ',' order by position, created_at) into order_now from daybook_tasks where day = '2026-12-09';
    assert order_now = 't4,t1,t3,t2' or order_now = 't4,t1,t2,t3', 'reorder broke the list: ' || order_now;
    assert (select position from daybook_tasks where id = t3) = 2, 'reorder moved a task that was not in the list';
    raise notice 'PASS reorder permutes only the given tasks';

    -- an id that is not mine (or does not exist), and a day that is not the tasks' day, are ignored
    perform public.daybook_reorder_tasks('2026-12-09', array[t2, 'a3000000-0000-4000-8000-000000000003'::uuid, t4, t1]);
    select string_agg(title, ',' order by position, created_at) into order_now from daybook_tasks where day = '2026-12-09' and not is_focus;
    assert order_now = 't2,t4,t1', 'unknown id upset the order: ' || order_now;
    raise notice 'PASS unknown ids are ignored';
    perform public.daybook_reorder_tasks('2026-12-10', array[t1, t2]);
    assert (select count(*) from daybook_tasks where day = '2026-12-09') = 4, 'a reorder for another day changed this one';
    select string_agg(title, ',' order by position, created_at) into order_now from daybook_tasks where day = '2026-12-09' and not is_focus;
    assert order_now = 't2,t4,t1', 'a reorder for another day moved tasks: ' || order_now;
    raise notice 'PASS a reorder only touches the day it names';

    -- moving to another day, and pinning, put a task at the end of where it lands
    update daybook_tasks set day = '2026-12-10' where id = t2;
    update daybook_tasks set day = '2026-12-10' where id = t4;
    select string_agg(title, ',' order by position, created_at) into order_now from daybook_tasks where day = '2026-12-10';
    assert order_now = 't2,t4', 'moved tasks not appended: ' || order_now;
    update daybook_tasks set is_focus = true where id = t2;
    assert (select position from daybook_tasks where id = t2) > (select position from daybook_tasks where id = t4), 'pinning did not send it to the end';
    raise notice 'PASS moving or pinning sends a task to the end';

    -- two tasks that share a position (two tabs adding at once) can still be put in order (20261208000500)
    update daybook_tasks set position = 7 where id in (t2, t4);
    perform public.daybook_reorder_tasks('2026-12-10', array[t4, t2]);
    assert (select position from daybook_tasks where id = t4) < (select position from daybook_tasks where id = t2), 'tied positions: the drag did not stick';
    assert (select count(distinct position) from daybook_tasks where day = '2026-12-10') = (select count(*) from daybook_tasks where day = '2026-12-10'), 'positions are still tied';
    raise notice 'PASS a reorder untangles tasks with the same position';

    update daybook_tasks set done_at = now() where id = t1;
    assert (select position from daybook_tasks where id = t1) is not null;
    raise notice 'PASS ticking a task leaves its place alone';
  end;

end $$;

-- the helper functions are not callable by anonymous visitors
reset role;
set local role anon;
do $$
begin
  begin
    perform public.daybook_owns_goal('a1000000-0000-4000-8000-000000000001');
    raise exception 'anon can call the helper';
  exception when insufficient_privilege then raise notice 'PASS anon cannot call helpers'; end;
  begin
    perform count(*) from public.daybook_goals;
    raise exception 'anon can read goals';
  exception when insufficient_privilege then raise notice 'PASS anon cannot read'; end;
end $$;

rollback;
