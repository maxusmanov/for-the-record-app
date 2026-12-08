import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";

// POST /api/notifications/seen
// Marks your notifications as seen, so the dot on the bell goes away.
// Answers { "seenAt": "…" }.
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  // only ever changes your own row (see the migration)
  const { data, error } = await supabase.rpc("mark_notifications_seen");

  // PGRST202: the function doesn't exist yet (migration not run)
  if (error?.code === "PGRST202") {
    return apiError(503, "NOTIFICATIONS_NOT_READY", "Notifications aren't set up in the database yet.");
  }
  if (error) {
    console.error("POST /api/notifications/seen failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not mark notifications as seen.");
  }

  return NextResponse.json({ seenAt: data });
}
