-- Everything the server knows, and the only three doors to it:
--   put()   for the server's own jobs and for Claude's scheduled tasks, to write something down
--   live()  for the app, to read what is new. The only one that is open to everybody, and it can only read.
--   start() for the clock, to start a job
-- Nobody gets at the tables themselves. There is nothing about any person in them.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- Where something was read. When two places speak about the same thing, the one with the higher rank wins, field by field.
create table public.sources (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  url text,
  rank int not null default 10,
  tried timestamptz,
  worked timestamptz,
  fails int not null default 0,
  trouble text
);

-- One row for each thing and each place that speaks about it. `list` says what it is: happenings, gives, codes, newcomers, leaks, piece ...
create table public.entries (
  game text not null check (game in ('genshin', 'star-rail', 'zenless', 'wuthering-waves', 'endfield', 'silver-palace')),
  list text not null check (list ~ '^[a-z][a-z-]{1,29}$'),
  id text not null check (length(id) between 1 and 160),
  by text not null references public.sources (id),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  -- When it was first written down, when it last became different, and when that place last said it.
  since timestamptz not null default now(),
  changed timestamptz not null default now(),
  said timestamptz not null default now(),
  gone timestamptz,
  primary key (game, list, id, by)
);
create index entries_by on public.entries (by);
create index entries_changed on public.entries (game, list, changed);

-- Lists that are long or that few people need. The app gets those only when it asks for one by its name.
create table public.long_lists (list text primary key, about text not null);

-- Small things the server has to remember, such as its own address.
create table public.settings (key text primary key, value jsonb not null, about text not null);

-- What the jobs did, for a few weeks.
create table public.runs (
  id bigint generated always as identity primary key,
  job text not null,
  began timestamptz not null default now(),
  ended timestamptz,
  ok boolean,
  said text,
  numbers jsonb not null default '{}'::jsonb
);
create index runs_began on public.runs (began desc);

alter table public.sources enable row level security;
alter table public.entries enable row level security;
alter table public.long_lists enable row level security;
alter table public.settings enable row level security;
alter table public.runs enable row level security;
revoke all on all tables in schema public from anon, authenticated;

create aggregate public.merged (jsonb) (sfunc = jsonb_concat, stype = jsonb, initcond = '{}');

-- Each thing once, put together from everybody who speaks about it. Somebody who only adds to a thing doesn't keep it alive: without a name it isn't shown.
create view public.known with (security_invoker = true) as
  select e.game, e.list, e.id, public.merged(e.data order by s.rank, e.changed) as data, min(e.since) as since, max(e.changed) as changed
  from public.entries e join public.sources s on s.id = e.by
  where e.gone is null
  group by e.game, e.list, e.id;
revoke all on public.known from anon, authenticated;

-- Writes a list down. Everything in it needs an "id". With `whole`, whatever this place said before and no longer says is taken out.
-- An empty list never takes anything out, because an empty answer is more often a fault than the truth.
create function public.put(game text, list text, by text, items jsonb, whole boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  fresh int; other int; taken int := 0;
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'items has to be a list'; end if;
  if exists (select 1 from jsonb_array_elements(items) i where jsonb_typeof(i) <> 'object' or coalesce(i ->> 'id', '') = '') then raise exception 'everything in items needs an id'; end if;
  if (select count(*) <> count(distinct i ->> 'id') from jsonb_array_elements(items) i) then raise exception 'an id is there twice'; end if;
  with was as (select e.id, e.data, e.gone from public.entries e where e.game = put.game and e.list = put.list and e.by = put.by),
  done as (
    insert into public.entries as e (game, list, id, by, data)
    select put.game, put.list, i ->> 'id', put.by, i - 'id' from jsonb_array_elements(items) i
    on conflict on constraint entries_pkey do update
      set data = excluded.data, said = now(), gone = null,
          changed = case when e.data is distinct from excluded.data or e.gone is not null then now() else e.changed end
    returning e.id, e.data
  )
  select count(*) filter (where was.id is null), count(*) filter (where was.id is not null and (was.data is distinct from done.data or was.gone is not null))
  into fresh, other from done left join was on was.id = done.id;
  if whole and jsonb_array_length(items) > 0 then
    update public.entries e set gone = now(), changed = now()
    where e.game = put.game and e.list = put.list and e.by = put.by and e.gone is null
      and not exists (select 1 from jsonb_array_elements(items) i where i ->> 'id' = e.id);
    get diagnostics taken = row_count;
  end if;
  return jsonb_build_object('new', fresh, 'changed', other, 'gone', taken);
end $$;

-- What the app reads. `have` is what it holds already, as { "leaks": "<stamp>" }, and a list that is still the same is left out.
-- `now` comes along so the app can tell whether this PC's clock is right.
create function public.live(game text, have jsonb default '{}'::jsonb, only_list text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with stamps as (
    select e.list, to_char(max(e.changed) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as stamp
    from public.entries e
    where e.game = live.game and case when only_list is null then not exists (select 1 from public.long_lists l where l.list = e.list) else e.list = only_list end
    group by e.list
  )
  select jsonb_build_object(
    'now', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'game', live.game,
    'lists', coalesce((
      select jsonb_object_agg(s.list, jsonb_build_object('stamp', s.stamp) || case when have ->> s.list = s.stamp then '{}'::jsonb else jsonb_build_object('items', coalesce((
        select jsonb_agg(k.data || jsonb_build_object('id', k.id, 'since', to_char(k.since at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) order by k.since desc, k.id)
        from public.known k
        where k.game = live.game and k.list = s.list and k.data ? 'name' and coalesce(k.data ->> 'hide', '') <> 'true'
          -- What ended weeks ago is of no use to anybody.
          and not (coalesce(k.data ->> 'until', '9999') < to_char(now() - interval '14 days', 'YYYY-MM-DD'))
      ), '[]'::jsonb)) end)
      from stamps s
    ), '{}'::jsonb)
  )
$$;

-- Remembers how a place answered.
create function public.heard(source text, called text, url text, trouble text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.sources as s (id, name, url, tried, worked, fails, trouble)
  values (heard.source, heard.called, heard.url, now(), case when heard.trouble is null then now() end, case when heard.trouble is null then 0 else 1 end, left(heard.trouble, 400))
  on conflict (id) do update set name = excluded.name, url = excluded.url, tried = now(),
    worked = case when heard.trouble is null then now() else s.worked end,
    fails = case when heard.trouble is null then 0 else s.fails + 1 end,
    trouble = left(heard.trouble, 400)
$$;

-- The key with which the clock proves that it is the clock. It is made here, kept in the vault, and never shown to anybody.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'job key', 'With this the clock starts the jobs');

create function public.is_clock(key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets s where s.name = 'job key' and s.decrypted_secret = is_clock.key)
$$;

create function public.start(job text, more jsonb default '{}'::jsonb) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := (select value ->> 0 from public.settings where key = 'jobs address'),
    headers := jsonb_build_object('content-type', 'application/json', 'x-job-key', (select decrypted_secret from vault.decrypted_secrets where name = 'job key')),
    body := more || jsonb_build_object('job', start.job),
    timeout_milliseconds := 150000)
$$;

-- Once a day: old notes go, and so does what a place stopped saying long ago.
create function public.tidy() returns void
language sql security definer set search_path = '' as $$
  delete from public.runs where began < now() - interval '30 days';
  update public.entries e set gone = now(), changed = now()
    from public.sources s
    where s.id = e.by and s.rank <= 10 and e.gone is null and e.list <> 'leaks' and e.said < now() - interval '14 days' and s.worked > now() - interval '2 days';
  delete from public.entries where gone < now() - interval '60 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.live(text, jsonb, text) to anon, authenticated;

insert into public.sources (id, name, url, rank) values
  ('claude', 'Read and checked by Claude', null, 50),
  ('by-hand', 'Written down by hand', null, 100);
