-- Two optional columns on ratings for the homepage and the Beli-style ranking.
-- Both can be empty, so existing ratings keep working.

-- The album's genres from Apple, like {"Pop","Hip-Hop/Rap"}.
alter table public.ratings
  add column if not exists genres text[];

-- Where the album sits among the user's albums with the same number of stars.
-- Higher means liked more. It's a decimal so a new album can go between two
-- others (halfway between their numbers) without renumbering the rest.
-- Empty for albums that haven't been ranked yet.
alter table public.ratings
  add column if not exists rank_position double precision;
