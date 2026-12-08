import { Suspense } from "react";
import PageLoading from "../components/PageLoading";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { followStats } from "@/lib/follows";
import ProfileView from "./ProfileView";

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageLoading active="you" />}>
      <Gate />
    </Suspense>
  );
}

// Same check as the other pages: send logged out users to the login page.
async function Gate() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const [{ data: profile }, follows] = await Promise.all([
    // "*" includes bio once that column exists, without breaking before then
    supabase.from("profiles").select("*").eq("id", data.claims.sub).single(),
    followStats(supabase, data.claims.sub, data.claims.sub),
  ]);

  return (
    <ProfileView
      name={profile?.display_name ?? data.claims.email ?? ""}
      username={profile?.username ?? null}
      avatarUrl={profile?.avatar_url ?? null}
      bio={profile?.bio ?? null}
      // null until the database has favorites (they're kept in the browser then)
      favoriteIds={Array.isArray(profile?.favorite_albums) ? profile.favorite_albums : null}
      followers={follows.followers}
      following={follows.following}
    />
  );
}
