import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";
import { fetchAll } from "@/lib/api/fetchAll";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 30;

// GET /api/feed?limit=10
// The latest ratings from the logged in user's friends, newest first.
// Friends = people you follow who also follow you back.
// Each item has the album's average across everyone, for "hot takes":
// { "friends": 3, "items": [{ "id": "…", "spotifyAlbumId": "…", "rating": 2,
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

  // 1. Friends: who this user follows, and who follows them, both at once.
  const [iFollow, followMe] = await Promise.all([
    supabase.from("follows").select("following_id").eq("follower_id", user.id),
    supabase.from("follows").select("follower_id").eq("following_id", user.id),
  ]);

  if (isMissingTable(iFollow.error)) {
    return apiError(503, "FEED_NOT_READY", "Following isn't set up in the database yet.");
  }
  if (iFollow.error || followMe.error) {
    return apiError(500, "DATABASE_ERROR", "Could not load the feed.");
  }

  // only people on both lists
  const followsBack = new Set((followMe.data ?? []).map((f) => f.follower_id));
  const ids = (iFollow.data ?? []).map((f) => f.following_id).filter((id) => followsBack.has(id));
  const following = iFollow.data?.length ?? 0;
  if (ids.length === 0) return NextResponse.json({ friends: 0, following, items: [] });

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
    // every rating of these albums for the averages, page by page, so a
    // popular album's average isn't cut off at 1000 ratings
    albumIds.length
      ? fetchAll<{ spotify_album_id: string; rating: number }>((from, to) =>
          supabase
            .from("ratings")
            .select("id, spotify_album_id, rating")
            .in("spotify_album_id", albumIds)
            .order("id")
            .range(from, to),
        )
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
    friends: ids.length,
    following,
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
