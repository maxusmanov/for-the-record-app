"use client";

import Link from "next/link";
import BottomNav from "../components/BottomNav";
import PageTransition from "../components/PageTransition";
import StarRating from "../components/StarRating";
import RatingActions from "../components/RatingActions";
import RatingsSummary from "../components/RatingsSummary";
import TopFive from "../components/TopFive";
import { placeholderGradient } from "../components/placeholderGradient";
import { useRatings } from "@/lib/useRatings";
import { compareRanked } from "@/lib/ranking";
import type { Rating } from "@/lib/types";
import { logout } from "../auth/actions";
import AvatarEditor from "./AvatarEditor";
import BioEditor from "./BioEditor";
import Favorites from "./Favorites";
import ProfileTop from "./ProfileTop";
import ReviewList from "./ReviewList";
import Collapsible from "./Collapsible";
import ConfirmDelete from "../components/ConfirmDelete";
import styles from "./profile.module.css";

type ProfileViewProps = {
  name: string;
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  // from the follows table (0 until it exists)
  followers: number;
  following: number;
  // saved on your profile; null before the database has favorites
  favoriteIds: string[] | null;
};

// Your own profile: the only one where ratings can be changed.
export default function ProfileView({
  name,
  username,
  avatarUrl,
  bio,
  followers,
  following,
  favoriteIds,
}: ProfileViewProps) {
  const { ratings, status, rate, remove, saveFailed, ratingOf } = useRatings();

  // best first: most stars, then the user's own ranking (see lib/ranking.ts)
  const sorted = [...ratings].sort(compareRanked);

  // albums the user wrote about, best rated first
  const reviews = sorted.filter((r) => r.review);

  const stats = [
    { label: "albums rated", value: ratings.length },
    { label: "followers", value: followers, list: "followers" as const },
    { label: "following", value: following, list: "following" as const },
  ];

  function changeRating(r: Rating, stars: number) {
    rate({
      spotifyAlbumId: r.spotifyAlbumId,
      rating: stars,
      albumName: r.albumName,
      artistName: r.artistName,
      coverUrl: r.coverUrl,
      releaseYear: r.releaseYear,
      genres: r.genres,
      // send the review back too, or the backend would erase it
      review: r.review,
      // its place was among albums with the old stars, so clear it when the
      // stars change (it can be ranked again from the rate page)
      rankPosition: stars === r.rating ? r.rankPosition : null,
    });
  }

  // keeps the stars, ranking and comments; only the words go
  function deleteReview(r: Rating) {
    rate({
      spotifyAlbumId: r.spotifyAlbumId,
      rating: r.rating,
      albumName: r.albumName,
      artistName: r.artistName,
      coverUrl: r.coverUrl,
      releaseYear: r.releaseYear,
      genres: r.genres,
      review: null,
      rankPosition: r.rankPosition,
    });
  }

  return (
    <PageTransition>
      <main className={styles.main}>
        <ProfileTop
          name={name}
          username={username}
          avatarUrl={avatarUrl}
          stats={stats}
          avatar={<AvatarEditor name={name} username={username} initialUrl={avatarUrl} />}
        >
          <BioEditor initialBio={bio} />
        </ProfileTop>

        {/* favorites first, so they're the first albums people see */}
        <Favorites ratings={sorted} username={username} savedIds={favoriteIds} />

        <TopFive ratings={ratings} title="your top 5s" ratingOf={ratingOf} />

        {/* moved here from the homepage */}
        {ratings.length > 0 && <RatingsSummary ratings={ratings} />}

        <Collapsible title="rated albums" count={sorted.length}>

          {status === "loading" && <p className={styles.message}>loading…</p>}
          {status === "error" && (
            <div className={styles.empty} role="alert">
              <p className={styles.emptyTitle}>could not load your ratings</p>
              <p className={styles.emptyHint}>check your connection and try again</p>
            </div>
          )}
          {status === "ready" && sorted.length === 0 && (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>no ratings yet</p>
              <p className={styles.emptyHint}>
                <Link href="/discover" className={styles.link}>find an album</Link> and give it some stars
              </p>
            </div>
          )}
          {sorted.length > 0 && (
            <ol className={styles.list}>
              {sorted.map((r) => (
                <li key={r.spotifyAlbumId} className={styles.row}>
                  <div
                    className={styles.cover}
                    style={{ background: placeholderGradient(r.spotifyAlbumId) }}
                  >
                    {r.coverUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.coverUrl} alt="" className={styles.coverImage} />
                    )}
                  </div>
                  <div className={styles.info}>
                    <p className={styles.albumName}>{r.albumName}</p>
                    <p className={styles.albumArtist}>{r.artistName}</p>
                    <StarRating
                      value={r.rating}
                      onChange={(stars) => changeRating(r, stars)}
                      label={`your rating for ${r.albumName}`}
                    />
                    <RatingActions ratingId={r.id} about={`you on ${r.albumName}`} />
                    <ConfirmDelete
                      label="delete rating"
                      warning="delete your rating? its review, comments and likes go too."
                      onConfirm={() => remove(r.spotifyAlbumId)}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Collapsible>

        <Collapsible title="reviews" count={reviews.length}>
          {reviews.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyHint}>
                <Link href="/rate" className={styles.link}>write a review</Link> and it will show up here
              </p>
            </div>
          ) : (
            <ReviewList reviews={reviews} author="you" onDelete={deleteReview} />
          )}
        </Collapsible>

        {/* outside the sections, so it shows even when they're closed */}
        {saveFailed && (
          <p className={styles.message} role="alert">
            could not save your change, try again
          </p>
        )}

        {/* only on your own profile */}
        <form action={logout} className={styles.logout}>
          <button type="submit" className={styles.logoutButton}>log out</button>
        </form>
      </main>
      <BottomNav active="you" />
    </PageTransition>
  );
}
