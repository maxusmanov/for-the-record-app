"use client";

import { useState } from "react";
import StarRating from "../../components/StarRating";
import { placeholderGradient } from "../../components/placeholderGradient";
import { genreCounts } from "@/lib/ratingStats";
import type { Rating } from "@/lib/types";
import styles from "../home.module.css";

const TOP = 10;

type TopTenProps = {
  ratings: Rating[];
};

// The user's best rated albums in one genre at a time.
export default function TopTen({ ratings }: TopTenProps) {
  const genres = genreCounts(ratings).map((g) => g.genre);
  const [picked, setPicked] = useState<string | null>(null);
  if (genres.length === 0) return null;

  // the first genre until one is tapped, or if the tapped one is gone
  const genre = picked && genres.includes(picked) ? picked : genres[0];
  // best rated first, newest first when the stars are the same
  const top = ratings
    .filter((r) => r.genres?.includes(genre))
    .sort((a, b) => b.rating - a.rating || b.ratedAt.localeCompare(a.ratedAt))
    .slice(0, TOP);

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>your top 10</h2>
      <div className={styles.chips} role="group" aria-label="genre">
        {genres.map((g) => (
          <button
            key={g}
            type="button"
            className={`${styles.chip} ${g === genre ? styles.chipActive : ""}`}
            aria-pressed={g === genre}
            onClick={() => setPicked(g)}
          >
            {g}
          </button>
        ))}
      </div>

      <ol className={`${styles.card} ${styles.ranked}`}>
        {top.map((r, i) => (
          <li key={r.spotifyAlbumId} className={styles.rankRow}>
            <span className={styles.rank}>{i + 1}</span>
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
            <StarRating value={r.rating} />
          </li>
        ))}
      </ol>
    </section>
  );
}
