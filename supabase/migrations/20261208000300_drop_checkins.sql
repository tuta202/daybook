-- Daybook: remove the morning / evening check-in (its table). Nothing in the app uses it any more.
--
-- DESTRUCTIVE: whatever was written there is gone for good. Because the OLD code still reads this table, apply it AFTER the new
-- code is live on Vercel (not before): old pages then never see a missing table.
-- By hand in the SQL Editor, once. Check afterwards (expect 0):
--   select count(*) from pg_tables where tablename = 'daybook_checkins';
--
-- The unused `note` column of daybook_goals is left in place on purpose (dropping it would also be irreversible and gains nothing).

drop table public.daybook_checkins;
