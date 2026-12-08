import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LENGTH = 500;

// The comments table (made by Varsha) calls the rating "review_id", the
// writer "commenter_id" and the text "content".
type CommentRow = { id: string; commenter_id: string; content: string; created_at: string };
const COLUMNS = "id, commenter_id, content, created_at";

// GET /api/comments?ratingId=<rating id>
// The comments on one rating or review, oldest first. Example item:
// { "id": "…", "body": "the bass on 365!", "createdAt": "…", "mine": true,
//   "canDelete": true,  (your own comment, or any comment on your rating)
//   "author": { "username": "noa", "displayName": "Noa", "avatarUrl": null } }
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const ratingId = request.nextUrl.searchParams.get("ratingId") ?? "";
  if (!UUID_RE.test(ratingId)) {
    return apiError(400, "INVALID_RATING_ID", "A valid rating id is required.");
  }

  const [{ data, error }, { data: rating }] = await Promise.all([
    supabase
      .from("comments")
      .select(COLUMNS)
      .eq("review_id", ratingId)
      .order("created_at", { ascending: true })
      .limit(200),
    // whose rating it is: its owner may delete any comment on it
    supabase.from("ratings").select("user_id").eq("id", ratingId).maybeSingle(),
  ]);

  if (isMissingTable(error)) {
    return apiError(503, "COMMENTS_NOT_READY", "Comments aren't set up in the database yet.");
  }
  if (error) {
    console.error("GET /api/comments failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not load comments.");
  }

  const rows = (data ?? []) as CommentRow[];
  const ownsRating = rating?.user_id === user.id;
  return NextResponse.json({ comments: await withAuthors(supabase, rows, user.id, ownsRating) });
}

// POST /api/comments  { "ratingId": "…", "body": "…" }
// Posts a comment as the logged in user. Answers with the new comment.
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const body = await request.json().catch(() => null);
  const ratingId = typeof body?.ratingId === "string" ? body.ratingId : "";
  const text = typeof body?.body === "string" ? body.body.trim() : "";

  if (!UUID_RE.test(ratingId)) {
    return apiError(400, "INVALID_RATING_ID", "A valid rating id is required.");
  }
  if (!text || text.length > MAX_LENGTH) {
    return apiError(400, "INVALID_COMMENT", `Comments must be 1 to ${MAX_LENGTH} characters.`);
  }

  const { data, error } = await supabase
    .from("comments")
    // always the logged in user, never an id from the request
    .insert({ review_id: ratingId, commenter_id: user.id, content: text })
    .select(COLUMNS)
    .single();

  if (isMissingTable(error)) {
    return apiError(503, "COMMENTS_NOT_READY", "Comments aren't set up in the database yet.");
  }
  // 23503: the rating doesn't exist (or was deleted)
  if (error?.code === "23503") return apiError(404, "RATING_NOT_FOUND", "That rating doesn't exist.");
  if (error || !data) {
    console.error("POST /api/comments failed", { code: error?.code, message: error?.message });
    return apiError(500, "DATABASE_ERROR", "Could not post comment.");
  }

  // you wrote it, so you can delete it either way
  const [comment] = await withAuthors(supabase, [data as CommentRow], user.id, false);
  return NextResponse.json({ comment }, { status: 201 });
}

// Adds each author's name (one query for all of them) and whether the
// comment is the viewer's own. User ids are not sent.
async function withAuthors(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: CommentRow[],
  viewerId: string,
  ownsRating: boolean,
) {
  const ids = [...new Set(rows.map((r) => r.commenter_id))];
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", ids)
    : { data: [] };
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

  return rows.map((r) => {
    const p = byId.get(r.commenter_id);
    return {
      id: r.id,
      body: r.content,
      createdAt: r.created_at,
      mine: r.commenter_id === viewerId,
      canDelete: ownsRating || r.commenter_id === viewerId,
      author: p ? { username: p.username, displayName: p.display_name, avatarUrl: p.avatar_url } : null,
    };
  });
}
