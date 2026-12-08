"use client";

import { useState } from "react";
import Link from "next/link";
import BottomNav from "../../components/BottomNav";
import PageTransition from "../../components/PageTransition";
import StarRating from "../../components/StarRating";
import RatingActions from "../../components/RatingActions";
import RatingsSummary from "../../components/RatingsSummary";
import TopFive from "../../components/TopFive";
import FollowButton from "../../components/FollowButton";
import { placeholderGradient } from "../../components/placeholderGradient";
import { compareRanked } from "@/lib/ranking";
import { useRatings } from "@/lib/useRatings";
import type { FollowStats } from "@/lib/follows";
import type { Rating } from "@/lib/types";
import ProfileTop from "../ProfileTop";
import ReviewList from "../ReviewList";
import { TheirFavorites } from "../Favorites";
import Collapsible from "../Collapsible";
import styles from "../profile.module.css";

type UserProfileViewProps = {
  name: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  ratings: Rating[];
  follows: FollowStats;
  favoriteIds: string[];
};

// Someone else's profile: the same layout as yours, but nothing can be
// edited here. The only thing you can do is follow them (and comment).
export default function UserProfileView({
  name,
  username,
  avatarUrl,
  bio,
  ratings,
  follows,
  favoriteIds,
}: UserProfileViewProps) {
  // goes up and down when you follow or unfollow
  const [followers, setFollowers] = useState(follows.followers);
  // your own stars, to show "you rated it" when you open one of their albums
  const { ratingOf } = useRatings();

  // their best first: most stars, then their own ranking
  const sorted = [...ratings].sort(compareRanked);
  const reviews = sorted.filter((r) => r.review);

  const stats = [
    { label: "albums rated", value: ratings.length },
    { label: "followers", value: followers, list: "followers" as const },
    { label: "following", value: follows.following, list: "following" as const },
  ];

  return (
    <PageTransition>
      <main className={styles.main}>
        <Link href="/discover" transitionTypes={["nav-back"]} className={styles.back}>
          ‹ search
        </Link>

        <ProfileTop name={name} username={username} avatarUrl={avatarUrl} stats={stats}>
          {bio && <p className={styles.bio}>{bio}</p>}
          <FollowButton
            username={username}
            isFollowing={follows.isFollowing}
            followsYou={follows.followsYou}
            available={follows.available}
            onChange={setFollowers}
          />
        </ProfileTop>

        <TheirFavorites ratings={sorted} ids={favoriteIds} />

        <TopFive ratings={ratings} title="their top 5s" ratingOf={ratingOf} />

        {ratings.length > 0 && <RatingsSummary ratings={ratings} />}

        <Collapsible title="rated albums" count={sorted.length}>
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
                    {/* no onChange, so their stars can't be changed */}
                    <StarRating value={r.rating} />
                    <RatingActions ratingId={r.id} about={`${name} on ${r.albumName}`} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Collapsible>

        {reviews.length > 0 && (
          <Collapsible title="reviews" count={reviews.length}>
            <ReviewList reviews={reviews} author={name} />
          </Collapsible>
        )}
      </main>
      <BottomNav active="search" />
    </PageTransition>
  );
}
