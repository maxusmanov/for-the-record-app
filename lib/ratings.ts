import type { Album, Rating, RatingInput } from "./types";

// The one place that decides how many stars there are.
// The team spec says 1 to 5 stars, so change this if that changes.
export const MAX_STARS = 5;

// Ratings are saved through the real API (Supabase).
// To test without the backend, put NEXT_PUBLIC_MOCK_RATINGS=true in
// .env.local and ratings are saved in this browser only.
export const USE_MOCK = process.env.NEXT_PUBLIC_MOCK_RATINGS === "true";
const MOCK_KEY = "ftr-mock-ratings";

function readMock(): Rating[] {
  try {
    return JSON.parse(localStorage.getItem(MOCK_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeMock(ratings: Rating[]) {
  try {
    localStorage.setItem(MOCK_KEY, JSON.stringify(ratings));
  } catch {
    // storage can be blocked, the rating just won't be remembered
  }
}

// Turns a Spotify search result into the data we send when rating it.
export function toRatingInput(album: Album, stars: number, review?: string | null): RatingInput {
  return {
    spotifyAlbumId: album.id,
    rating: stars,
    albumName: album.title,
    artistName: album.artist,
    coverUrl: album.coverUrl ?? null,
    releaseYear: album.year ? String(album.year) : null,
    review: review ?? null,
    ...(album.genres?.length ? { genres: album.genres } : {}),
  };
}

// A rating the way the backend stores it (snake_case, like the database).
export type RatingRow = {
  id: string;
  spotify_album_id: string;
  rating: number;
  review: string | null;
  album_name: string | null;
  artist_name: string | null;
  album_cover_url: string | null;
  // only there once the database has a genres column
  genres?: string[] | null;
  // only there once the database has a rank_position column
  rank_position?: number | null;
  rated_at: string;
};

// Only Spotify and Apple covers can be shown (see images in next.config.ts).
// Anything else, like test data, would crash the page, so it's dropped.
function allowedCover(url: string | null): string | null {
  if (!url) return null;
  try {
    const { protocol, hostname } = new URL(url);
    const ok = hostname === "i.scdn.co" || hostname.endsWith(".mzstatic.com");
    return protocol === "https:" && ok ? url : null;
  } catch {
    return null;
  }
}

// Turns a backend row into the shape the screens use.
// The backend doesn't keep the release year, so it can be passed in.
export function fromRow(row: RatingRow, releaseYear: string | null = null): Rating {
  return {
    id: row.id,
    spotifyAlbumId: row.spotify_album_id,
    rating: row.rating,
    review: row.review,
    albumName: row.album_name ?? "",
    artistName: row.artist_name ?? "",
    coverUrl: allowedCover(row.album_cover_url),
    releaseYear,
    ...(row.genres?.length ? { genres: row.genres } : {}),
    rankPosition: row.rank_position ?? null,
    ratedAt: row.rated_at,
  };
}

// GET /api/ratings: the logged in user's ratings.
export async function fetchRatings(): Promise<Rating[]> {
  if (USE_MOCK) return readMock();

  const res = await fetch("/api/ratings");
  if (!res.ok) throw new Error("could not load ratings");
  const data: { ratings?: RatingRow[] } = await res.json();
  return (data.ratings ?? []).map((row) => fromRow(row));
}

// POST /api/ratings/<album id> saves a new rating or changes an old one.
export async function saveRating(input: RatingInput): Promise<Rating> {
  if (USE_MOCK) {
    const others = readMock().filter((r) => r.spotifyAlbumId !== input.spotifyAlbumId);
    const saved: Rating = { id: input.spotifyAlbumId, ratedAt: new Date().toISOString(), ...input };
    writeMock([saved, ...others]);
    return saved;
  }

  const res = await fetch(`/api/ratings/${encodeURIComponent(input.spotifyAlbumId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rating: input.rating,
      review: input.review ?? null,
      album_name: input.albumName,
      artist_name: input.artistName,
      album_cover_url: input.coverUrl,
      // left out when there are none, so saved genres aren't erased
      ...(input.genres?.length ? { genres: input.genres } : {}),
      // the ranking: left out keeps the saved position, null clears it
      ...(input.rankPosition !== undefined ? { rank_position: input.rankPosition } : {}),
    }),
  });
  if (!res.ok) throw new Error("could not save rating");

  const data: { rating: RatingRow } = await res.json();
  const saved = fromRow(data.rating, input.releaseYear);
  // Until the database has these columns it doesn't send them back,
  // so keep the ones we sent for this session.
  return {
    ...saved,
    genres: saved.genres ?? input.genres,
    rankPosition: input.rankPosition === null ? null : (saved.rankPosition ?? input.rankPosition ?? null),
  };
}

// DELETE /api/ratings/<album id> deletes your rating (and review) of it.
export async function deleteRating(spotifyAlbumId: string): Promise<void> {
  if (USE_MOCK) {
    writeMock(readMock().filter((r) => r.spotifyAlbumId !== spotifyAlbumId));
    return;
  }
  const res = await fetch(`/api/ratings/${encodeURIComponent(spotifyAlbumId)}`, { method: "DELETE" });
  if (!res.ok) throw new Error("could not delete rating");
}

// The link to the rate page for an album.
// Spotify albums carry their details in the link, so the page can open them
// straight away. Other albums (from Apple's chart) open a Spotify search
// for that name, and the user picks the right result.
export function rateHref(album: Album): string {
  const params = new URLSearchParams();
  if (album.source === "spotify") {
    params.set("id", album.id);
    params.set("title", album.title);
    params.set("artist", album.artist);
    if (album.year) params.set("year", String(album.year));
    if (album.coverUrl) params.set("cover", album.coverUrl);
  } else {
    params.set("q", `${album.title} ${album.artist}`);
  }
  // genres ride along so they can be saved with the rating
  if (album.genres?.length) params.set("genres", album.genres.join(","));
  return `/rate?${params.toString()}`;
}

// Reads an album back out of the rate page link. Returns null unless the
// link holds a real looking Spotify album.
export function albumFromParams(params: Record<string, string | string[] | undefined>): Album | null {
  const get = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : undefined);
  const id = get("id");
  const title = get("title");
  const artist = get("artist");
  // Spotify album ids are 22 letters and numbers
  if (!id || !title || !artist || !/^[A-Za-z0-9]{22}$/.test(id)) return null;

  const year = Number(get("year"));
  const cover = get("cover");
  const genres = genresFromParams(params);
  return {
    id,
    title,
    artist,
    year: year || undefined,
    genres: genres.length ? genres : undefined,
    // only Spotify's image server is allowed, see next.config.ts
    coverUrl: cover?.startsWith("https://i.scdn.co/image/") ? cover : undefined,
    source: "spotify",
  };
}

// Reads the genres back out of the rate page link. Empty when there are none.
export function genresFromParams(params: Record<string, string | string[] | undefined>): string[] {
  const raw = typeof params.genres === "string" ? params.genres : "";
  return raw
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean)
    .slice(0, 10);
}
