"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import type { FollowDirection, FollowProfile, FollowStats } from "@/lib/follows";
import type { Rating } from "@/lib/types";
import ProfileTop from "../ProfileTop";
import FollowListSheet from "../FollowListSheet";
import ReviewList from "../ReviewList";
import styles from "../profile.module.css";

type UserProfileViewProps = {
  name: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  ratings: Rating[];
  follows: FollowStats;
  followers: FollowProfile[] | null;
  following: FollowProfile[] | null;
};

// Someone else's profile: the same layout as yours, but nothing can be
// edited here.
export default function UserProfileView({ name, username, avatarUrl, bio, ratings, follows, followers, following }: UserProfileViewProps) {
  // goes up and down when you follow or unfollow
  const [followerCount, setFollowerCount] = useState(follows.followers);
  const [direction, setDirection] = useState<FollowDirection | null>(null);
  const router = useRouter();
  // your own stars, to show "you rated it" when you open one of their albums
  const { ratingOf } = useRatings();

  // their best first: most stars, then their own ranking
  const sorted = [...ratings].sort(compareRanked);
  const reviews = sorted.filter((r) => r.review);

  const stats = [
    { label: "albums rated", value: ratings.length },
    { label: "followers", value: followerCount, onClick: () => setDirection("followers") },
    { label: "following", value: follows.following, onClick: () => setDirection("following") },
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
            onChange={(count) => {
              setFollowerCount(count);
              router.refresh();
            }}
          />
        </ProfileTop>

        <FollowListSheet
          direction={direction}
          people={direction === "followers" ? followers : following}
          onClose={() => setDirection(null)}
        />

        <TopFive ratings={ratings} title="their top 5s" ratingOf={ratingOf} />

        {ratings.length > 0 && <RatingsSummary ratings={ratings} />}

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
                    {/* no onChange, so their stars can't be changed */}
                    <StarRating value={r.rating} />
                    <RatingActions ratingId={r.id} about={`${name} on ${r.albumName}`} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        {reviews.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.heading}>reviews</h2>
            <ReviewList reviews={reviews} author={name} />
          </section>
        )}
      </main>
      <BottomNav active="search" />
    </PageTransition>
  );
}
