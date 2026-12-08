"use client";

import { useState } from "react";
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
import ProfileTop, { AvatarImage } from "./ProfileTop";
import Sheet from "../components/Sheet";
import type { FollowDirection, FollowProfile } from "@/lib/follows";
import ReviewList from "./ReviewList";
import styles from "./profile.module.css";

type ProfileViewProps = {
  name: string;
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  followers: FollowProfile[] | null;
  following: FollowProfile[] | null;
};

// Your own profile: the only one where ratings can be changed.
export default function ProfileView({ name, username, avatarUrl, bio, followers, following }: ProfileViewProps) {
  const [direction, setDirection] = useState<FollowDirection | null>(null);
  const people = direction === "followers" ? followers : following;
  const { ratings, status, rate, saveFailed, ratingOf } = useRatings();

  // best first: most stars, then the user's own ranking (see lib/ranking.ts)
  const sorted = [...ratings].sort(compareRanked);

  // albums the user wrote about, best rated first
  const reviews = sorted.filter((r) => r.review);

  const stats = [
    { label: "albums rated", value: ratings.length },
    { label: "followers", value: followers?.length ?? "–", onClick: () => setDirection("followers") },
    { label: "following", value: following?.length ?? "–", onClick: () => setDirection("following") },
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

        <Sheet open={direction !== null} onClose={() => setDirection(null)} label={direction ?? "Connections"}>
          <h2 className={styles.heading}>{direction}</h2>
          {people === null ? (
            <p role="alert">Could not load this list. Refresh the page to try again.</p>
          ) : people.length === 0 ? (
            <p>{direction === "followers" ? "No followers yet." : "You aren’t following anyone yet."}</p>
          ) : (
            <ul className={styles.list}>
              {people.map((person) => {
                const name = person.display_name || person.username || "User";
                const row = (
                  <>
                    <span className={styles.connectionAvatar} style={{ background: placeholderGradient(person.username ?? name) }}>
                      <AvatarImage name={name} avatarUrl={person.avatar_url} />
                    </span>
                    <span>
                      {name}
                      {person.username && <span className={styles.connectionHandle}>@{person.username}</span>}
                    </span>
                  </>
                );

                return (
                  <li key={person.id}>
                    {person.username ? (
                      <Link
                        className={styles.connection}
                        href={`/profile/${encodeURIComponent(person.username)}`}
                        onNavigate={() => setDirection(null)}
                      >
                        {row}
                      </Link>
                    ) : <div className={styles.connection}>{row}</div>}
                  </li>
                );
              })}
            </ul>
          )}
        </Sheet>

        {/* favorites first, so they're the first albums people see */}
        <Favorites ratings={sorted} username={username} />

        <TopFive ratings={ratings} title="your top 5s" ratingOf={ratingOf} />

        {/* moved here from the homepage */}
        {ratings.length > 0 && <RatingsSummary ratings={ratings} />}

        <section className={styles.section}>
          <h2 className={styles.heading}>rated albums</h2>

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
                  </div>
                </li>
              ))}
            </ol>
          )}
          {saveFailed && (
            <p className={styles.message} role="alert">
              could not save your change, try again
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h2 className={styles.heading}>reviews</h2>
          {reviews.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyHint}>
                <Link href="/rate" className={styles.link}>write a review</Link> and it will show up here
              </p>
            </div>
          ) : (
            <ReviewList reviews={reviews} author="you" />
          )}
        </section>

        {/* only on your own profile */}
        <form action={logout} className={styles.logout}>
          <button type="submit" className={styles.logoutButton}>log out</button>
        </form>
      </main>
      <BottomNav active="you" />
    </PageTransition>
  );
}
