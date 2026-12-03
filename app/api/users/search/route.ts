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
  const escaped = q.replace(/_/g, "\\_");
  const columns = "username, display_name, avatar_url";
  const profiles = () => supabase.from("profiles").select(columns);

  // Three searches, best first, each limited on its own. The exact username
  // is its own query, so a long list of similar names can never push it out.
  const [exact, startsWith, contains] = await Promise.all([
    profiles().eq("username", q).limit(1),
    profiles().ilike("username", `${escaped}%`).order("username").limit(MAX_RESULTS),
    profiles().ilike("username", `%${escaped}%`).order("username").limit(MAX_RESULTS),
  ]);

  const error = exact.error ?? startsWith.error ?? contains.error;
  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not search users.");
  }

  // exact match, then names starting with the text, then the rest, no repeats
  const seen = new Set<string>();
  const users = [...(exact.data ?? []), ...(startsWith.data ?? []), ...(contains.data ?? [])]
    .filter((p) => !seen.has(p.username) && seen.add(p.username))
    .slice(0, MAX_RESULTS)
    .map((p) => ({
      username: p.username,
      displayName: p.display_name,
      avatarUrl: p.avatar_url,
    }));

  return NextResponse.json({ users });
}
