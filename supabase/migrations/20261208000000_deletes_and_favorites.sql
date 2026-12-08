-- Deleting your own ratings and comments on them, and favorite albums
-- saved to the profile so others can see them.
-- Safe to run more than once.

-- 1. You can delete your own ratings. (The ratings table was made outside
--    these migrations, so only add the rule if it doesn't have one yet.)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ratings' and cmd = 'DELETE'
  ) then
    create policy "users can delete their own ratings"
      on public.ratings for delete to authenticated
      using (user_id = auth.uid());
  end if;
end $$;

-- 2. Comments on your ratings are yours to remove too, whoever wrote them
--    (the writer can still delete their own, from the earlier migration).
drop policy if exists "rating owners can delete comments on their ratings" on public.comments;
create policy "rating owners can delete comments on their ratings"
  on public.comments for delete to authenticated
  using (
    exists (
      select 1 from public.ratings r
      where r.id = comments.review_id and r.user_id = auth.uid()
    )
  );

-- 3. Favorite albums on the profile (up to 4 Spotify album ids, in order),
--    so other people can see them. They used to be kept only in the browser.
alter table public.profiles
  add column if not exists favorite_albums text[] not null default '{}';

alter table public.profiles drop constraint if exists profiles_favorite_albums_max;
alter table public.profiles
  add constraint profiles_favorite_albums_max check (cardinality(favorite_albums) <= 4);

-- Saving your favorites. Like set_bio, it only changes this one column of
-- the logged in user's own row.
create or replace function public.set_favorite_albums(album_ids text[])
returns text[]
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not logged in' using errcode = '28000';
  end if;

  update public.profiles
    set favorite_albums = coalesce(album_ids, '{}')
    where id = auth.uid();
  return coalesce(album_ids, '{}');
end;
$$;

revoke execute on function public.set_favorite_albums(text[]) from public, anon;
grant execute on function public.set_favorite_albums(text[]) to authenticated;
