-- Profile pictures. They live in a Supabase Storage bucket called "avatars",
-- one folder per person (avatars/<their user id>/<file>). Anyone can view
-- them, so the app can show them like any image link.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- People can only add, replace or delete files in their own folder.
create policy "users can upload their own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "users can replace their own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "users can delete their own avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- needed to list your own folder (to clean up old pictures)
create policy "users can see their own avatar files"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Setting your picture. Like set_bio, this only changes the logged in user's
-- own row, and only accepts a picture from their own folder in a Supabase
-- avatars bucket, so nobody can point their picture at some other website.
-- null removes the picture.
create or replace function public.set_avatar(new_url text)
returns text
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not logged in' using errcode = '28000';
  end if;

  if new_url is not null and new_url !~ (
    '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/avatars/'
    || auth.uid()::text || '/[A-Za-z0-9._-]+$'
  ) then
    raise exception 'not your picture' using errcode = '22023';
  end if;

  update public.profiles set avatar_url = new_url where id = auth.uid();
  return new_url;
end;
$$;

revoke execute on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;
