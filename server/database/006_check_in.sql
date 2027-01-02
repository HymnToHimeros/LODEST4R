-- The daily check-in for the days on which somebody's PC stays off. HoYoLAB's day ends at 16:00 UTC, so it is looked after a few hours before, and once more in case the first time failed.
-- Whoever checked in already, by hand or by the app, only gets looked at. Without a login that was left here for it, there is nothing to do.
select cron.schedule('check-in', '11 12,15 * * *', $$select public.start('check-in')$$);
