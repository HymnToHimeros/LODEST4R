-- An account could not be erased while a code for a phone was still open: ending the code came after the person was gone already,
-- and the database then refused the whole thing. Found on 2 January 2027 by the trial on Windows.

create or replace function private.no_open_code() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- With the whole account its codes go by themselves.
  if exists (select 1 from auth.users u where u.id = old.user_id) then
    update private.invites i set until = '-infinity', box = null where i.person = old.user_id and i.used is null;
  end if;
  return old;
end $$;
