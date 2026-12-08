// Talks to /api/comments from the browser.

export type Comment = {
  id: string;
  body: string;
  createdAt: string;
  // true for comments the logged in user wrote
  mine: boolean;
  // your own comment, or anyone's comment on your rating
  canDelete: boolean;
  author: { username: string; displayName: string | null; avatarUrl: string | null } | null;
};

export const MAX_COMMENT = 500;

// "not ready" means the comments table hasn't been added to the database yet
export class CommentsNotReady extends Error {}

async function check(res: Response) {
  if (res.status === 503) throw new CommentsNotReady();
  if (!res.ok) throw new Error("comments request failed");
  return res.json();
}

export async function fetchComments(ratingId: string): Promise<Comment[]> {
  const data = await check(await fetch(`/api/comments?ratingId=${encodeURIComponent(ratingId)}`));
  return data.comments ?? [];
}

export async function postComment(ratingId: string, body: string): Promise<Comment> {
  const data = await check(
    await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ratingId, body }),
    }),
  );
  return data.comment;
}

export async function deleteComment(id: string): Promise<void> {
  await check(await fetch(`/api/comments/${encodeURIComponent(id)}`, { method: "DELETE" }));
}
