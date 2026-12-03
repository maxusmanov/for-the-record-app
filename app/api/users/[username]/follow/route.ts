import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";
import { followStats } from "@/lib/follows";

type Params = { params: Promise<{ username: string }> };

// POST /api/users/<username>/follow    follow them
// DELETE /api/users/<username>/follow  unfollow them
// Both answer with the new numbers: { followers, following, isFollowing, followsYou }.
// isFollowing and followsYou both true means you're friends.
export async function POST(_request: NextRequest, { params }: Params) {
  return change(params, "follow");
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  return change(params, "unfollow");
}

async function change(params: Params["params"], action: "follow" | "unfollow") {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return apiError(401, "UNAUTHORIZED", "Please log in.");
  }

  const { username } = await params;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username.toLowerCase())
    .maybeSingle();

  if (!profile) {
    return apiError(404, "USER_NOT_FOUND", "No one has that username.");
  }
  if (profile.id === user.id) {
    return apiError(400, "CANNOT_FOLLOW_SELF", "You can't follow yourself.");
  }

  // The follower is always the logged in user, so nobody can make someone
  // else follow or unfollow (the database rules check this too).
  const { error } =
    action === "follow"
      ? await supabase
          .from("follows")
          .upsert(
            { follower_id: user.id, following_id: profile.id },
            { onConflict: "follower_id,following_id", ignoreDuplicates: true },
          )
      : await supabase
          .from("follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("following_id", profile.id);

  if (isMissingTable(error)) {
    return apiError(503, "FOLLOWS_NOT_READY", "Following isn't set up in the database yet.");
  }
  if (error) {
    return apiError(500, "DATABASE_ERROR", "Could not update following.");
  }

  const stats = await followStats(supabase, profile.id, user.id);
  return NextResponse.json({
    followers: stats.followers,
    following: stats.following,
    isFollowing: stats.isFollowing,
    followsYou: stats.followsYou,
  });
}
