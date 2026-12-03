import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { fetchAll } from "@/lib/api/fetchAll";

// GET /api/ratings: the logged in user's own ratings, newest first.
// (Per album ratings from everyone live in ./[spotifyAlbumId]/route.ts.)
export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  // every rating, page by page (one request stops at 1000 rows)
  const { data, error } = await fetchAll((from, to) =>
    supabase
      .from("ratings")
      // every column, so genres are included once that column exists
      .select("*")
      .eq("user_id", user.id)
      .order("rated_at", { ascending: false })
      // ties broken by id, so pages don't overlap or skip rows
      .order("id", { ascending: true })
      .range(from, to),
  );

  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not load ratings.");
  }

  return NextResponse.json({
    total: data?.length ?? 0,
    ratings: data ?? [],
  });
}
