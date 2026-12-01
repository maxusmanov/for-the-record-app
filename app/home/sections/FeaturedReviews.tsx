"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import StarRating from "../../components/StarRating";
import { placeholderGradient } from "../../components/placeholderGradient";
import { fetchFeaturedReviews, type FeaturedReview } from "@/lib/featuredReviews";
import { USE_MOCK } from "@/lib/ratings";
import type { RatingsStatus } from "@/lib/useRatings";
import type { Rating } from "@/lib/types";
import DataTag from "./DataTag";
import styles from "../home.module.css";

// how many of the user's albums we ask the ratings endpoint about
const MAX_ALBUMS = 5;

type FeaturedReviewsProps = {
  userId: string;
  // the user's own ratings, which pick the albums to look up
  ratings: Rating[];
  status: RatingsStatus;
};

type Loaded = {
  // the albums this result is for, so an old result isn't shown for new albums
  key: string;
  status: "ready" | "error";
  reviews: FeaturedReview[];
};

// Other people's reviews of albums the user has rated, from GET /api/ratings/[id].
export default function FeaturedReviews({ userId, ratings, status }: FeaturedReviewsProps) {
  // the albums the user rated most recently
  const key = [...ratings]
    .sort((a, b) => b.ratedAt.localeCompare(a.ratedAt))
    .slice(0, MAX_ALBUMS)
    .map((r) => r.spotifyAlbumId)
    .join(",");

  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    fetchFeaturedReviews(key.split(","), userId)
      .then((reviews) => {
        if (!cancelled) setLoaded({ key, status: "ready", reviews });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, status: "error", reviews: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [key, userId]);

  // still loading until there's a result for these exact albums
  const current = loaded?.key === key ? loaded : null;

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>featured reviews</h2>

      {status === "ready" && !key && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>nothing here yet</p>
          <p className={styles.emptyHint}>
            <Link href="/rate" className={styles.link}>rate an album</Link> to see what others
            thought of it
          </p>
        </div>
      )}
      {(status === "loading" || (key && !current)) && <p className={styles.message}>loading…</p>}
      {status === "error" && <p className={styles.message}>could not load your ratings</p>}
      {current?.status === "error" && (
        <div className={styles.empty} role="alert">
          <p className={styles.emptyTitle}>could not load reviews</p>
          <p className={styles.emptyHint}>check your connection and try again</p>
        </div>
      )}
      {current?.status === "ready" && current.reviews.length === 0 && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>no one else has rated your albums yet</p>
          <p className={styles.emptyHint}>check back once more people join</p>
        </div>
      )}
      {current && current.reviews.length > 0 && (
        <ul className={styles.list}>
          {current.reviews.map((r) => (
            <li key={r.id} className={styles.card}>
              <div className={styles.cardTop}>
                <div className={styles.thumb} style={{ background: placeholderGradient(r.spotifyAlbumId) }}>
                  {r.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.coverUrl} alt="" className={styles.thumbImage} />
                  )}
                </div>
                <div className={styles.info}>
                  <p className={styles.albumName}>{r.albumName}</p>
                  <p className={styles.albumArtist}>{r.artistName}</p>
                </div>
              </div>
              <div className={styles.byline}>
                <span className={styles.reviewer}>{r.reviewer}</span>
                <StarRating value={r.rating} />
              </div>
              {r.review && <p className={styles.reviewText}>{r.review}</p>}
            </li>
          ))}
        </ul>
      )}

      <DataTag kind="real">
        {USE_MOCK
          ? "real reviews from the ratings api · albums picked from your mock ratings"
          : "real reviews from the ratings api"}
      </DataTag>
    </section>
  );
}
