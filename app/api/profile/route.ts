import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { MAX_BIO } from "@/lib/bio";

export async function GET() {
  const supabase = await createClient();

  // Ask Supabase who is logged in
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  // Look up this user's profile row
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not load profile.");
  }

  if (!profile) {
    return apiError(404, "PROFILE_NOT_FOUND", "No profile exists for this user.");
  }

  return NextResponse.json(profile);
}

// PATCH /api/profile  { "bio": "…" }
// Changes the logged in user's bio. An empty bio removes it.
// Answers with { "bio": "…" } or { "bio": null }.
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const body = await request.json().catch(() => null);
  if (typeof body?.bio !== "string") {
    return apiError(400, "INVALID_BIO", "Send the bio as text.");
  }
  const bio = body.bio.trim();
  if (bio.length > MAX_BIO) {
    return apiError(400, "INVALID_BIO", `Bios can be at most ${MAX_BIO} characters.`);
  }

  // set_bio only changes the bio of whoever is logged in (see the migration)
  const { data, error } = await supabase.rpc("set_bio", { new_bio: bio });

  // the migration hasn't been run yet
  if (error?.code === "PGRST202" || error?.code === "42703") {
    return apiError(503, "BIO_NOT_READY", "Bios aren't set up in the database yet.");
  }
  if (error) {
    console.error("PATCH /api/profile failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not save your bio.");
  }

  return NextResponse.json({ bio: (data as string | null) ?? null });
}
