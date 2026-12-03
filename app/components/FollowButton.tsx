"use client";

import { useState } from "react";
import styles from "./FollowButton.module.css";

type FollowButtonProps = {
  username: string;
  isFollowing: boolean;
  // they follow you; if you follow them back you're friends
  followsYou: boolean;
  // false until the follows table exists in the database
  available: boolean;
  // tells the page the new follower count, so the number updates too
  onChange?: (followers: number) => void;
};

// Follow or unfollow someone. Only shown on other people's profiles.
// Following each other makes you friends (see the friends feed on home).
export default function FollowButton({ username, isFollowing, followsYou, available, onChange }: FollowButtonProps) {
  const [following, setFollowing] = useState(isFollowing);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    const next = !following;
    setBusy(true);
    setFailed(false);
    setFollowing(next); // show it straight away, undo below if it fails
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(username)}/follow`, {
        method: next ? "POST" : "DELETE",
      });
      if (!res.ok) throw new Error("follow failed");
      const data: { followers: number; isFollowing: boolean } = await res.json();
      setFollowing(data.isFollowing);
      onChange?.(data.followers);
    } catch {
      setFollowing(!next);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return (
      <button type="button" className={styles.button} disabled title="following isn't set up yet">
        follow
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        className={`${styles.button} ${following ? styles.following : ""}`}
        aria-pressed={following}
        onClick={toggle}
        disabled={busy}
      >
        {following ? (followsYou ? "friends" : "following") : followsYou ? "follow back" : "follow"}
      </button>
      {failed && (
        <p className={styles.error} role="alert">
          could not {following ? "unfollow" : "follow"}, try again
        </p>
      )}
    </>
  );
}
