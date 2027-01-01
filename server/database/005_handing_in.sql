-- With a ticket, also the address that one large file is written to. The first call asks the job for it, and a moment later it is there.
-- server/tools/hand-in.mjs does the asking.
create function public.open_door(file text) returns text
language plpgsql security definer set search_path = '' as $$
declare there text;
begin
  perform public.holder();
  if open_door.file !~ '^[a-z]+/[a-z0-9-]+\.json$' then raise exception 'a file has to be named like lists/genshin-shops.json'; end if;
  select d.address into there from public.doors d where d.file = open_door.file and d.until > now() + interval '10 minutes';
  if there is null then perform public.start('doors', jsonb_build_object('files', jsonb_build_array(open_door.file))); end if;
  return there;
end $$;
revoke execute on function public.open_door(text) from public, anon, authenticated;
grant execute on function public.open_door(text) to anon, authenticated, service_role;
