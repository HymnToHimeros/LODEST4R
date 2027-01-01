-- When each job runs, in UTC. None of them on the full hour, when everybody else asks the same websites.
select cron.schedule('gather', '7 * * * *', $$select public.start('gather')$$);
select cron.schedule('leaks', '17,47 * * * *', $$select public.start('leaks')$$);
select cron.schedule('tidy', '23 3 * * *', $$select public.tidy()$$);
