import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";

// Ratings go from 1 to 5 stars (see POST /api/ratings/[spotifyAlbumId]).
const MAX_STARS = 5;

// GET /api/home/stats: numbers about the logged in user's ratings, for the
// homepage summary. Example answer:
// {
//   "totalRatings": 12,
//   "averageRating": 3.8,           // null when there are no ratings
//   "reviewCount": 4,               // ratings with a written review
//   "distribution": { "1": 0, "2": 1, "3": 3, "4": 5, "5": 3 },
//   "lastRatedAt": "2026-11-30T18:02:11Z"   // null when there are no ratings
// }
export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  const { data, error } = await supabase
    .from("ratings")
    .select("rating, review, rated_at")
    .eq("user_id", user.id);

  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not load ratings.");
  }

  const rows = data ?? [];

  // how many albums got each number of stars, every star count included
  const distribution: Record<string, number> = {};
  for (let stars = 1; stars <= MAX_STARS; stars++) distribution[stars] = 0;
  for (const row of rows) {
    if (row.rating in distribution) distribution[row.rating] += 1;
  }

  const total = rows.length;
  const sum = rows.reduce((acc, row) => acc + row.rating, 0);
  const lastRatedAt = rows.reduce<string | null>(
    (latest, row) => (latest === null || row.rated_at > latest ? row.rated_at : latest),
    null,
  );

  return NextResponse.json({
    totalRatings: total,
    // one decimal, like 3.8
    averageRating: total ? Math.round((sum / total) * 10) / 10 : null,
    reviewCount: rows.filter((row) => row.review && row.review.trim() !== "").length,
    distribution,
    lastRatedAt,
  });
}
