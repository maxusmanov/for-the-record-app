-- Sign up: save the username and name the person typed in the app.
-- (A later edit made this use the start of the email for both, so the
-- username from the sign up form was ignored.)
-- If there's no username, like an account made in the Supabase dashboard,
-- it still falls back to the start of the email, cleaned up to fit the
-- username rules (lowercase letters, numbers and _, at most 20).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  chosen   text := lower(nullif(btrim(new.raw_user_meta_data ->> 'username'), ''));
  fallback text := left(regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g'), 20);
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(chosen, fallback),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), coalesce(chosen, fallback))
  );
  return new;
end;
$$;
