import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";

const DEFAULT_LIMIT = 6;
const MAX_LIMIT = 20;
// only look at this many of the user's most recent albums
const MAX_ALBUMS = 200;

type Reviewer = {
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

// GET /api/reviews/featured?limit=6
// Other people's ratings of albums the logged in user has rated too, written
// reviews first, then newest. Example item:
// {
//   "id": "…", "spotifyAlbumId": "…", "rating": 4, "review": "so good",
//   "albumName": "BRAT", "artistName": "Charli xcx", "coverUrl": "https://…",
//   "ratedAt": "2026-11-30T18:02:11Z",
//   "reviewer": { "username": "noa", "displayName": "Noa", "avatarUrl": null }
// }
// "reviewer" is null when that person's profile can't be read.
export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  const asked = Number(request.nextUrl.searchParams.get("limit"));
  const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, MAX_LIMIT) : DEFAULT_LIMIT;

  // 1. The albums this user has rated.
  const { data: mine, error: mineError } = await supabase
    .from("ratings")
    .select("spotify_album_id")
    .eq("user_id", user.id)
    .order("rated_at", { ascending: false })
    .limit(MAX_ALBUMS);

  if (mineError) {
    return apiError(500, "DATABASE_ERROR", "Could not load ratings.");
  }

  const albumIds = (mine ?? []).map((r) => r.spotify_album_id);
  if (albumIds.length === 0) {
    return NextResponse.json({ total: 0, reviews: [] });
  }

  // 2. Everyone else's ratings of those albums. Fetch extra, so there's
  //    enough to put written reviews first.
  const { data: others, error: othersError } = await supabase
    .from("ratings")
    .select("id, user_id, spotify_album_id, rating, review, album_name, artist_name, album_cover_url, rated_at")
    .in("spotify_album_id", albumIds)
    .neq("user_id", user.id)
    .order("rated_at", { ascending: false })
    .limit(limit * 5);

  if (othersError) {
    return apiError(500, "DATABASE_ERROR", "Could not load reviews.");
  }

  const hasReview = (r: { review: string | null }) => Boolean(r.review && r.review.trim());
  const picked = [...(others ?? [])]
    // written reviews first; the list is already newest first
    .sort((a, b) => Number(hasReview(b)) - Number(hasReview(a)))
    .slice(0, limit);

  // 3. The reviewers' names, all in one query. If the database doesn't allow
  //    reading other people's profiles, they just come back empty.
  const userIds = [...new Set(picked.map((r) => r.user_id))];
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", userIds)
    : { data: [] };

  const reviewers = new Map<string, Reviewer>(
    (profiles ?? []).map((p) => [
      p.id,
      { username: p.username, displayName: p.display_name, avatarUrl: p.avatar_url },
    ]),
  );

  return NextResponse.json({
    total: picked.length,
    reviews: picked.map((r) => ({
      id: r.id,
      spotifyAlbumId: r.spotify_album_id,
      rating: r.rating,
      review: r.review,
      albumName: r.album_name,
      artistName: r.artist_name,
      coverUrl: r.album_cover_url,
      ratedAt: r.rated_at,
      // never send the other person's user id, only what's shown on screen
      reviewer: reviewers.get(r.user_id) ?? null,
    })),
  });
}
