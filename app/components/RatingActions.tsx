"use client";

import { useEffect, useState } from "react";
import { CommentsButton } from "./Comments";
import { LikesNotReady, fetchLikes, setLiked, type Likes } from "@/lib/likes";
import styles from "./RatingActions.module.css";

type RatingActionsProps = {
  ratingId: string;
  // what the comments are about, like "Noa on BRAT"
  about: string;
  commentsLabel?: string;
};

// The row under a rating: like it, and open its comments.
export default function RatingActions({ ratingId, about, commentsLabel }: RatingActionsProps) {
  return (
    <div className={styles.actions}>
      <LikeButton ratingId={ratingId} />
      <CommentsButton ratingId={ratingId} about={about} label={commentsLabel} />
    </div>
  );
}

function LikeButton({ ratingId }: { ratingId: string }) {
  // null while loading
  const [likes, setLikes] = useState<Likes | null>(null);
  // hidden until the likes table exists in the database
  const [hidden, setHidden] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchLikes(ratingId)
      .then((l) => {
        if (!cancelled) setLikes(l);
      })
      .catch((e) => {
        // any other failure leaves the button showing no count
        if (!cancelled && e instanceof LikesNotReady) setHidden(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ratingId]);

  if (hidden) return null;

  async function toggle() {
    if (!likes || saving) return;
    const before = likes;
    const liked = !before.liked;
    // show the change straight away, and undo it if saving fails
    setLikes({ liked, count: before.count + (liked ? 1 : -1) });
    setSaving(true);
    try {
      setLikes(await setLiked(ratingId, liked));
    } catch {
      setLikes(before);
    } finally {
      setSaving(false);
    }
  }

  const liked = likes?.liked ?? false;
  return (
    <button
      type="button"
      className={`${styles.like} ${liked ? styles.liked : ""}`}
      onClick={toggle}
      disabled={!likes}
      aria-pressed={liked}
      aria-label={liked ? "unlike" : "like"}
    >
      <svg className={styles.heart} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8.2 3.4 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.6 0 5.5 3.7 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
      </svg>
      {/* the count is part of the button text, read after "like" */}
      <span>{likes ? likes.count : ""}</span>
    </button>
  );
}
