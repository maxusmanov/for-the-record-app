import { genreCounts } from "@/lib/ratingStats";
import type { Rating } from "@/lib/types";
import styles from "../home.module.css";

type TopGenresProps = {
  ratings: Rating[];
};

// The genres the user rates most. Hidden until a rating has genres.
export default function TopGenres({ ratings }: TopGenresProps) {
  const genres = genreCounts(ratings);
  if (genres.length === 0) return null;
  const biggest = genres[0].count;

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>most rated genres</h2>
      <ul className={`${styles.card} ${styles.bars}`}>
        {genres.map((g) => (
          <li key={g.genre} className={styles.barRow}>
            <span className={`${styles.barLabel} ${styles.genreLabel}`}>{g.genre}</span>
            <span className={styles.barTrack} aria-hidden="true">
              <span className={styles.barFill} style={{ width: `${(g.count / biggest) * 100}%` }} />
            </span>
            <span className={styles.barCount}>
              {g.count}
              <span className={styles.visuallyHidden}> {g.count === 1 ? "album" : "albums"}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
