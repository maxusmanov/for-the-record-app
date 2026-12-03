-- A short bio on each profile, up to 160 characters. Empty = no bio (null).
alter table public.profiles
  add column if not exists bio text
  constraint profiles_bio_length check (char_length(bio) <= 160);

-- Saving your bio. This function only ever changes the bio column of the
-- logged in user's own row, so nobody gets general permission to edit
-- profiles (which would also let them change their username or picture).
create or replace function public.set_bio(new_bio text)
returns text
language plpgsql
security definer set search_path = ''
as $$
declare
  cleaned text := nullif(btrim(new_bio), '');
begin
  if auth.uid() is null then
    raise exception 'not logged in' using errcode = '28000';
  end if;

  update public.profiles set bio = cleaned where id = auth.uid();
  return cleaned;
end;
$$;

-- only logged in users can call it
revoke execute on function public.set_bio(text) from public, anon;
grant execute on function public.set_bio(text) to authenticated;
