-- Claude's side without typing everything: whoever shows a good ticket in the header x-ticket gets the unread leaks, and hands in what was seen in them.
-- server/tools/leaks.mjs does the asking, so the long picture addresses never have to be read by anybody.

create function public.holder() returns text
language plpgsql stable security definer set search_path = '' as $$
declare who text;
begin
  select t.by into who from public.tickets t
    where t.until > now() and t.print = encode(extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-ticket', ''), 'sha256'), 'hex');
  if who is null then raise exception 'this ticket is not good' using errcode = '42501'; end if;
  return who;
end $$;

create or replace function public.hand_in(game text, list text, items jsonb, whole boolean default true) returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '30s' as $$
begin
  return public.put(hand_in.game, hand_in.list, public.holder(), hand_in.items, hand_in.whole);
end $$;

create function public.leaks_unread(most int default 60) returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '30s' as $$
begin
  perform public.holder();
  return public.leaks_to_read(least(most, 200));
end $$;

create function public.leaks_seen(items jsonb) returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '30s' as $$
begin
  perform public.holder();
  return public.leaks_read(items);
end $$;

revoke execute on function public.holder(), public.leaks_unread(int), public.leaks_seen(jsonb) from public, anon, authenticated;
grant execute on function public.holder() to service_role;
grant execute on function public.leaks_unread(int), public.leaks_seen(jsonb) to anon, authenticated, service_role;
