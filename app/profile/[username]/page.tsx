import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fromRow, type RatingRow } from "@/lib/ratings";
import { followProfiles, followStats } from "@/lib/follows";
import { fetchAll } from "@/lib/api/fetchAll";
import PageLoading from "../../components/PageLoading";
import UserProfileView from "./UserProfileView";

// Someone else's profile, opened from a people search (/profile/frank).
export default function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  return (
    <Suspense fallback={<PageLoading active="search" />}>
      <Gate params={params} />
    </Suspense>
  );
}

async function Gate({ params }: { params: Promise<{ username: string }> }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { username: raw } = await params;
  const username = decodeURIComponent(raw).toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(username)) notFound();

  const { data: profile } = await supabase
    .from("profiles")
    // "*" includes bio once that column exists, without breaking before then
    .select("*")
    .eq("username", username)
    .maybeSingle();

  if (!profile) notFound();
  // your own username goes to your own profile, where you can edit things
  if (profile.id === data.claims.sub) redirect("/profile");

  const [{ data: rows }, follows, followers, following] = await Promise.all([
    // all their ratings, page by page (one request stops at 1000 rows)
    fetchAll<RatingRow>((from, to) =>
      supabase
        .from("ratings")
        .select("*")
        .eq("user_id", profile.id)
        .order("rated_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    followStats(supabase, profile.id, data.claims.sub),
    followProfiles(supabase, profile.id, "followers"),
    followProfiles(supabase, profile.id, "following"),
  ]);

  return (
    <UserProfileView
      key={profile.username}
      name={profile.display_name || profile.username}
      username={profile.username}
      avatarUrl={profile.avatar_url}
      bio={profile.bio ?? null}
      // the user id stays on the server, only the ratings are sent
      ratings={((rows ?? []) as RatingRow[]).map((row) => fromRow(row))}
      follows={follows}
      followers={followers}
      following={following}
    />
  );
}
