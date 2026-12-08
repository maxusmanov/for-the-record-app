import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { fetchAll } from "@/lib/api/fetchAll";
import { lookUpGenres } from "@/lib/albumGenres";

// older ratings to give genres per request (Apple allows ~20 searches a minute)
const GENRES_PER_REQUEST = 5;

// GET /api/ratings: the logged in user's own ratings, newest first.
// (Per album ratings from everyone live in ./[spotifyAlbumId]/route.ts.)
export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  // every rating, page by page (one request stops at 1000 rows)
  const { data, error } = await fetchAll((from, to) =>
    supabase
      .from("ratings")
      // every column, so genres are included once that column exists
      .select("*")
      .eq("user_id", user.id)
      .order("rated_at", { ascending: false })
      // ties broken by id, so pages don't overlap or skip rows
      .order("id", { ascending: true })
      .range(from, to),
  );

  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not load ratings.");
  }

  await fillInGenres(supabase, user.id, data ?? []);

  return NextResponse.json({
    total: data?.length ?? 0,
    ratings: data ?? [],
  });
}

type Row = { id: string; album_name: string | null; artist_name: string | null; genres?: string[] | null };

// Ratings saved before genres were looked up (or found through Spotify
// search) have none. Look a few of them up each time, save them, and put
// them in the answer, so the genre filters fill in over a few visits.
// null = never looked up; an empty list = Apple had nothing, don't ask again.
async function fillInGenres(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, rows: Row[]) {
  // the genres column doesn't exist yet: nothing to fill in
  if (rows.length === 0 || !("genres" in rows[0])) return;

  const missing = rows
    .filter((r) => r.genres === null && r.album_name && r.artist_name)
    .slice(0, GENRES_PER_REQUEST);

  await Promise.all(
    missing.map(async (r) => {
      // a page loads the ratings several times at once: share one lookup
      let pending = inFlight.get(r.id);
      if (!pending) {
        pending = lookUpAndSave(supabase, userId, r).finally(() => inFlight.delete(r.id));
        inFlight.set(r.id, pending);
      }
      const genres = await pending;
      if (genres !== null) r.genres = genres;
    }),
  );
}

// rating id -> its lookup that's still running
const inFlight = new Map<string, Promise<string[] | null>>();

async function lookUpAndSave(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, r: Row) {
  const genres = await lookUpGenres(r.album_name!, r.artist_name!);
  // the search failed: leave it for next time
  if (genres === null) return null;
  const { error } = await supabase.from("ratings").update({ genres }).eq("id", r.id).eq("user_id", userId);
  return error ? null : genres;
}
