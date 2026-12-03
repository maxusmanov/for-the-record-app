import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 30;

// GET /api/feed?limit=10
// The latest ratings from people the logged in user follows, newest first.
// Each item has the album's average across everyone, for "hot takes":
// { "following": 3, "items": [{ "id": "…", "spotifyAlbumId": "…", "rating": 2,
//   "review": "…", "albumName": "Blonde", "artistName": "Frank Ocean",
//   "coverUrl": "…", "ratedAt": "…", "average": 4.6,
//   "author": { "username": "maya", "displayName": "Maya", "avatarUrl": null } }] }
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const asked = Number(request.nextUrl.searchParams.get("limit"));
  const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, MAX_LIMIT) : DEFAULT_LIMIT;

  // 1. Who this user follows.
  const { data: follows, error: followsError } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", user.id);

  if (isMissingTable(followsError)) {
    return apiError(503, "FEED_NOT_READY", "Following isn't set up in the database yet.");
  }
  if (followsError) return apiError(500, "DATABASE_ERROR", "Could not load the feed.");

  const ids = (follows ?? []).map((f) => f.following_id);
  if (ids.length === 0) return NextResponse.json({ following: 0, items: [] });

  // 2. Their latest ratings.
  const { data: rows, error } = await supabase
    .from("ratings")
    .select("id, user_id, spotify_album_id, rating, review, album_name, artist_name, album_cover_url, rated_at")
    .in("user_id", ids)
    .order("rated_at", { ascending: false })
    .limit(limit);

  if (error) return apiError(500, "DATABASE_ERROR", "Could not load the feed.");
  const ratings = rows ?? [];

  // 3. Names, and every rating of these albums for the averages, both at once.
  const albumIds = [...new Set(ratings.map((r) => r.spotify_album_id))];
  const authorIds = [...new Set(ratings.map((r) => r.user_id))];
  const [{ data: profiles }, { data: all }] = await Promise.all([
    authorIds.length
      ? supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", authorIds)
      : Promise.resolve({ data: [] as { id: string; username: string; display_name: string | null; avatar_url: string | null }[] }),
    albumIds.length
      ? supabase.from("ratings").select("spotify_album_id, rating").in("spotify_album_id", albumIds)
      : Promise.resolve({ data: [] as { spotify_album_id: string; rating: number }[] }),
  ]);

  const people = new Map((profiles ?? []).map((p) => [p.id, p]));
  const sums = new Map<string, { total: number; count: number }>();
  for (const r of all ?? []) {
    const s = sums.get(r.spotify_album_id) ?? { total: 0, count: 0 };
    s.total += r.rating;
    s.count += 1;
    sums.set(r.spotify_album_id, s);
  }

  return NextResponse.json({
    following: ids.length,
    items: ratings.map((r) => {
      const p = people.get(r.user_id);
      const s = sums.get(r.spotify_album_id);
      return {
        id: r.id,
        spotifyAlbumId: r.spotify_album_id,
        rating: r.rating,
        review: r.review,
        albumName: r.album_name,
        artistName: r.artist_name,
        coverUrl: r.album_cover_url,
        ratedAt: r.rated_at,
        average: s ? Math.round((s.total / s.count) * 10) / 10 : null,
        // user ids aren't sent, only what's shown
        author: p ? { username: p.username, displayName: p.display_name, avatarUrl: p.avatar_url } : null,
      };
    }),
  });
}
