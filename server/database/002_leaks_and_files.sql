-- Posts from the leak channels, a folder for large files that everybody may read, and a way to hand in long lists.
--   posts_in()       the job writes down what the channels posted
--   leaks_to_read()  what nobody has looked at yet, for Claude's scheduled task
--   leaks_read()     what Claude saw in it
--   leaks_out()      turns the posts into the list the app reads. Both of the others end with it.

create table public.posts (
  channel text not null check (channel ~ '^\w{4,40}$'),
  id int not null,
  at timestamptz not null,
  -- The channel it was passed on from.
  of text,
  of_url text,
  words text not null default '',
  -- Only the addresses. The pictures stay with Telegram, whose addresses change from time to time; `fresh` is when they were read last.
  pictures text[] not null default '{}',
  videos int not null default 0,
  fresh timestamptz not null default now(),
  -- The first post of the series it belongs to. That one's row speaks for all of them.
  first int not null,
  -- False for another game than our six, empty as long as nobody knows.
  ours boolean,
  game text check (game in ('genshin', 'star-rail', 'zenless', 'wuthering-waves', 'endfield', 'silver-palace')),
  version text,
  name text,
  kind text,
  note text,
  spoiler boolean not null default false,
  hide boolean not null default false,
  -- When Claude looked at it. Until then everything above comes from simple rules.
  looked timestamptz,
  primary key (channel, id)
);
create index posts_first on public.posts (channel, first);
create index posts_to_read on public.posts (at desc) where looked is null and id = first;
alter table public.posts enable row level security;
revoke all on public.posts from anon, authenticated;

-- As before, but two writers of the same list now wait for each other, and the time is taken once it is one's turn.
-- So whoever has read everything up to a stamp can't have missed anything older than it.
create or replace function public.put(game text, list text, by text, items jsonb, whole boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz; fresh int; other int; taken int := 0;
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'items has to be a list'; end if;
  if exists (select 1 from jsonb_array_elements(items) i where jsonb_typeof(i) <> 'object' or coalesce(i ->> 'id', '') = '') then raise exception 'everything in items needs an id'; end if;
  if (select count(*) <> count(distinct i ->> 'id') from jsonb_array_elements(items) i) then raise exception 'an id is there twice'; end if;
  perform pg_advisory_xact_lock(hashtext(put.game || '/' || put.list));
  t := clock_timestamp();
  with was as (select e.id, e.data, e.gone from public.entries e where e.game = put.game and e.list = put.list and e.by = put.by),
  done as (
    insert into public.entries as e (game, list, id, by, data, since, changed, said)
    select put.game, put.list, i ->> 'id', put.by, i - 'id', t, t, t from jsonb_array_elements(items) i
    on conflict on constraint entries_pkey do update
      set data = excluded.data, said = t, gone = null,
          changed = case when e.data is distinct from excluded.data or e.gone is not null then t else e.changed end
    returning e.id, e.data
  )
  select count(*) filter (where was.id is null), count(*) filter (where was.id is not null and (was.data is distinct from done.data or was.gone is not null))
  into fresh, other from done left join was on was.id = done.id;
  if whole and jsonb_array_length(items) > 0 then
    update public.entries e set gone = t, changed = t
    where e.game = put.game and e.list = put.list and e.by = put.by and e.gone is null
      and not exists (select 1 from jsonb_array_elements(items) i where i ->> 'id' = e.id);
    get diagnostics taken = row_count;
  end if;
  return jsonb_build_object('new', fresh, 'changed', other, 'gone', taken);
end $$;

-- Takes out everything one place said about a list. Nothing is deleted yet, so that the app hears about it.
create function public.take_out(game text, list text, by text, before timestamptz default 'infinity') returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext(take_out.game || '/' || take_out.list));
  update public.entries e set gone = clock_timestamp(), changed = clock_timestamp()
    where e.game = take_out.game and e.list = take_out.list and e.by = take_out.by and e.gone is null and e.said < take_out.before;
  get diagnostics n = row_count;
  return n;
end $$;

-- What the app reads. `have` is what it holds already, as { "leaks": "<stamp>" }. Of such a list it only gets what changed since:
-- `items` is new or different, `gone` is no longer there. Without `gone`, `items` is everything there is.
create or replace function public.live(game text, have jsonb default '{}'::jsonb, only_list text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with stamps as (
    select e.list, max(e.changed) as newest,
      -- What was taken out is forgotten after 60 days. Whoever comes back later than that gets everything again.
      (select case when h > now() - interval '50 days' then h end from (select case when have ->> e.list ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$' then (have ->> e.list)::timestamptz end as h) x) as had
    from public.entries e
    where e.game = live.game and case when only_list is null then not exists (select 1 from public.long_lists l where l.list = e.list) else e.list = only_list end
    group by e.list
  ), there as (
    select s.list, s.newest, s.had, k.id,
      k.data || jsonb_build_object('id', k.id, 'since', to_char(k.since at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) as item, k.since
    from stamps s join public.known k on k.game = live.game and k.list = s.list
    where k.data ? 'name' and coalesce(k.data ->> 'hide', '') <> 'true'
      -- What ended weeks ago is of no use to anybody.
      and not (coalesce(k.data ->> 'until', '9999') < to_char(now() - interval '14 days', 'YYYY-MM-DD'))
  ), moved as (
    select distinct e.list, e.id from stamps s join public.entries e on e.game = live.game and e.list = s.list and e.changed > s.had
  )
  select jsonb_build_object(
    'now', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'game', live.game,
    'lists', coalesce((
      select jsonb_object_agg(s.list, jsonb_build_object('stamp', to_char(s.newest at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) || case
        when s.had is null then jsonb_build_object('items', coalesce((select jsonb_agg(t.item order by t.since desc, t.id) from there t where t.list = s.list), '[]'::jsonb))
        when s.newest <= s.had then '{}'::jsonb
        else jsonb_build_object(
          'items', coalesce((select jsonb_agg(t.item order by t.since desc, t.id) from there t where t.list = s.list and exists (select 1 from moved m where m.list = t.list and m.id = t.id)), '[]'::jsonb),
          'gone', coalesce((select jsonb_agg(m.id) from moved m where m.list = s.list and not exists (select 1 from there t where t.list = m.list and t.id = m.id)), '[]'::jsonb))
        end)
      from stamps s
    ), '{}'::jsonb)
  )
$$;

-- "7.4" comes after "7.3", and "8.x" after both.
create function public.later(a text, b text) returns boolean
language sql immutable set search_path = '' as $$
  select string_to_array(replace(lower(a), 'x', '99'), '.')::int[] > string_to_array(replace(lower(b), 'x', '99'), '.')::int[]
$$;

create function public.leaks_out() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g text; now_live text; items jsonb; said jsonb := '{}'::jsonb;
begin
  foreach g in array array['genshin', 'star-rail', 'zenless', 'wuthering-waves', 'endfield', 'silver-palace'] loop
    select k.data ->> 'name' into now_live from public.known k where k.game = g and k.list = 'version' and k.id = 'live';
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', h.channel || '/' || h.id, 'name', h.name, 'kind', coalesce(h.kind, 'Leak'), 'note', coalesce(h.note, ''), 'version', h.version,
      'at', to_char(h.at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', h.of, 'url', 'https://t.me/' || h.channel || '/' || h.id,
      -- The addresses are long, so the app gets eight at most and hears how many there are in all.
      'pictures', (select jsonb_agg(y.address) from (select x.address from public.posts p, unnest(p.pictures) with ordinality x (address, n) where p.channel = h.channel and p.first = h.id order by p.id, x.n limit 8) y),
      'total', (select case when sum(cardinality(p.pictures)) > 8 then sum(cardinality(p.pictures)) end from public.posts p where p.channel = h.channel and p.first = h.id),
      'videos', (select nullif(sum(p.videos), 0) from public.posts p where p.channel = h.channel and p.first = h.id),
      'spoiler', case when h.spoiler then true end,
      'plain', case when h.looked is null then true end)))
    into items
    from public.posts h
    where h.id = h.first and h.ours and h.game = g and h.name is not null and not h.hide
      -- What has come out is no leak any more, and what nobody can place goes after a while.
      and case when h.version is null then h.at > now() - interval '45 days' else h.at > now() - interval '150 days' and (now_live is null or public.later(h.version, now_live)) end;
    if items is null then
      perform public.take_out(g, 'leaks', 'telegram');
    else
      said := said || jsonb_build_object(g, public.put(g, 'leaks', 'telegram', items, true));
    end if;
  end loop;
  return said;
end $$;

-- The job's side. What Claude has looked at keeps its words; only the picture addresses are renewed.
create function public.posts_in(items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare fresh_ones int;
begin
  with done as (
    insert into public.posts as p (channel, id, at, of, of_url, words, pictures, videos, first, ours, game, version, name, kind, note, spoiler)
    select i.channel, i.id, i.at, i.of, i.of_url, coalesce(i.words, ''), coalesce(i.pictures, '{}'), coalesce(i.videos, 0), i.first, i.ours, i.game, i.version, i.name, i.kind, i.note, coalesce(i.spoiler, false)
    from jsonb_to_recordset(items) as i (channel text, id int, at timestamptz, of text, of_url text, words text, pictures text[], videos int, first int, ours boolean, game text, version text, name text, kind text, note text, spoiler boolean)
    on conflict (channel, id) do update set
      pictures = case when cardinality(excluded.pictures) > 0 then excluded.pictures else p.pictures end, videos = excluded.videos, fresh = now(),
      words = excluded.words
    returning (xmax = 0) as is_new
  )
  select count(*) filter (where is_new) into fresh_ones from done;
  return jsonb_build_object('new', fresh_ones, 'out', public.leaks_out());
end $$;

-- Claude's side. The newest come first, each with the series before it, because a post without words often goes on with what came before.
create function public.leaks_to_read(most int default 40) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'post', h.channel || '/' || h.id, 'at', to_char(h.at at time zone 'utc', 'YYYY-MM-DD HH24:MI'), 'of', h.of, 'words', h.words,
    'pictures', (select jsonb_agg(x.address order by p.id, x.n) from public.posts p, unnest(p.pictures) with ordinality x (address, n) where p.channel = h.channel and p.first = h.id),
    'videos', (select nullif(sum(p.videos), 0) from public.posts p where p.channel = h.channel and p.first = h.id),
    'guess', jsonb_strip_nulls(jsonb_build_object('game', h.game, 'version', h.version, 'kind', h.kind, 'name', h.name)),
    'before', (select jsonb_strip_nulls(jsonb_build_object('post', b.channel || '/' || b.id, 'at', to_char(b.at at time zone 'utc', 'YYYY-MM-DD HH24:MI'), 'of', b.of, 'words', left(b.words, 200), 'game', b.game, 'version', b.version, 'name', b.name))
      from public.posts b where b.channel = h.channel and b.id = b.first and b.id < h.id order by b.id desc limit 1)
  )) order by h.at desc), '[]'::jsonb)
  from (
    select p.* from public.posts p left join public.known k on k.game = p.game and k.list = 'version' and k.id = 'live'
    where p.id = p.first and p.looked is null and p.ours is distinct from false and p.at > now() - interval '30 days'
      -- What has come out already needs no description.
      and (p.version is null or k.id is null or public.later(p.version, k.data ->> 'name'))
    order by p.at desc limit most) h
$$;

-- One entry for each series: { post, game, version, name, kind, note, spoiler }.
-- { post, hide: true } for what nobody needs, { post } alone for another game, { post, with } when it belongs to an earlier series.
create function public.leaks_read(items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  i jsonb; c text; n int; target int; did int := 0;
begin
  for i in select * from jsonb_array_elements(items) loop
    c := split_part(i ->> 'post', '/', 1); n := split_part(i ->> 'post', '/', 2)::int;
    if not exists (select 1 from public.posts p where p.channel = c and p.id = n and p.first = n) then raise exception 'there is no series that begins with %', i ->> 'post'; end if;
    if i ? 'with' then
      select p.first into target from public.posts p where p.channel = c and split_part(i ->> 'with', '/', 1) = c and p.id = split_part(i ->> 'with', '/', 2)::int;
      if target is null or target >= n then raise exception '% can only join an earlier series of the same channel', i ->> 'post'; end if;
      update public.posts p set first = target, looked = now() where p.channel = c and p.first = n;
    else
      update public.posts p set looked = now(), ours = (i ->> 'game') is not null or coalesce((i ->> 'hide')::boolean, false), game = coalesce(i ->> 'game', case when i ? 'hide' then p.game end),
        version = case when i ? 'game' then i ->> 'version' else p.version end, name = coalesce(i ->> 'name', p.name), kind = coalesce(i ->> 'kind', p.kind), note = coalesce(i ->> 'note', p.note),
        spoiler = coalesce((i ->> 'spoiler')::boolean, false), hide = coalesce((i ->> 'hide')::boolean, false)
      where p.channel = c and p.id = n;
    end if;
    did := did + 1;
  end loop;
  return jsonb_build_object('read', did, 'out', public.leaks_out());
end $$;

-- Which posts the app shows with addresses that may have gone stale.
create function public.posts_to_renew(older_than interval default '20 hours', most int default 3) returns table (channel text, id int)
language sql stable security definer set search_path = '' as $$
  select p.channel, max(p.id) from public.posts p join public.posts h on h.channel = p.channel and h.id = p.first
  where cardinality(p.pictures) > 0 and p.fresh < now() - older_than
    and exists (select 1 from public.entries e where e.list = 'leaks' and e.by = 'telegram' and e.game = h.game and e.id = h.channel || '/' || h.id and e.gone is null)
  group by p.channel, p.id / 20 order by min(p.fresh) limit most
$$;

-- New addresses for posts that were there before. A post that has been taken down is marked as read too, or it would be asked for again and again.
create function public.posts_renewed(channel text, upto int, items jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.posts p set pictures = i.pictures, fresh = now()
    from jsonb_to_recordset(items) as i (id int, pictures text[])
    where p.channel = posts_renewed.channel and p.id = i.id and cardinality(i.pictures) > 0;
  get diagnostics n = row_count;
  update public.posts p set fresh = now() where p.channel = posts_renewed.channel and p.id <= upto and p.id > upto - 20 and p.fresh < now() - interval '1 minute';
  if n > 0 then perform public.leaks_out(); end if;
  return n;
end $$;

-- Large files that everybody may read, such as the team builder's. Writing takes an address that the job hands out and that is good for two hours.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('open', 'open', true, 26214400, array['application/json', 'text/plain', 'image/webp', 'image/png', 'image/jpeg']);
create table public.doors (file text primary key, address text not null, until timestamptz not null);
alter table public.doors enable row level security;
revoke all on public.doors from anon, authenticated;

-- Handing in a list as a file, for lists that are too long to type. ticket() gives Claude a word that is good for an hour and for one place only,
-- and hand_in() takes the list from whoever shows that word in the header x-ticket. Only the word's fingerprint is kept.
create table public.tickets (print text primary key, by text not null references public.sources (id) on delete cascade, until timestamptz not null);
alter table public.tickets enable row level security;
revoke all on public.tickets from anon, authenticated;

create function public.ticket(by text) returns text
language plpgsql security definer set search_path = '' as $$
declare word text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  delete from public.tickets where until < now();
  insert into public.tickets values (encode(extensions.digest(word, 'sha256'), 'hex'), ticket.by, now() + interval '1 hour');
  return word;
end $$;

create function public.hand_in(game text, list text, items jsonb, whole boolean default true) returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '30s' as $$
declare who text;
begin
  select t.by into who from public.tickets t
    where t.until > now() and t.print = encode(extensions.digest(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-ticket', ''), 'sha256'), 'hex');
  if who is null then raise exception 'this ticket is not good' using errcode = '42501'; end if;
  return public.put(hand_in.game, hand_in.list, who, hand_in.items, hand_in.whole);
end $$;

-- Once a day. Posts are kept for half a year, and what a place stopped saying goes after two weeks, as long as that place still answers.
create or replace function public.tidy() returns void
language sql security definer set search_path = '' as $$
  delete from public.runs where began < now() - interval '30 days';
  delete from public.doors where until < now();
  delete from public.tickets where until < now();
  delete from public.posts where at < now() - interval '180 days';
  select public.take_out(x.game, x.list, x.by, now() - interval '14 days') from (
    select distinct e.game, e.list, e.by from public.entries e join public.sources s on s.id = e.by
    where s.rank < 50 and e.gone is null and e.list <> 'leaks' and e.said < now() - interval '14 days' and s.worked > now() - interval '2 days') x;
  delete from public.entries where gone < now() - interval '60 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$;

-- A place may now be given its rank by the job.
drop function public.heard(text, text, text, text);
create function public.heard(source text, called text, url text, trouble text default null, rank int default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.sources as s (id, name, url, rank, tried, worked, fails, trouble)
  values (heard.source, heard.called, heard.url, least(coalesce(heard.rank, 10), 49), now(), case when heard.trouble is null then now() end, case when heard.trouble is null then 0 else 1 end, left(heard.trouble, 400))
  on conflict (id) do update set name = excluded.name, url = excluded.url, tried = now(), rank = case when heard.rank is null then s.rank else excluded.rank end,
    worked = case when heard.trouble is null then now() else s.worked end,
    fails = case when heard.trouble is null then 0 else s.fails + 1 end,
    trouble = left(heard.trouble, 400)
$$;

revoke execute on function public.take_out(text, text, text, timestamptz), public.later(text, text), public.leaks_out(), public.posts_in(jsonb), public.leaks_to_read(int), public.leaks_read(jsonb),
  public.posts_to_renew(interval, int), public.posts_renewed(text, int, jsonb), public.ticket(text), public.hand_in(text, text, jsonb, boolean), public.heard(text, text, text, text, int) from public, anon, authenticated;
grant execute on function public.take_out(text, text, text, timestamptz), public.later(text, text), public.leaks_out(), public.posts_in(jsonb), public.leaks_to_read(int), public.leaks_read(jsonb),
  public.posts_to_renew(interval, int), public.posts_renewed(text, int, jsonb), public.ticket(text), public.hand_in(text, text, jsonb, boolean), public.heard(text, text, text, text, int) to service_role;
grant execute on function public.hand_in(text, text, jsonb, boolean) to anon, authenticated;

insert into public.sources (id, name, url, rank) values ('telegram', 'Leak channels on Telegram', 'https://t.me/s/Seele_Leaks', 10);
insert into public.settings (key, value, about) values
  ('jobs address', '"https://hydvptmlrpbrufzwyxss.supabase.co/functions/v1/jobs"', 'Where the clock starts the jobs'),
  ('leak channels', '["Seele_Leaks"]', 'Public Telegram channels that are read for leaks');
