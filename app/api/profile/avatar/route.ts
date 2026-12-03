import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { AVATAR_BUCKET } from "@/lib/avatar";

// The picture itself is uploaded straight from the browser to Supabase
// Storage (avatars/<user id>/<file>). These routes then make it (or no
// picture) the one on the profile.

// PUT /api/profile/avatar  { "path": "<user id>/<file>" }
// Answers with { "avatarUrl": "https://…" }.
export async function PUT(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const body = await request.json().catch(() => null);
  const path = typeof body?.path === "string" ? body.path : "";
  const fileName = path.startsWith(`${user.id}/`) ? path.slice(user.id.length + 1) : "";
  if (!/^[A-Za-z0-9._-]+$/.test(fileName)) {
    return apiError(400, "INVALID_AVATAR", "That isn't one of your pictures.");
  }

  const url = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  const result = await setAvatar(supabase, url);
  if (result) return result;

  await removeOldPictures(supabase, user.id, fileName);
  return NextResponse.json({ avatarUrl: url });
}

// DELETE /api/profile/avatar
// Removes the picture, so the profile shows the first letter again.
export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const result = await setAvatar(supabase, null);
  if (result) return result;

  await removeOldPictures(supabase, user.id, null);
  return NextResponse.json({ avatarUrl: null });
}

// set_avatar only changes the logged in user's own row, and only to a
// picture in their own folder (see the migration). Returns an error answer,
// or nothing when it worked.
async function setAvatar(supabase: SupabaseClient, url: string | null) {
  const { error } = await supabase.rpc("set_avatar", { new_url: url });
  if (!error) return null;
  // the migration hasn't been run yet
  if (error.code === "PGRST202") {
    return apiError(503, "AVATAR_NOT_READY", "Profile pictures aren't set up in the database yet.");
  }
  if (error.code === "22023") {
    return apiError(400, "INVALID_AVATAR", "That isn't one of your pictures.");
  }
  console.error("set_avatar failed", { code: error.code, message: error.message });
  return apiError(500, "DATABASE_ERROR", "Could not save your picture.");
}

// Each new picture gets a new file name (so phones don't keep showing the
// old one from their cache). Delete the old files, keeping `keep`.
// If this fails, the old files just stay around, so it's not an error.
async function removeOldPictures(supabase: SupabaseClient, userId: string, keep: string | null) {
  const bucket = supabase.storage.from(AVATAR_BUCKET);
  const { data } = await bucket.list(userId);
  const old = (data ?? []).filter((f) => f.name !== keep).map((f) => `${userId}/${f.name}`);
  if (old.length > 0) await bucket.remove(old);
}
