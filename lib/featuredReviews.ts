import { createClient } from "./supabase/client";

// One row from GET /api/ratings/[spotifyAlbumId], straight from the ratings table.
type RatingRow = {
  id: string;
  user_id: string;
  spotify_album_id: string;
  rating: number;
  review: string | null;
  album_name: string | null;
  artist_name: string | null;
  album_cover_url: string | null;
  rated_at: string;
};

export type FeaturedReview = {
  id: string;
  spotifyAlbumId: string;
  reviewer: string;
  rating: number;
  review: string | null;
  albumName: string;
  artistName: string;
  coverUrl: string | null;
  ratedAt: string;
};

// shown when the profiles table hides the name or it's empty, never the user id
const UNKNOWN_REVIEWER = "a listener";

// The most we show, so the home page stays short.
const MAX_REVIEWS = 6;

// Other people's ratings of the given albums, written reviews first, then newest.
// Throws only when every request failed, so one bad album doesn't hide the rest.
export async function fetchFeaturedReviews(
  albumIds: string[],
  myUserId: string,
): Promise<FeaturedReview[]> {
  const responses = await Promise.all(
    albumIds.map((id) =>
      fetch(`/api/ratings/${id}`)
        .then((res) => (res.ok ? (res.json() as Promise<{ ratings?: RatingRow[] }>) : null))
        .catch(() => null),
    ),
  );
  if (responses.every((r) => r === null)) throw new Error("could not load reviews");

  const rows = responses
    .flatMap((r) => r?.ratings ?? [])
    .filter((row) => row.user_id !== myUserId)
    .sort(
      (a, b) =>
        Number(Boolean(b.review)) - Number(Boolean(a.review)) ||
        b.rated_at.localeCompare(a.rated_at),
    )
    .slice(0, MAX_REVIEWS);

  const names = await displayNames([...new Set(rows.map((row) => row.user_id))]);

  return rows.map((row) => ({
    id: row.id,
    spotifyAlbumId: row.spotify_album_id,
    reviewer: names.get(row.user_id) ?? UNKNOWN_REVIEWER,
    rating: row.rating,
    review: row.review,
    albumName: row.album_name ?? "unknown album",
    artistName: row.artist_name ?? "",
    coverUrl: row.album_cover_url,
    ratedAt: row.rated_at,
  }));
}

// Display names from the profiles table. Row level security may hide other
// people's profiles, so anything missing just falls back to "a listener".
async function displayNames(userIds: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (userIds.length === 0) return names;

  try {
    const { data, error } = await createClient()
      .from("profiles")
      .select("id, display_name")
      .in("id", userIds);
    if (error || !data) return names;

    for (const p of data as { id: string; display_name: string | null }[]) {
      const name = p.display_name?.trim();
      if (name) names.set(p.id, name);
    }
  } catch {
    // blocked or offline, every reviewer shows as "a listener"
  }
  return names;
}
