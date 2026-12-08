import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";
import { fetchAll } from "@/lib/api/fetchAll";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// ratings per GET, so the request URL stays short
const MAX_IDS = 100;

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Likes = { count: number; liked: boolean };

// GET /api/likes?ratingIds=<id>,<id>,…
// Likes on several ratings at once (a page shows many). Answers
// { "likes": { "<rating id>": { "count": 3, "liked": true }, … } }.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const userId = await loggedInUser(supabase);
  if (!userId) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const ids = [...new Set((request.nextUrl.searchParams.get("ratingIds") ?? "").split(",").filter(Boolean))];
  if (ids.length === 0 || ids.length > MAX_IDS || !ids.every((id) => UUID_RE.test(id))) {
    return apiError(400, "INVALID_RATING_IDS", `Give 1 to ${MAX_IDS} valid rating ids.`);
  }

  const result = await likesOn(supabase, userId, ids);
  if ("error" in result) return result.error;
  return NextResponse.json({ likes: result.likes });
}

// POST /api/likes  { "ratingId": "…" }
// Likes a rating as the logged in user (liking twice does nothing).
// Answers { "count": 3, "liked": true }.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const ratingId = typeof body?.ratingId === "string" ? body.ratingId : "";
  return change(ratingId, (supabase, userId) =>
    supabase
      .from("likes")
      // always the logged in user, never an id from the request.
      // ignoreDuplicates: a second like is simply skipped
      .upsert({ rating_id: ratingId, user_id: userId }, { ignoreDuplicates: true }),
  );
}

// DELETE /api/likes?ratingId=<rating id>
// Takes the logged in user's like back. Answers { "count": 2, "liked": false }.
export async function DELETE(request: NextRequest) {
  const ratingId = request.nextUrl.searchParams.get("ratingId") ?? "";
  return change(ratingId, (supabase, userId) =>
    supabase.from("likes").delete().eq("rating_id", ratingId).eq("user_id", userId),
  );
}

async function change(
  ratingId: string,
  write: (supabase: Supabase, userId: string) => PromiseLike<{ error: { code?: string; message: string } | null }>,
) {
  const supabase = await createClient();
  const userId = await loggedInUser(supabase);
  if (!userId) return apiError(401, "UNAUTHORIZED", "Please log in.");
  if (!UUID_RE.test(ratingId)) return apiError(400, "INVALID_RATING_ID", "A valid rating id is required.");

  const { error } = await write(supabase, userId);
  if (isMissingTable(error)) return notReady();
  // 23503: the rating doesn't exist (or was deleted)
  if (error?.code === "23503") return apiError(404, "RATING_NOT_FOUND", "That rating doesn't exist.");
  if (error) {
    console.error("saving a like failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not save your like.");
  }

  const result = await likesOn(supabase, userId, [ratingId]);
  if ("error" in result) return result.error;
  return NextResponse.json(result.likes[ratingId]);
}

// Counts the likes on each rating and checks which ones you liked.
async function likesOn(supabase: Supabase, userId: string, ids: string[]) {
  // every like on these ratings, page by page so popular ones aren't cut off
  const { data, error } = await fetchAll<{ rating_id: string; user_id: string }>((from, to) =>
    supabase
      .from("likes")
      .select("rating_id, user_id")
      .in("rating_id", ids)
      .order("rating_id")
      .order("user_id")
      .range(from, to),
  );
  if (isMissingTable(error)) return { error: notReady() };
  if (error) return { error: apiError(500, "DATABASE_ERROR", "Could not load likes.") };

  const likes: Record<string, Likes> = Object.fromEntries(ids.map((id) => [id, { count: 0, liked: false }]));
  for (const row of data ?? []) {
    likes[row.rating_id].count += 1;
    if (row.user_id === userId) likes[row.rating_id].liked = true;
  }
  return { likes };
}

async function loggedInUser(supabase: Supabase) {
  const { data, error } = await supabase.auth.getUser();
  return error ? null : (data.user?.id ?? null);
}

function notReady() {
  return apiError(503, "LIKES_NOT_READY", "Likes aren't set up in the database yet.");
}
