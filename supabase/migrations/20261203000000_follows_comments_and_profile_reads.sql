-- Following, comments, and letting people see each other's profiles.
-- Row level security (RLS) rules make sure people can only change their own rows.

-- 1. Profiles: logged-in users can read everyone's profile
--    (search, other people's profiles, names on reviews and comments).
create policy "logged in users can read profiles"
  on public.profiles for select to authenticated
  using (true);

-- 2. Follows: one row per "follower follows following".
create table if not exists public.follows (
  follower_id  uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

-- finding someone's followers quickly
create index if not exists follows_following_id_idx on public.follows (following_id);

alter table public.follows enable row level security;

create policy "logged in users can read follows"
  on public.follows for select to authenticated
  using (true);

create policy "users can follow as themselves"
  on public.follows for insert to authenticated
  with check (follower_id = auth.uid());

create policy "users can unfollow as themselves"
  on public.follows for delete to authenticated
  using (follower_id = auth.uid());

-- 3. Comments on a rating or review (column names as Varsha built it:
--    review_id = the rating, commenter_id = who wrote it, content = the text).
create table if not exists public.comments (
  id           uuid primary key default gen_random_uuid(),
  review_id    uuid not null references public.ratings(id) on delete cascade,
  commenter_id uuid not null references public.profiles(id) on delete cascade,
  content      text not null check (char_length(btrim(content)) between 1 and 500),
  created_at   timestamptz not null default now()
);

create index if not exists comments_review_id_idx on public.comments (review_id, created_at);

alter table public.comments enable row level security;

create policy "logged in users can read comments"
  on public.comments for select to authenticated
  using (true);

create policy "users can comment as themselves"
  on public.comments for insert to authenticated
  with check (commenter_id = auth.uid());

-- only the person who wrote a comment can delete it (no editing)
create policy "users can delete their own comments"
  on public.comments for delete to authenticated
  using (commenter_id = auth.uid());
