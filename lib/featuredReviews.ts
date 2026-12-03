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

// One item from GET /api/reviews/featured.
type ReviewItem = {
  id: string;
  spotifyAlbumId: string;
  rating: number;
  review: string | null;
  albumName: string | null;
  artistName: string | null;
  coverUrl: string | null;
  ratedAt: string;
  // null when the database doesn't let us read that person's profile
  reviewer: { username: string | null; displayName: string | null } | null;
};

// shown when the reviewer's name can't be read, never the user id
const UNKNOWN_REVIEWER = "a listener";

// The most we show, so the home page stays short.
const MAX_REVIEWS = 6;

// Other people's ratings of albums the user rated too, written reviews first,
// then newest. The backend picks them and looks up the names in one go.
export async function fetchFeaturedReviews(): Promise<FeaturedReview[]> {
  const res = await fetch(`/api/reviews/featured?limit=${MAX_REVIEWS}`);
  if (!res.ok) throw new Error("could not load reviews");
  const data: { reviews?: ReviewItem[] } = await res.json();

  return (data.reviews ?? []).map((r) => ({
    id: r.id,
    spotifyAlbumId: r.spotifyAlbumId,
    reviewer:
      r.reviewer?.displayName?.trim() ||
      (r.reviewer?.username ? `@${r.reviewer.username}` : UNKNOWN_REVIEWER),
    rating: r.rating,
    review: r.review,
    albumName: r.albumName ?? "unknown album",
    artistName: r.artistName ?? "",
    coverUrl: r.coverUrl,
    ratedAt: r.ratedAt,
  }));
}
