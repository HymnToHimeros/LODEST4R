-- The rhythm Himeros set on 2 January 2027. All times are UTC. It takes the place of the clock in 003.

-- Gift codes every six hours. Some from a livestream run out within a day.
select cron.schedule('codes', '7 4,10,16,22 * * *', $$select public.start('gather', '{"only":["hoyo-codes-genshin","hoyo-codes-star-rail","hoyo-codes-zenless","open-gacha-codes-genshin","open-gacha-codes-star-rail","open-gacha-codes-zenless","open-gacha-codes-wuthering-waves","open-gacha-codes-endfield","silver-palace-lab-codes"]}')$$);
-- Leaks once a day, before Claude reads them. One round goes back up to 400 posts, and renews the picture addresses of up to 600 older ones.
select cron.schedule('leaks', '17 5 * * *', $$select public.start('leaks', '{"pages":20,"renew":30}')$$);
-- Everything else once a week, on Friday before Claude's weekly upkeep: events, new characters, running versions.
select cron.schedule('gather', '47 2 * * 5', $$select public.start('gather')$$);
-- A place that didn't answer is asked once more, or it would be missing for a week.
select cron.schedule('gather-again', '57 2 * * 5', $$select public.start('gather', jsonb_build_object('only', x.ids)) from (select jsonb_agg(id) as ids from public.sources where trouble is not null and id <> 'telegram') x where x.ids is not null$$);
-- The check-in calendars change with the month.
select cron.schedule('calendars', '47 2 1 * *', $$select public.start('gather', '{"only":["check-in-gifts-genshin","check-in-gifts-star-rail","check-in-gifts-zenless"]}')$$);
-- Shows once a week that handing in files still works, so that the weekly look at the server's health doesn't take silence for trouble.
select cron.schedule('doors', '49 2 * * 5', $$select public.start('doors', '{"files":[]}')$$);
