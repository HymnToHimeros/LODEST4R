-- New versions of the program itself: a folder everybody may fetch them from, and the key that proves they are ours.
-- The key is made here, kept in the vault, and never shown to anybody. Only the function `release` may use it.
-- Never make it anew: every LODEST4R out there believes this one alone, so with another one nobody could update any more.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('updates', 'updates', true, 41943040, array['application/octet-stream', 'application/json']);

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'update key', 'With this a new version of LODEST4R is signed')
  where not exists (select 1 from vault.secrets where name = 'update key');

create function public.update_key() returns text
language sql stable security definer set search_path = '' as $$
  select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'update key'
$$;
revoke execute on function public.update_key() from public, anon, authenticated;
grant execute on function public.update_key() to service_role;
