import Link from "next/link";
import StarRating from "../../components/StarRating";
import { placeholderGradient } from "../../components/placeholderGradient";
import { rateHref } from "@/lib/ratings";
import DataTag from "./DataTag";
import { sampleFriends } from "./sampleFriends";
import styles from "../home.module.css";

// a friend's rating this far from the album's average counts as a hot take
const HOT_TAKE_GAP = 2;

// What friends rated lately. Uses SAMPLE DATA until there is a friends endpoint.
export default function Friends() {
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>friends</h2>
      <ul className={styles.list}>
        {sampleFriends.map((f) => {
          const hotTake = Math.abs(f.rating - f.average) >= HOT_TAKE_GAP;
          return (
            <li key={f.id} className={styles.card}>
              <div className={styles.byline}>
                <div className={styles.friend}>
                  <span className={styles.avatar} style={{ background: placeholderGradient(f.username) }} aria-hidden="true">
                    {f.name.charAt(0)}
                  </span>
                  <span className={styles.reviewer}>{f.name}</span>
                </div>
                <span className={styles.meta}>{f.when}</span>
              </div>

              <p className={styles.albumName}>{f.album.title}</p>
              <p className={styles.albumArtist}>{f.album.artist}</p>
              <div className={styles.ratingRow}>
                <StarRating value={f.rating} />
                <span className={styles.meta}>avg {f.average.toFixed(1)}</span>
                {hotTake && <span className={styles.hotTake}>hot take</span>}
              </div>
              {f.review && <p className={styles.reviewText}>{f.review}</p>}

              {hotTake && (
                <Link href={rateHref(f.album)} transitionTypes={["nav-forward"]} className={styles.pill}>
                  what do you think?
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <DataTag kind="sample">sample data · friends aren&apos;t built yet</DataTag>
    </section>
  );
}
