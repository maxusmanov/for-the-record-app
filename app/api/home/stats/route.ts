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

  // The database does the counting (head: true sends only the count, no
  // rows), so the numbers are right however many ratings there are.
  // Downloading the rows instead would stop at Supabase's 1000-row limit.
  const count = { count: "exact" as const, head: true };
  const mine = () => supabase.from("ratings").select("*", count).eq("user_id", user.id);
  const stars = Array.from({ length: MAX_STARS }, (_, i) => i + 1);

  const [perStar, reviews, latest] = await Promise.all([
    Promise.all(stars.map((n) => mine().eq("rating", n))),
    // a review with at least one character that isn't a space
    mine().filter("review", "match", "[^[:space:]]"),
    supabase
      .from("ratings")
      .select("rated_at")
      .eq("user_id", user.id)
      .order("rated_at", { ascending: false })
      .limit(1),
  ]);

  const failed = [...perStar, reviews, latest].find((r) => r.error);
  if (failed) {
    return apiError(500, "DATABASE_ERROR", "Could not load ratings.");
  }

  // how many albums got each number of stars, every star count included
  const distribution: Record<string, number> = {};
  stars.forEach((n, i) => (distribution[n] = perStar[i].count ?? 0));

  const total = stars.reduce((sum, n) => sum + distribution[n], 0);
  const sum = stars.reduce((acc, n) => acc + n * distribution[n], 0);
  const lastRatedAt = latest.data?.[0]?.rated_at ?? null;

  return NextResponse.json({
    totalRatings: total,
    // one decimal, like 3.8
    averageRating: total ? Math.round((sum / total) * 10) / 10 : null,
    reviewCount: reviews.count ?? 0,
    distribution,
    lastRatedAt,
  });
}
