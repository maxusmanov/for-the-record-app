"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import StarRating from "../components/StarRating";
import Avatar from "../components/Avatar";
import RatingActions from "../components/RatingActions";
import { rateHref } from "@/lib/ratings";
import { timeAgo } from "@/lib/timeAgo";
import styles from "./FollowingFeed.module.css";

// a friend's rating this far from the album's average counts as a hot take
const HOT_TAKE_GAP = 2;

// One rating from GET /api/feed
type FeedItem = {
  id: string;
  spotifyAlbumId: string;
  rating: number;
  review: string | null;
  albumName: string | null;
  artistName: string | null;
  coverUrl: string | null;
  ratedAt: string;
  // everyone's average for the album, null if unknown
  average: number | null;
  author: { username: string; displayName: string | null; avatarUrl: string | null } | null;
};

type Feed =
  | { status: "loading" }
  | { status: "not-ready" | "error" }
  | { status: "ready"; friends: number; following: number; items: FeedItem[] };

// The "following" tab on the search page: what your friends rated lately,
// from GET /api/feed. Friends = people you follow who follow you back.
// onFindPeople switches to the discover tab, ready to search for people.
export default function FollowingFeed({ onFindPeople }: { onFindPeople: () => void }) {
  const [feed, setFeed] = useState<Feed>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/feed")
      .then(async (res) => {
        if (res.status === 503) return { status: "not-ready" } as const;
        if (!res.ok) throw new Error("feed failed");
        const data: { friends: number; following: number; items: FeedItem[] } = await res.json();
        return { status: "ready", ...data } as const;
      })
      .then((next) => {
        if (!cancelled) setFeed(next);
      })
      .catch(() => {
        if (!cancelled) setFeed({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>friends</h2>

      {feed.status === "loading" && <p className={styles.message}>loading…</p>}
      {feed.status === "error" && (
        <p className={styles.message} role="alert">could not load what your friends rated</p>
      )}
      {feed.status === "not-ready" && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>friends are coming soon</p>
          <p className={styles.emptyHint}>following isn&apos;t switched on in the database yet</p>
        </div>
      )}
      {feed.status === "ready" && feed.items.length === 0 && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>
            {feed.friends > 0
              ? "your friends haven't rated anything yet"
              : feed.following > 0
                ? "no friends yet"
                : "you're not following anyone yet"}
          </p>
          <p className={styles.emptyHint}>
            {feed.friends > 0 ? (
              "check back soon"
            ) : (
              <>
                friends are people who follow you back.{" "}
                <button type="button" className={styles.link} onClick={onFindPeople}>
                  search with @
                </button>{" "}
                to find people
              </>
            )}
          </p>
        </div>
      )}

      {feed.status === "ready" && feed.items.length > 0 && (
        <ul className={styles.list}>
          {feed.items.map((f) => {
            const name = f.author?.displayName || f.author?.username || "a listener";
            const albumName = f.albumName ?? "unknown album";
            const hotTake = f.average !== null && Math.abs(f.rating - f.average) >= HOT_TAKE_GAP;
            return (
              <li key={f.id} className={styles.card}>
                <div className={styles.byline}>
                  <div className={styles.friend}>
                    <Avatar name={name} seed={f.author?.username ?? name} avatarUrl={f.author?.avatarUrl} />
                    {f.author ? (
                      <Link href={`/profile/${f.author.username}`} className={styles.reviewer}>
                        {name}
                      </Link>
                    ) : (
                      <span className={styles.reviewer}>{name}</span>
                    )}
                  </div>
                  <span className={styles.meta}>{timeAgo(f.ratedAt)}</span>
                </div>

                <p className={styles.albumName}>{albumName}</p>
                <p className={styles.albumArtist}>{f.artistName}</p>
                <div className={styles.ratingRow}>
                  <StarRating value={f.rating} />
                  {f.average !== null && <span className={styles.meta}>avg {f.average.toFixed(1)}</span>}
                  {hotTake && <span className={styles.hotTake}>hot take</span>}
                </div>
                {f.review && <p className={styles.reviewText}>{f.review}</p>}

                <RatingActions ratingId={f.id} about={`${name} on ${albumName}`} />
                {hotTake && (
                  <Link
                    href={rateHref({
                      id: f.spotifyAlbumId,
                      title: albumName,
                      artist: f.artistName ?? "",
                      coverUrl: f.coverUrl ?? undefined,
                      source: "spotify",
                    })}
                    transitionTypes={["nav-forward"]}
                    className={styles.pill}
                  >
                    what do you think?
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
