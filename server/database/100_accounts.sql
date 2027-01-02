-- LODEST4R accounts: who somebody is, the papers their devices share, and the game logins they left here on purpose.
--
-- Everything in `papers` was locked on the person's own device. Nobody can read it here, the owner of this server included.
-- No table can be reached from outside. The functions below are the only doors, and every one of them first asks who is there.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.people (
  id uuid primary key references auth.users (id) on delete cascade,
  made timestamptz not null default now(),
  -- The keys to the papers, locked once with the password and once with the recovery code.
  locks jsonb not null check (jsonb_typeof(locks) = 'object' and pg_column_size(locks) < 4000),
  -- A fingerprint of what the recovery code proves itself with.
  proof text not null check (proof ~ '^[0-9a-f]{64}$')
);

create table private.papers (
  person uuid not null references private.people (id) on delete cascade,
  name text not null check (name ~ '^[A-Za-z0-9_-]{16,64}$'),
  version bigint not null,
  -- Nothing in it means it was thrown away. The line stays, so that every device hears of it.
  body bytea check (octet_length(body) <= 2000000),
  changed timestamptz not null default now(),
  primary key (person, name)
);
-- It is packed and locked already, so squeezing it again would only cost time.
alter table private.papers alter column body set storage external;

-- How a paper stood before the first change of a day, for a few days back.
create table private.before (
  person uuid not null references private.people (id) on delete cascade,
  name text not null,
  day date not null,
  version bigint not null,
  body bytea,
  primary key (person, name, day)
);
alter table private.before alter column body set storage external;

-- A code that lets one more device in, once. `box` is the key to the papers, locked with that code.
create table private.invites (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22,64}$'),
  person uuid not null unique references private.people (id) on delete cascade,
  box text check (length(box) <= 2000),
  until timestamptz not null,
  used timestamptz
);

-- Game logins the server may use while the person's PC is off. The login itself lies in the vault.
create table private.logins (
  id uuid primary key default gen_random_uuid(),
  person uuid not null references private.people (id) on delete cascade,
  slot text not null check (slot ~ '^[A-Za-z0-9_-]{1,120}$'),
  site text not null check (site in ('hoyolab', 'skport')),
  what text[] not null check (what <@ array['check-in'] and cardinality(what) > 0),
  secret uuid not null,
  given timestamptz not null default now(),
  -- What came of it the last time.
  said timestamptz,
  ok boolean,
  trouble text check (length(trouble) <= 300),
  unique (person, slot)
);

create table private.tickets (id uuid primary key default gen_random_uuid(), at timestamptz not null default now());
create table private.tries (what text not null, who text not null, at timestamptz not null default now());
create index tries_who on private.tries (what, who, at);

alter table private.people enable row level security;
alter table private.papers enable row level security;
alter table private.before enable row level security;
alter table private.invites enable row level security;
alter table private.logins enable row level security;
alter table private.tickets enable row level security;
alter table private.tries enable row level security;

-- ------------------------------------------------------------------ inside

-- Who is asking. A device that was signed out is out at once, and not only when its pass runs out.
create function private.me() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  me uuid := (claims ->> 'sub')::uuid;
begin
  if me is null or claims ->> 'role' is distinct from 'authenticated'
    or not exists (select 1 from auth.sessions s where s.id = (claims ->> 'session_id')::uuid and s.user_id = me)
    or not exists (select 1 from private.people p where p.id = me) then
    raise sqlstate 'PT401' using message = 'This device is signed out.';
  end if;
  return me;
end $$;

create function private.text_of(body bytea) returns text language sql immutable set search_path = '' as $$
  select translate(encode(body, 'base64'), E'\n', '')
$$;

-- The free server has room for 500 MB in all. New things stop well before that, so that nothing else breaks.
create function private.full() returns boolean language sql stable security definer set search_path = '' as $$
  select pg_total_relation_size('private.papers') + pg_total_relation_size('private.before') > 300000000
$$;

-- Accounts are only made through LODEST4R. The public way of the sign-in service stays shut.
create function private.only_with_ticket() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from private.tickets t where t.id::text = new.raw_user_meta_data ->> 'ticket' and t.at > now() - interval '1 minute';
  if not found then
    raise exception 'Accounts are made in LODEST4R.';
  end if;
  new.raw_user_meta_data := '{}';
  return new;
end $$;
create trigger lodest4r_only_with_ticket before insert on auth.users for each row execute function private.only_with_ticket();

-- However a login goes, by hand or together with its account, it goes from the vault too.
create function private.empty_vault() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets s where s.id = old.secret;
  return old;
end $$;
create trigger logins_gone after delete on private.logins for each row execute function private.empty_vault();

-- ------------------------------------------------------------------ for somebody who is signed in

-- Every paper with its number, and what is in it where the device has another one.
create function public.papers_get(known jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  return coalesce((
    select jsonb_object_agg(p.name, case when p.version = (known ->> p.name)::bigint
      then jsonb_build_object('version', p.version)
      else jsonb_build_object('version', p.version, 'body', private.text_of(p.body)) end)
    from private.papers p where p.person = me), '{}');
end $$;

-- Puts papers in the place of the ones the device knew. If another device was faster, nothing is overwritten and its paper comes back instead.
create function public.papers_put(papers jsonb) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := private.me();
  n text;
  p jsonb;
  had private.papers;
  fresh bytea;
  said jsonb := '{}';
  grows boolean := false;
begin
  if jsonb_typeof(papers) is distinct from 'object' then
    raise sqlstate 'PT400' using message = 'That could not be read.';
  end if;
  -- One device at a time.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 4));
  for n, p in select * from jsonb_each(papers) loop
    had := null;
    select * into had from private.papers x where x.person = me and x.name = n;
    if coalesce(had.version, 0) <> coalesce((p ->> 'base')::bigint, 0) then
      said := said || jsonb_build_object(n, jsonb_build_object('late', true, 'version', coalesce(had.version, 0), 'body', private.text_of(had.body)));
      continue;
    end if;
    fresh := decode(p ->> 'body', 'base64');
    if n !~ '^[A-Za-z0-9_-]{16,64}$' or octet_length(fresh) > 2000000 then
      raise sqlstate 'PT413' using message = 'One of the papers is too large.';
    end if;
    grows := grows or octet_length(fresh) > coalesce(octet_length(had.body), 0);
    if (select coalesce(sum(octet_length(b.body)), 0) < 4000000 from private.before b where b.person = me) then
      insert into private.before (person, name, day, version, body) values (me, n, current_date, coalesce(had.version, 0), had.body) on conflict do nothing;
    end if;
    insert into private.papers (person, name, version, body) values (me, n, 1, fresh)
      on conflict (person, name) do update set version = private.papers.version + 1, body = excluded.body, changed = now();
    said := said || jsonb_build_object(n, jsonb_build_object('version', coalesce(had.version, 0) + 1));
  end loop;
  delete from private.before b where b.person = me and b.day < current_date - 5;
  if grows and (private.full()
    or (select count(*) > 200 or coalesce(sum(octet_length(x.body)), 0) > 4000000 from private.papers x where x.person = me)) then
    raise sqlstate 'PT413' using message = 'There is no more room on the server for this account.';
  end if;
  return said;
end $$;

-- The papers as they stood when a day began. `day` is one of those account_look names.
create function public.papers_then(day date) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  return coalesce((
    select jsonb_object_agg(x.name, jsonb_build_object('version', x.version, 'body', private.text_of(x.body))) from (
      select distinct on (a.name) a.name, a.version, a.body from (
        select b.name, b.version, b.body, b.day as at from private.before b where b.person = me and b.day >= papers_then.day
        union all
        select p.name, p.version, p.body, 'infinity'::date from private.papers p where p.person = me
      ) a order by a.name, a.at
    ) x where x.version > 0), '{}');
end $$;

-- What the account page shows: the devices, the logins left here, and the days one can go back to.
create function public.account_look() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.me();
  here uuid := (current_setting('request.jwt.claims', true)::jsonb ->> 'session_id')::uuid;
begin
  return jsonb_build_object(
    'made', (select p.made from private.people p where p.id = me),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'here', s.id = here, 'what', left(s.user_agent, 300), 'since', s.created_at, 'seen', greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc')) order by s.created_at)
      from auth.sessions s where s.user_id = me), '[]'),
    'logins', coalesce((select jsonb_agg(jsonb_build_object('slot', l.slot, 'site', l.site, 'what', l.what, 'given', l.given, 'said', l.said, 'ok', l.ok, 'trouble', l.trouble) order by l.slot)
      from private.logins l where l.person = me), '[]'),
    'days', coalesce((select jsonb_agg(d.day order by d.day desc) from (select distinct b.day from private.before b where b.person = me and b.version > 0) d), '[]'),
    'size', (select coalesce(sum(octet_length(x.body)), 0) from private.papers x where x.person = me));
end $$;

-- The locked keys, for a device that signed in with the password just now. One that came in with a code never gets them.
create function public.account_locks() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  if not coalesce(current_setting('request.jwt.claims', true)::jsonb -> 'amr' @> '[{"method": "password"}]', false) then
    raise sqlstate 'PT403' using message = 'Sign in with your password first.';
  end if;
  return (select p.locks from private.people p where p.id = me);
end $$;

-- Signs one device out, this one or another.
create function public.device_end(device uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  delete from auth.sessions s where s.id = device and s.user_id = me;
end $$;

-- A code for one more device. It holds for a quarter of an hour, and a new one takes the place of the old one.
create function public.invite_make(id text, box text) returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := private.me();
  ends timestamptz := now() + interval '15 minutes';
begin
  delete from private.invites i where i.person = me or i.until < now() - interval '1 day';
  insert into private.invites (id, person, box, until) values (invite_make.id, me, invite_make.box, ends);
  return ends;
end $$;

create function public.invite_look(id text) returns text language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  return coalesce((select case when i.used is not null then 'used' when i.until < now() then 'over' else 'open' end
    from private.invites i where i.id = invite_look.id and i.person = me), 'over');
end $$;

create function public.invite_end() returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  delete from private.invites i where i.person = me;
end $$;

-- Leaves a copy of a game login here, for the things it is allowed for and nothing else.
create function public.login_give(slot text, site text, cookies jsonb, what text[]) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  if jsonb_typeof(cookies) is distinct from 'object' or pg_column_size(cookies) > 8000 or cookies = '{}'
    or login_give.slot !~ '^[A-Za-z0-9_-]{1,120}$' or login_give.site not in ('hoyolab', 'skport') or login_give.what is distinct from array['check-in']
    or exists (select 1 from jsonb_each(cookies) c where jsonb_typeof(c.value) <> 'string' or c.key !~ '^[A-Za-z0-9_]{1,40}$' or c.value #>> '{}' ~ '[\s;,]') then
    raise sqlstate 'PT400' using message = 'That login could not be read.';
  end if;
  if (select count(*) >= 20 from private.logins l where l.person = me and l.slot <> login_give.slot) then
    raise sqlstate 'PT413' using message = 'There are too many logins already.';
  end if;
  delete from private.logins l where l.person = me and l.slot = login_give.slot;
  insert into private.logins (person, slot, site, what, secret) values (me, login_give.slot, login_give.site, login_give.what, vault.create_secret(cookies::text));
end $$;

create function public.login_take(slot text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := private.me();
begin
  delete from private.logins l where l.person = me and l.slot = login_take.slot;
end $$;

-- ------------------------------------------------------------------ for the server's own jobs alone

-- The logins of everybody who switched `what` on.
create function public.logins_for(what text) returns table (id uuid, site text, cookies jsonb) language sql stable security definer set search_path = '' as $$
  select l.id, l.site, s.decrypted_secret::jsonb from private.logins l join vault.decrypted_secrets s on s.id = l.secret where logins_for.what = any (l.what)
$$;

create function public.login_said(id uuid, ok boolean, trouble text default null) returns void language sql volatile security definer set search_path = '' as $$
  update private.logins l set said = now(), ok = login_said.ok, trouble = left(login_said.trouble, 300) where l.id = login_said.id
$$;

-- A login that was renewed. What is new takes the place of what had the same name.
create function public.login_fresh(id uuid, cookies jsonb) returns void language sql volatile security definer set search_path = '' as $$
  select vault.update_secret(s.id, (s.decrypted_secret::jsonb || login_fresh.cookies)::text) from private.logins l join vault.decrypted_secrets s on s.id = l.secret where l.id = login_fresh.id
$$;

-- Counts one more try, and says whether it was still one of the allowed ones.
create function public.account_try(what text, who text, most int, minutes int) returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from private.tries t where t.at < now() - interval '1 day';
  insert into private.tries (what, who) values (account_try.what, account_try.who);
  return (select count(*) <= most from private.tries t where t.what = account_try.what and t.who = account_try.who and t.at > now() - make_interval(mins => minutes));
end $$;

create function public.account_ticket() returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  t uuid;
begin
  delete from private.tickets x where x.at < now() - interval '1 minute';
  if private.full() then
    raise sqlstate 'PT507' using message = 'The server is full.';
  end if;
  insert into private.tickets default values returning tickets.id into t;
  return t;
end $$;

create function public.account_new(id uuid, locks jsonb, proof text) returns void language sql volatile security definer set search_path = '' as $$
  insert into private.people (id, locks, proof) values (account_new.id, account_new.locks, account_new.proof)
$$;

-- Other locks around the same keys, and with a new recovery code also another proof.
create function public.account_relock(id uuid, locks jsonb, proof text default null) returns void language sql volatile security definer set search_path = '' as $$
  update private.people p set locks = account_relock.locks, proof = coalesce(account_relock.proof, p.proof) where p.id = account_relock.id
$$;

-- Whose account it is, if the recovery code is the right one.
create function public.account_by_proof(email text, proof text) returns table (id uuid, locks jsonb) language sql stable security definer set search_path = '' as $$
  select p.id, p.locks from private.people p join auth.users u on u.id = p.id where u.email = account_by_proof.email and p.proof = account_by_proof.proof
$$;

create function public.account_locks_of(id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select p.locks from private.people p where p.id = account_locks_of.id
$$;

-- Takes a code that is still good, so that nobody can use it a second time.
create function public.invite_use(id text) returns table (email text, box text) language sql volatile security definer set search_path = '' as $$
  with was as (select i.id, i.person, i.box from private.invites i where i.id = invite_use.id and i.used is null and i.until > now() for update),
    done as (update private.invites i set used = now(), box = null from was where i.id = was.id)
  select u.email::text, was.box from was join auth.users u on u.id = was.person
$$;

create function public.account_devices_end(id uuid, but uuid default null) returns void language sql volatile security definer set search_path = '' as $$
  delete from auth.sessions s where s.user_id = account_devices_end.id and s.id is distinct from account_devices_end.but
$$;

-- How much of an account is still here. After erasing it has to be nothing.
create function public.account_left(id uuid) returns bigint language sql volatile security definer set search_path = '' as $$
  select (select count(*) from auth.users u where u.id = account_left.id)
    + (select count(*) from auth.sessions s where s.user_id = account_left.id)
    + (select count(*) from private.people p where p.id = account_left.id)
    + (select count(*) from private.papers p where p.person = account_left.id)
    + (select count(*) from private.before b where b.person = account_left.id)
    + (select count(*) from private.invites i where i.person = account_left.id)
    + (select count(*) from private.logins l where l.person = account_left.id)
$$;

-- ------------------------------------------------------------------ who may open which door

do $$
declare
  f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' or (n.nspname = 'public' and p.proname ~ '^(papers|account|device|invite|logins?)_') loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', f);
  end loop;
end $$;

grant execute on function
  public.papers_get(jsonb), public.papers_put(jsonb), public.papers_then(date),
  public.account_look(), public.account_locks(), public.device_end(uuid),
  public.invite_make(text, text), public.invite_look(text), public.invite_end(),
  public.login_give(text, text, jsonb, text[]), public.login_take(text)
to authenticated;

grant execute on function
  public.logins_for(text), public.login_said(uuid, boolean, text), public.login_fresh(uuid, jsonb),
  public.account_try(text, text, int, int), public.account_ticket(), public.account_new(uuid, jsonb, text), public.account_relock(uuid, jsonb, text),
  public.account_by_proof(text, text), public.account_locks_of(uuid), public.invite_use(text), public.account_devices_end(uuid, uuid), public.account_left(uuid)
to service_role;
