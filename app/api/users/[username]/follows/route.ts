import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";
import { fetchAll } from "@/lib/api/fetchAll";

type Params = { params: Promise<{ username: string }> };

// profiles per request, so the URL with all their ids stays short
const IDS_PER_REQUEST = 100;

// GET /api/users/<username>/follows?list=followers   who follows them
// GET /api/users/<username>/follows?list=following   who they follow
// Newest first. Example item:
// { "username": "noa", "displayName": "Noa", "avatarUrl": null, "isMe": false }
export async function GET(request: NextRequest, { params }: Params) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");

  const list = request.nextUrl.searchParams.get("list");
  if (list !== "followers" && list !== "following") {
    return apiError(400, "INVALID_LIST", 'list must be "followers" or "following".');
  }

  const { username } = await params;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username.toLowerCase())
    .maybeSingle();
  if (!profile) return apiError(404, "USER_NOT_FOUND", "No one has that username.");

  // followers: rows where they're followed, and we want the follower.
  // following: rows where they follow, and we want who they follow.
  const followers = list === "followers";
  const { data: rows, error } = await fetchAll<{ follower_id: string; following_id: string }>((from, to) =>
    supabase
      .from("follows")
      .select("follower_id, following_id, created_at")
      .eq(followers ? "following_id" : "follower_id", profile.id)
      .order("created_at", { ascending: false })
      .order(followers ? "follower_id" : "following_id")
      .range(from, to),
  );

  if (isMissingTable(error)) {
    return apiError(503, "FOLLOWS_NOT_READY", "Following isn't set up in the database yet.");
  }
  if (error) {
    console.error("GET follows list failed", { code: error.code, message: error.message });
    return apiError(500, "DATABASE_ERROR", "Could not load the list.");
  }

  const ids = (rows ?? []).map((r) => (followers ? r.follower_id : r.following_id));

  // names and pictures, a group of ids at a time
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) groups.push(ids.slice(i, i + IDS_PER_REQUEST));
  const answers = await Promise.all(
    groups.map((group) => supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", group)),
  );
  if (answers.some((a) => a.error)) {
    return apiError(500, "DATABASE_ERROR", "Could not load the list.");
  }
  const byId = new Map(answers.flatMap((a) => a.data ?? []).map((p) => [p.id, p]));

  // in the order of the follows (newest first); user ids aren't sent
  const people = ids
    .map((id) => byId.get(id))
    .filter((p) => p !== undefined)
    .map((p) => ({
      username: p.username,
      displayName: p.display_name,
      avatarUrl: p.avatar_url,
      isMe: p.id === user.id,
    }));

  return NextResponse.json({ people });
}
