import { MAX_STARS } from "@/lib/ratings";
import type { Rating } from "@/lib/types";
import styles from "./RatingsSummary.module.css";

type RatingsSummaryProps = {
  ratings: Rating[];
};

// How many albums the user rated, their average, and how the stars spread out.
export default function RatingsSummary({ ratings }: RatingsSummaryProps) {
  const average = ratings.length
    ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
    : null;

  // 5 stars first, down to 1
  const rows = Array.from({ length: MAX_STARS }, (_, i) => MAX_STARS - i).map((stars) => ({
    stars,
    count: ratings.filter((r) => r.rating === stars).length,
  }));
  // bars are sized against the biggest count, so it fills the row
  const biggest = Math.max(1, ...rows.map((row) => row.count));

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>your ratings</h2>
      <div className={styles.card}>
        <div className={styles.summaryTop}>
          <div>
            <p className={styles.bigNumber}>{ratings.length}</p>
            <p className={styles.meta}>albums rated</p>
          </div>
          <div className={styles.summaryAverage}>
            <p className={styles.averageValue}>{average === null ? "–" : `${average.toFixed(1)} ★`}</p>
            <p className={styles.meta}>average</p>
          </div>
        </div>

        <ul className={styles.bars}>
          {rows.map((row) => (
            <li key={row.stars} className={styles.barRow}>
              <span className={styles.barLabel}>{row.stars} ★</span>
              <span className={styles.barTrack} aria-hidden="true">
                <span className={styles.barFill} style={{ width: `${(row.count / biggest) * 100}%` }} />
              </span>
              <span className={styles.barCount}>
                {row.count}
                <span className={styles.visuallyHidden}>
                  {" "}
                  {row.count === 1 ? "album" : "albums"} rated {row.stars} {row.stars === 1 ? "star" : "stars"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
