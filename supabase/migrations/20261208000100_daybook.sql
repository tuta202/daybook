-- Daybook: personal goals (year > quarter > month), a few daily tasks, flexible habits and a morning / evening check-in.
--
-- This database is SHARED with cloud-cert-prep (same accounts, same Supabase project). So:
--   * every table and function here starts with `daybook_`, nothing in the other app's tables is touched;
--   * apply it by hand (SQL Editor on the cloud, `docker exec -i supabase_db_cloud-cert-prep psql -U postgres < file` locally),
--     NOT with `supabase db push`: that command compares the migration history with ONE repo's folder and would refuse the other's;
--   * additive only (new tables and functions), so it can be applied before the code that uses it.
--
-- Access: every row belongs to one person (`user_id = auth.uid()`), enforced by RLS. A row may only point to rows of the same person
-- (parent goal, goal of a task, habit of a log); the policies check it, a foreign key alone would not.

-- ─────────────────────────────────────────── goals ───────────────────────────────────────────
create table public.daybook_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.daybook_goals (id) on delete set null,
  horizon text not null check (horizon in ('year', 'quarter', 'month')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  note text not null default '' check (char_length(note) <= 2000),
  -- an optional number to reach ("read 12 books"): progress = current / target. Without it, progress comes from the goals below it.
  target_value numeric check (target_value > 0),
  current_value numeric not null default 0 check (current_value >= 0),
  unit text not null default '' check (char_length(unit) <= 24),
  due_date date,
  status text not null default 'active' check (status in ('active', 'done', 'dropped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index daybook_goals_user_idx on public.daybook_goals (user_id, status, horizon);
create index daybook_goals_parent_idx on public.daybook_goals (parent_id);

-- ─────────────────────────────────────────── tasks (things for one day) ───────────────────────────────────────────
create table public.daybook_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.daybook_goals (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  day date not null,                       -- the day it is planned for, in the person's own time zone
  is_focus boolean not null default false, -- one of the (at most 3) things that matter most that day
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index daybook_tasks_day_idx on public.daybook_tasks (user_id, day);
create index daybook_tasks_goal_idx on public.daybook_tasks (goal_id);

-- At most 3 "focus" tasks per person per day (the whole point of the Today screen). Also stops two tabs racing past the limit.
create function public.daybook_limit_focus()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_focus and (
    select count(*) from public.daybook_tasks t
    where t.user_id = new.user_id and t.day = new.day and t.is_focus and t.id <> new.id
  ) >= 3 then
    raise exception 'daybook: at most 3 focus tasks per day' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger daybook_tasks_focus_limit before insert or update of is_focus, day on public.daybook_tasks
  for each row execute function public.daybook_limit_focus();

-- ─────────────────────────────────────────── habits ───────────────────────────────────────────
-- "3 times a week" = per_week 3 with every day allowed; "weekdays" = per_week 5 and days {1..5}; "every day" = per_week 7.
create table public.daybook_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.daybook_goals (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  per_week smallint not null default 7 check (per_week between 1 and 7),
  days smallint[] not null default '{1,2,3,4,5,6,7}' check (days <@ array[1,2,3,4,5,6,7]::smallint[] and cardinality(days) between 1 and 7), -- ISO weekdays, 1 = Monday
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create index daybook_habits_user_idx on public.daybook_habits (user_id) where archived_at is null;

create table public.daybook_habit_logs (
  habit_id uuid not null references public.daybook_habits (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  primary key (habit_id, day)
);
create index daybook_habit_logs_day_idx on public.daybook_habit_logs (user_id, day);

-- ─────────────────────────────────────────── check-in ───────────────────────────────────────────
create table public.daybook_checkins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  intention text not null default '' check (char_length(intention) <= 500),   -- morning: what would make today a good day
  reflection text not null default '' check (char_length(reflection) <= 1000), -- evening: what happened, what to carry over
  mood smallint check (mood between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- ─────────────────────────────────────────── updated_at ───────────────────────────────────────────
create function public.daybook_touch()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger daybook_goals_touch before update on public.daybook_goals for each row execute function public.daybook_touch();
create trigger daybook_checkins_touch before update on public.daybook_checkins for each row execute function public.daybook_touch();

-- ─────────────────────────────────────────── access ───────────────────────────────────────────
alter table public.daybook_goals enable row level security;
alter table public.daybook_tasks enable row level security;
alter table public.daybook_habits enable row level security;
alter table public.daybook_habit_logs enable row level security;
alter table public.daybook_checkins enable row level security;

revoke all on public.daybook_goals, public.daybook_tasks, public.daybook_habits, public.daybook_habit_logs, public.daybook_checkins from anon, authenticated;
grant select, insert, update, delete on public.daybook_goals, public.daybook_tasks, public.daybook_habits, public.daybook_habit_logs, public.daybook_checkins to authenticated;
revoke execute on function public.daybook_limit_focus(), public.daybook_touch() from public, anon, authenticated;

-- "Is this goal / habit mine?" as SECURITY DEFINER helpers. A policy on daybook_goals that selected from daybook_goals itself would
-- recurse forever ("infinite recursion detected in policy"); the helpers read the table with the owner's rights and only ever answer
-- yes/no for the caller's own rows, so they leak nothing.
create function public.daybook_owns_goal(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.daybook_goals g where g.id = p_id and g.user_id = (select auth.uid()))
$$;
create function public.daybook_owns_habit(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.daybook_habits h where h.id = p_id and h.user_id = (select auth.uid()))
$$;
revoke execute on function public.daybook_owns_goal(uuid), public.daybook_owns_habit(uuid) from public, anon;
grant execute on function public.daybook_owns_goal(uuid), public.daybook_owns_habit(uuid) to authenticated;

create policy "own goals" on public.daybook_goals for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (parent_id is null or public.daybook_owns_goal(parent_id)));

create policy "own tasks" on public.daybook_tasks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (goal_id is null or public.daybook_owns_goal(goal_id)));

create policy "own habits" on public.daybook_habits for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (goal_id is null or public.daybook_owns_goal(goal_id)));

create policy "own habit logs" on public.daybook_habit_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.daybook_owns_habit(habit_id));

create policy "own checkins" on public.daybook_checkins for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
