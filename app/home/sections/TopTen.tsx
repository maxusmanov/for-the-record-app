"use client";

import { useState } from "react";
import StarRating from "../../components/StarRating";
import { placeholderGradient } from "../../components/placeholderGradient";
import { displayGenres, genreCounts } from "@/lib/ratingStats";
import { compareRanked } from "@/lib/ranking";
import type { Rating } from "@/lib/types";
import styles from "../home.module.css";

const TOP = 10;
// the chip that shows every album, whatever the genre
const ALL = "all";

type TopTenProps = {
  ratings: Rating[];
};

// The user's top albums overall or in one genre, in their own ranked order.
export default function TopTen({ ratings }: TopTenProps) {
  const genres = [ALL, ...genreCounts(ratings).map((g) => g.genre)];
  const [picked, setPicked] = useState<string | null>(null);
  if (ratings.length === 0) return null;

  // "all" until a genre is tapped, or if the tapped one is gone
  const genre = picked && genres.includes(picked) ? picked : ALL;
  // most stars first, then the order from "which did you like more?"
  const top = ratings
    .filter((r) => genre === ALL || displayGenres(r.genres).includes(genre))
    .sort(compareRanked)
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
