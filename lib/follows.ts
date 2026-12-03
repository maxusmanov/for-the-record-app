import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingTable } from "./api/missing";

export type FollowStats = {
  followers: number;
  following: number;
  // does the logged in viewer follow this person?
  isFollowing: boolean;
  // does this person follow the viewer? Both true = friends.
  followsYou: boolean;
  // false until the follows table exists
  available: boolean;
};

// Follower numbers for a profile, plus whether the viewer follows them.
// Runs on the server with the request's Supabase client.
export async function followStats(
  supabase: SupabaseClient,
  profileId: string,
  viewerId: string,
): Promise<FollowStats> {
  const count = { count: "exact" as const, head: true };
  const [followers, following, mine, theirs] = await Promise.all([
    supabase.from("follows").select("*", count).eq("following_id", profileId),
    supabase.from("follows").select("*", count).eq("follower_id", profileId),
    supabase
      .from("follows")
      .select("*", count)
      .eq("follower_id", viewerId)
      .eq("following_id", profileId),
    supabase
      .from("follows")
      .select("*", count)
      .eq("follower_id", profileId)
      .eq("following_id", viewerId),
  ]);

  if (isMissingTable(followers.error)) {
    return { followers: 0, following: 0, isFollowing: false, followsYou: false, available: false };
  }
  return {
    followers: followers.count ?? 0,
    following: following.count ?? 0,
    isFollowing: (mine.count ?? 0) > 0,
    followsYou: (theirs.count ?? 0) > 0,
    available: true,
  };
}
