import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";

const MAX_RESULTS = 20;

// GET /api/users/search?q=frank  (a leading @ is fine: q=@frank)
// People whose username contains the text: exact match first, then
// usernames that start with it, then the rest. Example answer:
// { "users": [{ "username": "frank", "displayName": "Frank", "avatarUrl": null }] }
// User ids are never sent, only what's shown on screen.
export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().replace(/^@+/, "").toLowerCase();

  // Usernames are 3–20 lowercase letters, numbers or underscores, so
  // anything else can't match (and nothing odd reaches the query).
  if (!/^[a-z0-9_]{1,20}$/.test(q)) {
    return NextResponse.json({ users: [] });
  }

  // "_" means "any one letter" in a LIKE search, so escape it
  const pattern = `%${q.replace(/_/g, "\\_")}%`;

  const { data, error } = await supabase
    .from("profiles")
    .select("username, display_name, avatar_url")
    .ilike("username", pattern)
    .limit(50);

  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not search users.");
  }

  const closeness = (username: string) => (username === q ? 0 : username.startsWith(q) ? 1 : 2);

  const users = (data ?? [])
    .sort((a, b) => closeness(a.username) - closeness(b.username) || a.username.localeCompare(b.username))
    .slice(0, MAX_RESULTS)
    .map((p) => ({
      username: p.username,
      displayName: p.display_name,
      avatarUrl: p.avatar_url,
    }));

  return NextResponse.json({ users });
}
