-- Daybook: a reorder also heals tasks that ended up with the same `position`.
--
-- Two tasks added at the same moment (two tabs, a double tap) can get the same position from the "end of the day" trigger. The first
-- version of daybook_reorder_tasks handed the same slot back to both, so a drag between them did nothing. Now the whole day is numbered
-- 0, 1, 2 … in the order the screen shows (position, then created_at, then id) and the dragged tasks swap the places they hold.
--
-- Additive and safe at any time: same name, same arguments, same grants (create or replace keeps them). By hand, like the others.
-- No check needed beyond running it; `supabase/rls-check.sql` has a test for it.

create or replace function public.daybook_reorder_tasks(p_day date, p_ids uuid[])
returns void language sql set search_path = '' as $$
  with ranked as (
    select id, row_number() over (order by position, created_at, id) - 1 as rn
    from public.daybook_tasks where day = p_day
  ),
  mine as (select id, rn from ranked where id = any (p_ids)),
  slots as (select rn, row_number() over (order by rn) as k from mine),
  want as (
    select m.id, row_number() over (order by u.ord) as k
    from unnest(p_ids) with ordinality as u(id, ord) join mine m on m.id = u.id
  ),
  final as (
    select r.id, coalesce(s.rn, r.rn) as pos
    from ranked r left join want w on w.id = r.id left join slots s on s.k = w.k
  )
  update public.daybook_tasks t set position = f.pos
  from final f
  where t.id = f.id and t.position is distinct from f.pos;
$$;
