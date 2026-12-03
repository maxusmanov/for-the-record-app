import Link from "next/link";
import BottomNav from "../../components/BottomNav";
import PageTransition from "../../components/PageTransition";
import StarRating from "../../components/StarRating";
import { placeholderGradient } from "../../components/placeholderGradient";
import { compareRanked } from "@/lib/ranking";
import type { Rating } from "@/lib/types";
import styles from "../profile.module.css";

type UserProfileViewProps = {
  name: string;
  username: string;
  avatarUrl: string | null;
  ratings: Rating[];
};

// Another person's profile: the same look as your own, but read-only.
export default function UserProfileView({ name, username, avatarUrl, ratings }: UserProfileViewProps) {
  // their best first: most stars, then their own ranking
  const sorted = [...ratings].sort(compareRanked);
  const reviews = sorted.filter((r) => r.review);
  const average = ratings.length
    ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1)
    : "–";

  const stats = [
    { label: "albums rated", value: ratings.length },
    { label: "average", value: average },
    { label: "reviews", value: reviews.length },
  ];

  return (
    <PageTransition>
      <main className={styles.main}>
        <Link href="/discover" transitionTypes={["nav-back"]} className={styles.back}>
          ‹ search
        </Link>

        <header className={styles.header}>
          <div className={styles.avatar} style={{ background: placeholderGradient(username) }}>
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className={styles.avatarImage} />
            ) : (
              <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
            )}
          </div>
          <h1 className={styles.name}>{name}</h1>
          <p className={styles.username}>@{username}</p>
        </header>

        <dl className={styles.stats}>
          {stats.map((stat) => (
            <div key={stat.label} className={styles.stat}>
              <dt className={styles.statLabel}>{stat.label}</dt>
              <dd className={styles.statValue}>{stat.value}</dd>
            </div>
          ))}
        </dl>

        <section className={styles.section}>
          <h2 className={styles.heading}>their ranking</h2>
          {sorted.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>no ratings yet</p>
            </div>
          ) : (
            <ol className={styles.list}>
              {sorted.map((r, i) => (
                <li key={r.spotifyAlbumId} className={styles.row}>
                  <span className={styles.rank}>{i + 1}</span>
                  <div className={styles.cover} style={{ background: placeholderGradient(r.spotifyAlbumId) }}>
                    {r.coverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.coverUrl} alt="" className={styles.coverImage} />
                    )}
                  </div>
                  <div className={styles.info}>
                    <p className={styles.albumName}>{r.albumName}</p>
                    <p className={styles.albumArtist}>{r.artistName}</p>
                    <StarRating value={r.rating} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        {reviews.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.heading}>reviews</h2>
            <ul className={styles.list}>
              {reviews.map((r) => (
                <li key={r.spotifyAlbumId} className={styles.review}>
                  <div className={styles.reviewTop}>
                    <p className={styles.albumName}>{r.albumName}</p>
                    <StarRating value={r.rating} />
                  </div>
                  <p className={styles.albumArtist}>{r.artistName}</p>
                  <p className={styles.reviewText}>{r.review}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <BottomNav active="search" />
    </PageTransition>
  );
}
