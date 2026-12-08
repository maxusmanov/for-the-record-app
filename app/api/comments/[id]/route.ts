import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";

// DELETE /api/comments/<comment id>
// Deletes the comment, if the logged in user wrote it or it's on their
// rating. The database rules decide that (see the migrations).
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const { id } = await params;

  const { data, error } = await supabase
    .from("comments")
    .delete()
    // a comment you may not delete matches nothing, so it isn't deleted
    .eq("id", id)
    .select("id");

  if (isMissingTable(error)) {
    return apiError(503, "COMMENTS_NOT_READY", "Comments aren't set up in the database yet.");
  }
  // 22P02: not a valid id
  if (error?.code === "22P02") return apiError(404, "COMMENT_NOT_FOUND", "No such comment of yours.");
  if (error) {
    console.error("DELETE /api/comments failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not delete comment.");
  }
  if (!data || data.length === 0) {
    return apiError(404, "COMMENT_NOT_FOUND", "No such comment of yours.");
  }

  return NextResponse.json({ deleted: id });
}
