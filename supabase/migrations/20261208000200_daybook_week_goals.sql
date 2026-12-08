-- Daybook: a fourth goal level, `week`, between month and day (year > quarter > month > week).
--
-- Run it AFTER 20261208000100_daybook.sql, by hand (SQL Editor on the cloud), like the first one. It only widens a CHECK
-- constraint, so every row that exists stays valid and the old code keeps working; apply it BEFORE deploying the code that creates
-- week goals (until then, saving a week goal answers "That did not save").
--
-- Check afterwards (expect: {year,quarter,month,week} in the definition):
--   select pg_get_constraintdef(oid) from pg_constraint where conname = 'daybook_goals_horizon_check';

alter table public.daybook_goals drop constraint daybook_goals_horizon_check;
alter table public.daybook_goals
  add constraint daybook_goals_horizon_check check (horizon in ('year', 'quarter', 'month', 'week'));
