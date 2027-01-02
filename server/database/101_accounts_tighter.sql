-- LODEST4R accounts, drawn tighter after somebody with fresh eyes looked for gaps (2 January 2027).

-- ------------------------------------------------------------------ only the account function changes who somebody is

-- The sign-in service lets every signed-in device set a new password by itself, a phone that came in with a code included.
-- So a new password needs a permit, which only the function `account` gets, after it asked for the old password or the recovery code.
create table private.permits (
  person uuid primary key references auth.users (id) on delete cascade,
  until timestamptz not null
);
alter table private.permits enable row level security;

create function public.account_permit(id uuid) returns void language sql volatile security definer set search_path = '' as $$
  insert into private.permits (person, until) values (account_permit.id, now() + interval '1 minute')
    on conflict (person) do update set until = excluded.until
$$;
revoke execute on function public.account_permit(uuid) from public, anon, authenticated;
grant execute on function public.account_permit(uuid) to service_role;

create function private.only_with_permit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Nobody can leave anything beside their name there either.
  new.raw_user_meta_data := old.raw_user_meta_data;
  if new.email is distinct from old.email or new.phone is distinct from old.phone
    or (new.email_change is distinct from old.email_change and new.email_change <> '') or (new.phone_change is distinct from old.phone_change and new.phone_change <> '') then
    raise exception 'Accounts are changed in LODEST4R.';
  end if;
  if new.encrypted_password is distinct from old.encrypted_password then
    update private.permits p set until = '-infinity' where p.person = old.id and p.until > now();
    if not found then
      raise exception 'Accounts are changed in LODEST4R.';
    end if;
  end if;
  return new;
end $$;
revoke execute on function private.only_with_permit() from public, anon, authenticated, service_role;
create trigger lodest4r_only_with_permit before update on auth.users for each row execute function private.only_with_permit();

-- ------------------------------------------------------------------ an open code goes with any device that goes

-- Whoever is thrown out must not come back with a code they made before.
create function private.no_open_code() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update private.invites i set until = '-infinity', box = null where i.person = old.user_id and i.used is null;
  return old;
end $$;
revoke execute on function private.no_open_code() from public, anon, authenticated, service_role;
create trigger lodest4r_no_open_code after delete on auth.sessions for each row execute function private.no_open_code();

-- ------------------------------------------------------------------ one person can't fill the server

-- What somebody wrote within this hour and this day. Writing the same paper again and again takes room too, until it is tidied up.
create table private.wrote (
  person uuid primary key references private.people (id) on delete cascade,
  hour timestamptz not null, in_hour bigint not null,
  day date not null, in_day bigint not null
);
alter table private.wrote enable row level security;

create function private.not_too_much() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  size bigint := coalesce(octet_length(new.body), 0) + 500;
  w private.wrote;
begin
  if tg_op = 'INSERT' and (select count(*) > 200 from private.papers x where x.person = new.person) then
    raise sqlstate 'PT413' using message = 'There is no more room on the server for this account.';
  end if;
  insert into private.wrote as x (person, hour, in_hour, day, in_day) values (new.person, date_trunc('hour', now()), size, current_date, size)
    on conflict (person) do update set
      in_hour = case when x.hour = excluded.hour then x.in_hour else 0 end + excluded.in_hour, hour = excluded.hour,
      in_day = case when x.day = excluded.day then x.in_day else 0 end + excluded.in_day, day = excluded.day
    returning * into w;
  if w.in_hour > 60000000 or w.in_day > 300000000 then
    raise sqlstate 'PT429' using message = 'So much was saved that the server takes a break with this account. It goes on within the hour, and everything stays here until then.';
  end if;
  return null;
end $$;
revoke execute on function private.not_too_much() from public, anon, authenticated, service_role;
create trigger not_too_much after insert or update on private.papers for each row execute function private.not_too_much();

-- What is really kept counts, and not the room that older copies still take until they are tidied up. Close to the end of all room, everything counts.
create or replace function private.full() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(octet_length(p.body)) from private.papers p), 0) + coalesce((select sum(octet_length(b.body)) from private.before b), 0) > 300000000
    or pg_database_size(current_database()) > 440000000
$$;
alter table private.papers set (toast.autovacuum_vacuum_scale_factor = 0.05, toast.autovacuum_vacuum_threshold = 500);
alter table private.before set (toast.autovacuum_vacuum_scale_factor = 0.05, toast.autovacuum_vacuum_threshold = 500);

-- ------------------------------------------------------------------ what a phone has no business with

-- How somebody came in stands in their pass: with the password, or with a code from another device.
create function private.came_with_password() returns boolean language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'amr' @> '[{"method": "password"}]', false)
$$;
revoke execute on function private.came_with_password() from public, anon, authenticated, service_role;

-- Game logins are a matter for computers. The server itself, and erasing an account, go past this.
create function private.logins_by_password() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' = 'authenticated' and not private.came_with_password() then
    raise sqlstate 'PT403' using message = 'Game logins are only changed on a computer.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke execute on function private.logins_by_password() from public, anon, authenticated, service_role;
create trigger logins_by_password before insert or delete on private.logins for each row execute function private.logins_by_password();

-- The locked keys, for a device that signed in with the password within the last five minutes, and not at any time before.
create or replace function public.account_locks() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  if not exists (select 1 from jsonb_array_elements(coalesce(current_setting('request.jwt.claims', true)::jsonb -> 'amr', '[]')) a
    where a ->> 'method' = 'password' and (a ->> 'timestamp')::bigint > extract(epoch from now()) - 300) then
    raise sqlstate 'PT403' using message = 'Sign in with your password first.';
  end if;
  return (select p.locks from private.people p where p.id = me);
end $$;
