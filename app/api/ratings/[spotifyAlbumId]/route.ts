import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { lookUpGenres } from "@/lib/albumGenres";
import { isMissingTable } from "@/lib/api/missing";

const SPOTIFY_ALBUM_ID_RE = /^[A-Za-z0-9]{22}$/;

function isValidRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ spotifyAlbumId: string }> },
) {
  const { spotifyAlbumId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  if (!spotifyAlbumId || !SPOTIFY_ALBUM_ID_RE.test(spotifyAlbumId)) {
    return apiError(
      400,
      "INVALID_ALBUM_ID",
      "A valid Spotify album ID is required.",
    );
  }

  const { data, error } = await supabase
    .from("ratings")
    .select(
      "id, user_id, spotify_album_id, rating, review, album_name, artist_name, album_cover_url, rated_at, updated_at",
    )
    .eq("spotify_album_id", spotifyAlbumId)
    .order("rated_at", { ascending: false });

  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not load ratings.");
  }

  return NextResponse.json({
    spotifyAlbumId,
    total: data?.length ?? 0,
    ratings: data ?? [],
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ spotifyAlbumId: string }> },
) {
  const { spotifyAlbumId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  if (!spotifyAlbumId || !SPOTIFY_ALBUM_ID_RE.test(spotifyAlbumId)) {
    return apiError(
      400,
      "INVALID_ALBUM_ID",
      "A valid Spotify album ID is required.",
    );
  }

  let body: any;

  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const rating = body?.rating;
  const review = typeof body?.review === "string" ? body.review.trim() : null;
  const albumName =
    typeof body?.album_name === "string" ? body.album_name.trim() : null;
  const artistName =
    typeof body?.artist_name === "string" ? body.artist_name.trim() : null;
  const albumCoverUrl =
    typeof body?.album_cover_url === "string"
      ? body.album_cover_url.trim()
      : null;

  if (!isValidRating(rating)) {
    return apiError(
      400,
      "INVALID_RATING",
      "Rating must be an integer between 1 and 5.",
    );
  }

  if (review !== null && review.length > 2000) {
    return apiError(
      400,
      "INVALID_REVIEW",
      "Review must be 2000 characters or fewer.",
    );
  }

  // Optional genres, like ["Pop", "Hip-Hop/Rap"]. Only saved when sent, so
  // changing the stars later without genres doesn't erase them.
  let genres = cleanGenres(body?.genres);

  // None sent (albums found through Spotify search have none): look the
  // album up on Apple instead, unless this rating already has genres.
  // An empty list is saved when Apple has nothing, so it isn't asked again.
  if (!genres && albumName && artistName) {
    const { data: existing } = await supabase
      .from("ratings")
      .select("*")
      .eq("user_id", user.id)
      .eq("spotify_album_id", spotifyAlbumId)
      .maybeSingle();
    if (!existing?.genres?.length) {
      genres = await lookUpGenres(albumName, artistName);
    }
  }

  // Optional place in the user's ranking (higher = liked more), from the
  // "which did you like more?" questions.
  //   left out -> the saved position stays as it is
  //   null     -> clear it (e.g. the stars changed and ranking was skipped,
  //               so the old position from the other star group is wrong)
  //   a number -> the new position
  const rankSent =
    body !== null &&
    typeof body === "object" &&
    "rank_position" in body &&
    (body.rank_position === null ||
      (typeof body.rank_position === "number" && Number.isFinite(body.rank_position)));
  const rankPosition: number | null = rankSent ? body.rank_position : null;

  const base = {
    user_id: user.id,
    spotify_album_id: spotifyAlbumId,
    rating,
    review,
    album_name: albumName,
    artist_name: artistName,
    album_cover_url: albumCoverUrl,
  };
  const payload = {
    ...base,
    ...(genres ? { genres } : {}),
    ...(rankSent ? { rank_position: rankPosition } : {}),
  };

  const save = (row: Record<string, unknown>) =>
    supabase
      .from("ratings")
      .upsert(row, {
        onConflict: "user_id,spotify_album_id",
        ignoreDuplicates: false,
      })
      .select()
      .single();

  let { data, error } = await save(payload);

  // Until the genres and rank_position columns are added to the ratings table
  // (see supabase/migrations), the database rejects them, so save the rating
  // without them instead of failing.
  // Same if the database has these columns but a different shape, like a
  // whole-number rank_position: the stars and review matter more.
  const sentExtras = genres !== null || rankSent;
  if (error && sentExtras && (isMissingColumn(error) || isRejectedValue(error))) {
    console.warn("POST /api/ratings: saved without genres/rank_position", error.message);
    ({ data, error } = await save(base));
  }

  if (error) {
    // the real reason, in the server log only (the browser gets a plain message)
    console.error("POST /api/ratings: could not save", { code: error.code, message: error.message, details: error.details });
    return apiError(500, "DATABASE_ERROR", "Could not save rating.");
  }

  return NextResponse.json(
    {
      message: "Rating saved.",
      rating: data,
    },
    { status: 200 },
  );
}

// Keeps only real genre names: trimmed, no repeats, at most 10.
// Returns null when nothing usable was sent.
function cleanGenres(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const names = value
    .filter((g): g is string => typeof g === "string")
    .map((g) => g.trim())
    .filter((g) => g.length > 0 && g.length <= 50);
  const unique = [...new Set(names)].slice(0, 10);
  return unique.length ? unique : null;
}

// The database refused a value: a rule on the column (23514) or the wrong
// type, like a decimal for a whole-number column (22P02).
function isRejectedValue(error: { code?: string }) {
  return error.code === "23514" || error.code === "22P02";
}

// The database's answer when a column doesn't exist (yet).
function isMissingColumn(error: { code?: string }) {
  return error.code === "PGRST204" || error.code === "42703";
}

// DELETE /api/ratings/<album id>
// Deletes the logged in user's rating (and review) of this album, with its
// comments and likes. Answers { "deleted": "<album id>" }.
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ spotifyAlbumId: string }> },
) {
  const { spotifyAlbumId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  if (!SPOTIFY_ALBUM_ID_RE.test(spotifyAlbumId)) {
    return apiError(400, "INVALID_ALBUM_ID", "A valid Spotify album ID is required.");
  }

  const { data: mine } = await supabase
    .from("ratings")
    .select("id")
    .eq("user_id", user.id)
    .eq("spotify_album_id", spotifyAlbumId)
    .maybeSingle();
  if (!mine) return apiError(404, "RATING_NOT_FOUND", "You haven't rated this album.");

  // Comments first: depending on how the comments table was made, the
  // database may refuse to delete a rating that still has comments.
  // (Likes go with the rating on their own.) A missing table is fine.
  const { error: commentsError } = await supabase.from("comments").delete().eq("review_id", mine.id);
  if (commentsError && !isMissingTable(commentsError)) {
    console.error("DELETE /api/ratings: comments", { code: commentsError.code, message: commentsError.message });
    return apiError(500, "DATABASE_ERROR", "Could not delete the rating's comments.");
  }

  const { data, error } = await supabase
    .from("ratings")
    .delete()
    .eq("id", mine.id)
    // only ever your own
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    console.error("DELETE /api/ratings failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not delete the rating.");
  }
  // nothing deleted although the rating exists: the database has no rule
  // allowing it yet (run the 20261208000000 migration)
  if (!data || data.length === 0) {
    return apiError(403, "DELETE_NOT_ALLOWED", "Deleting ratings isn't switched on in the database yet.");
  }

  return NextResponse.json({ deleted: spotifyAlbumId });
}
