import { Suspense } from "react";
import PageLoading from "../components/PageLoading";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { trendingAlbums } from "@/lib/trending";
import { trendingArtists } from "@/lib/trendingArtists";
import Discover from "./Discover";

// The main screen after logging in.
export default function DiscoverPage() {
  return (
    <Suspense fallback={<PageLoading active="search" />}>
      <Gate />
    </Suspense>
  );
}

// Same check as the home and search pages: send logged out users to the login page.
async function Gate() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // The charts are the same for everyone, so fetch them here on the server.
  // Don't wait for them: the page shows right away and each row fills in
  // when its chart arrives. If one fails, that row is just left out.
  const albums = trendingAlbums().catch(() => []);
  const artists = trendingArtists().catch(() => []);
  return <Discover albums={albums} artists={artists} />;
}
