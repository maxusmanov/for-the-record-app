import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { trendingAlbums } from "@/lib/trending";
import HomeView from "./HomeView";

export default function Home() {
  return (
    <Suspense fallback={null}>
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

  // the profile and the chart don't depend on each other, so fetch both at once
  const [{ data: profile }, albums] = await Promise.all([
    supabase
      .from("profiles")
      .select("username, display_name")
      .eq("id", data.claims.sub)
      .single(),
    trendingAlbums().catch(() => []),
  ]);

  return (
    <HomeView
      userId={data.claims.sub}
      name={profile?.display_name ?? data.claims.email ?? ""}
      username={profile?.username ?? null}
      trending={albums}
    />
  );
}
