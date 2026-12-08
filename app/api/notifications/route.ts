import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/errors";
import { isMissingTable } from "@/lib/api/missing";

// how many of each kind to look at, and how many to send in total
const PER_KIND = 40;
const LIMIT = 40;

type Person = { username: string; displayName: string | null; avatarUrl: string | null };

export type NotificationItem = {
  // unique across kinds, for React keys
  id: string;
  type: "comment" | "like" | "follow";
  createdAt: string;
  // newer than the last time you opened your notifications
  unread: boolean;
  actor: Person | null;
  // the rating that was commented on or liked (not for follows)
  rating: { id: string; albumName: string | null } | null;
  // the comment's text (only for comments)
  text: string | null;
};

// GET /api/notifications
// What other people did that involves you, newest first: comments on your
// ratings, likes on your ratings, and new followers. Built from those
// tables directly, so there's no separate notifications table to keep in
// step. Answers { "unread": 2, "items": [NotificationItem, …] }.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return apiError(401, "UNAUTHORIZED", "Please log in.");
  const me = user.id;

  // "ratings!inner(...)" brings along the rating each row belongs to, and
  // the filter on ratings.user_id keeps only rows on YOUR ratings. That
  // way the database does the matching, however many ratings you have.
  const [comments, likes, follows, profile] = await Promise.all([
    supabase
      .from("comments")
      .select("id, commenter_id, content, created_at, review_id, ratings!inner(user_id, album_name)")
      .eq("ratings.user_id", me)
      .neq("commenter_id", me)
      .order("created_at", { ascending: false })
      .limit(PER_KIND),
    supabase
      .from("likes")
      .select("rating_id, user_id, created_at, ratings!inner(user_id, album_name)")
      .eq("ratings.user_id", me)
      .neq("user_id", me)
      .order("created_at", { ascending: false })
      .limit(PER_KIND),
    supabase
      .from("follows")
      .select("follower_id, created_at")
      .eq("following_id", me)
      .order("created_at", { ascending: false })
      .limit(PER_KIND),
    // "*" so this still works before notifications_seen_at exists
    supabase.from("profiles").select("*").eq("id", me).single(),
  ]);

  // A table that doesn't exist yet (likes, before the migration) just adds
  // nothing; any other failure is a real error.
  for (const answer of [comments, likes, follows]) {
    if (answer.error && !isMissingTable(answer.error)) {
      console.error("GET /api/notifications failed", { code: answer.error.code, message: answer.error.message });
      return apiError(500, "DATABASE_ERROR", "Could not load notifications.");
    }
  }

  type Draft = Omit<NotificationItem, "actor" | "unread"> & { actorId: string };
  const drafts: Draft[] = [
    ...(comments.data ?? []).map((c) => ({
      id: `comment-${c.id}`,
      type: "comment" as const,
      createdAt: c.created_at,
      actorId: c.commenter_id,
      rating: { id: c.review_id, albumName: albumNameOf(c.ratings) },
      text: c.content,
    })),
    ...(likes.data ?? []).map((l) => ({
      id: `like-${l.rating_id}-${l.user_id}`,
      type: "like" as const,
      createdAt: l.created_at,
      actorId: l.user_id,
      rating: { id: l.rating_id, albumName: albumNameOf(l.ratings) },
      text: null,
    })),
    ...(follows.data ?? []).map((f) => ({
      id: `follow-${f.follower_id}`,
      type: "follow" as const,
      createdAt: f.created_at,
      actorId: f.follower_id,
      rating: null,
      text: null,
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, LIMIT);

  // everyone's names and pictures in one query
  const actorIds = [...new Set(drafts.map((d) => d.actorId))];
  const { data: people } = actorIds.length
    ? await supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", actorIds)
    : { data: [] };
  const byId = new Map((people ?? []).map((p) => [p.id, p]));

  const seenAt: string | null = profile.data?.notifications_seen_at ?? null;
  const items: NotificationItem[] = drafts.map(({ actorId, ...d }) => {
    const p = byId.get(actorId);
    return {
      ...d,
      // compared as times, not text, since the two can be formatted differently
      unread: seenAt === null || new Date(d.createdAt) > new Date(seenAt),
      // user ids aren't sent, only what's shown
      actor: p ? { username: p.username, displayName: p.display_name, avatarUrl: p.avatar_url } : null,
    };
  });

  return NextResponse.json({ unread: items.filter((i) => i.unread).length, items });
}

// Supabase types a joined row as an object or a list, depending on what it
// can tell about the relationship, so accept both.
function albumNameOf(rating: { album_name: string | null } | { album_name: string | null }[] | null) {
  const row = Array.isArray(rating) ? rating[0] : rating;
  return row?.album_name ?? null;
}
