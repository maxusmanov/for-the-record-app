-- Likes on ratings, and what's needed for the notifications bell.
-- Notifications aren't stored in their own table: they're read from the
-- comments, likes and follows that already exist (see /api/notifications),
-- so they can never get out of step with them.

-- 1. Likes: one row per "user likes rating". Liking twice isn't possible
--    because the pair is the primary key.
create table if not exists public.likes (
  rating_id  uuid not null references public.ratings(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (rating_id, user_id)
);

-- the newest likes on someone's ratings, for their notifications
create index if not exists likes_created_at_idx on public.likes (created_at desc);

alter table public.likes enable row level security;

create policy "logged in users can read likes"
  on public.likes for select to authenticated
  using (true);

create policy "users can like as themselves"
  on public.likes for insert to authenticated
  with check (user_id = auth.uid());

create policy "users can unlike as themselves"
  on public.likes for delete to authenticated
  using (user_id = auth.uid());

-- 2. When you last opened your notifications. Anything newer gets the
--    dot on the bell. Null = never opened, so everything is new.
alter table public.profiles
  add column if not exists notifications_seen_at timestamptz;

-- Marks your notifications as seen. Like set_bio, it only ever changes
-- this one column of the logged in user's own row.
create or replace function public.mark_notifications_seen()
returns timestamptz
language plpgsql
security definer set search_path = ''
as $$
declare
  seen timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'not logged in' using errcode = '28000';
  end if;

  update public.profiles set notifications_seen_at = seen where id = auth.uid();
  return seen;
end;
$$;

revoke execute on function public.mark_notifications_seen() from public, anon;
grant execute on function public.mark_notifications_seen() to authenticated;
