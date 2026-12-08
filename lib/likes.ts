// Talks to /api/likes from the browser.

export type Likes = { count: number; liked: boolean };

// "not ready" means the likes table hasn't been added to the database yet
export class LikesNotReady extends Error {}

// the most ratings the API takes in one request
const MAX_IDS = 100;

async function check(res: Response) {
  if (res.status === 503) throw new LikesNotReady();
  if (!res.ok) throw new Error("likes request failed");
  return res.json();
}

// A page can show dozens of like buttons. Instead of one request each, the
// buttons that ask at the same moment are collected here and sent together.
type Waiting = { resolve: (likes: Likes) => void; reject: (error: unknown) => void };
let queue = new Map<string, Waiting[]>();
let scheduled = false;

export function fetchLikes(ratingId: string): Promise<Likes> {
  return new Promise((resolve, reject) => {
    const waiting = queue.get(ratingId) ?? [];
    waiting.push({ resolve, reject });
    queue.set(ratingId, waiting);
    if (!scheduled) {
      scheduled = true;
      // runs once every button on screen has asked
      setTimeout(sendQueued, 0);
    }
  });
}

async function sendQueued() {
  const batch = queue;
  queue = new Map();
  scheduled = false;

  const ids = [...batch.keys()];
  for (let i = 0; i < ids.length; i += MAX_IDS) {
    const group = ids.slice(i, i + MAX_IDS);
    try {
      const data: { likes: Record<string, Likes> } = await check(
        await fetch(`/api/likes?ratingIds=${group.map(encodeURIComponent).join(",")}`),
      );
      for (const id of group) batch.get(id)?.forEach((w) => w.resolve(data.likes[id] ?? { count: 0, liked: false }));
    } catch (error) {
      for (const id of group) batch.get(id)?.forEach((w) => w.reject(error));
    }
  }
}

// Likes or unlikes a rating. Answers the new count.
export async function setLiked(ratingId: string, liked: boolean): Promise<Likes> {
  return check(
    liked
      ? await fetch("/api/likes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ratingId }),
        })
      : await fetch(`/api/likes?ratingId=${encodeURIComponent(ratingId)}`, { method: "DELETE" }),
  );
}
