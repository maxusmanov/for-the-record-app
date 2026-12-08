import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";

const MAX_FAVORITES = 4;
const SPOTIFY_ALBUM_ID_RE = /^[A-Za-z0-9]{22}$/;

// PUT /api/profile/favorites  { "albumIds": ["…", "…"] }
// Saves the logged in user's favorite albums (up to 4 Spotify album ids, in
// order), so they show on their profile for everyone.
// Answers { "albumIds": [...] }.
export async function PUT(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const body = await request.json().catch(() => null);
  const ids: unknown = body?.albumIds;
  if (
    !Array.isArray(ids) ||
    ids.length > MAX_FAVORITES ||
    !ids.every((id) => typeof id === "string" && SPOTIFY_ALBUM_ID_RE.test(id)) ||
    new Set(ids).size !== ids.length
  ) {
    return apiError(400, "INVALID_FAVORITES", `Send up to ${MAX_FAVORITES} different album ids.`);
  }

  // only ever changes your own profile (see the migration)
  const { data, error } = await supabase.rpc("set_favorite_albums", { album_ids: ids });

  // PGRST202: the function doesn't exist yet (migration not run)
  if (error?.code === "PGRST202") {
    return apiError(503, "FAVORITES_NOT_READY", "Favorites aren't set up in the database yet.");
  }
  if (error) {
    console.error("PUT /api/profile/favorites failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not save favorites.");
  }

  return NextResponse.json({ albumIds: data });
}
