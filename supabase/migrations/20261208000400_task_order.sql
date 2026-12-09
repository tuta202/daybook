-- Daybook: the order of tasks inside a day (drag and drop), and a rule for where a task lands when it changes day or pin.
--
-- Additive: one new column with a default and a backfill, one trigger, one function. The old code keeps working (it still sorts by
-- created_at and the trigger fills `position` for what it inserts), so apply this BEFORE deploying the code that sorts by it
-- (until then the Today screen asks for a column that is not there). By hand, like the others (SQL Editor on the cloud).
--
-- Check afterwards (expect: position | integer):
--   select column_name, data_type from information_schema.columns where table_name = 'daybook_tasks' and column_name = 'position';

alter table public.daybook_tasks add column position integer not null default 0;

-- Keep today's order: by when each task was created, per person per day.
update public.daybook_tasks t set position = r.n
from (select id, row_number() over (partition by user_id, day order by created_at) - 1 as n from public.daybook_tasks) r
where t.id = r.id;

create index daybook_tasks_order_idx on public.daybook_tasks (user_id, day, position);

-- A task goes to the END of its day when it is added, when it moves to another day, and when it is pinned or unpinned. Dragging
-- only changes `position`, so it never trips this.
create function public.daybook_place_task()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.day is distinct from old.day or new.is_focus is distinct from old.is_focus then
    new.position := coalesce((
      select max(t.position) from public.daybook_tasks t where t.user_id = new.user_id and t.day = new.day and t.id <> new.id
    ), -1) + 1;
  end if;
  return new;
end $$;
create trigger daybook_tasks_place before insert or update of day, is_focus on public.daybook_tasks
  for each row execute function public.daybook_place_task();

-- Puts the given tasks of one day in the given order, in ONE statement. The tasks reuse the positions they already hold, handed out
-- in the new order, so the other tasks of that day (the list next to it) keep theirs. Runs with the caller's rights: row-level
-- security still decides which tasks are theirs, anything else in the list is ignored.
create function public.daybook_reorder_tasks(p_day date, p_ids uuid[])
returns void language sql set search_path = '' as $$
  with mine as (
    select id, position from public.daybook_tasks where day = p_day and id = any (p_ids)
  ),
  slots as (select position, row_number() over (order by position, id) as rn from mine),
  want as (
    select m.id, row_number() over (order by u.ord) as rn
    from unnest(p_ids) with ordinality as u(id, ord) join mine m on m.id = u.id
  )
  update public.daybook_tasks t set position = s.position
  from want w join slots s on s.rn = w.rn
  where t.id = w.id;
$$;

revoke execute on function public.daybook_place_task() from public, anon, authenticated;
revoke execute on function public.daybook_reorder_tasks(date, uuid[]) from public, anon;
grant execute on function public.daybook_reorder_tasks(date, uuid[]) to authenticated;
