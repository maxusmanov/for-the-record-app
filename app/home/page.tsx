import { Suspense } from "react";
import PageLoading from "../components/PageLoading";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { trendingAlbums } from "@/lib/trending";
import HomeView from "./HomeView";

export default function Home() {
  return (
    <Suspense fallback={<PageLoading active="home" />}>
      <Gate />
    </Suspense>
  );
}

// Reads the logged-in user from cookies, so it renders per request.
// Same check as the other pages: send logged out users to the login page.
async function Gate() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // Start the chart but don't wait for it (it can take a few seconds):
  // the page shows right away and the card that uses it fills in later.
  const trending = trendingAlbums().catch(() => []);
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, display_name")
    .eq("id", data.claims.sub)
    .single();

  return (
    <HomeView
      name={profile?.display_name ?? data.claims.email ?? ""}
      username={profile?.username ?? null}
      trending={trending}
    />
  );
}
