import type { ReactNode } from "react";
import { placeholderGradient } from "../components/placeholderGradient";
import FollowList from "./FollowList";
import styles from "./profile.module.css";

type ProfileTopProps = {
  name: string;
  username: string | null;
  avatarUrl: string | null;
  // list: tapping the number shows those people (followers / following)
  stats: { label: string; value: number | string; list?: "followers" | "following" }[];
  // replaces the picture, e.g. with one you can tap to change (your profile)
  avatar?: ReactNode;
  // extra things under the name, like the follow button
  children?: ReactNode;
};

// The top of every profile, yours or someone else's: picture, name,
// @username and the numbers row.
export default function ProfileTop({ name, username, avatarUrl, stats, avatar, children }: ProfileTopProps) {
  return (
    <>
      <header className={styles.header}>
        {avatar ?? (
          <div className={styles.avatar} style={{ background: placeholderGradient(username ?? name) }}>
            <AvatarImage name={name} avatarUrl={avatarUrl} />
          </div>
        )}
        <h1 className={styles.name}>{name}</h1>
        {username && <p className={styles.username}>@{username}</p>}
        {children}
      </header>

      <div className={styles.stats}>
        {stats.map((stat) =>
          stat.list && username ? (
            <FollowList key={stat.label} username={username} list={stat.list} count={stat.value} />
          ) : (
            <div key={stat.label} className={styles.stat}>
              <span className={styles.statLabel}>{stat.label}</span>
              <span className={styles.statValue}>{stat.value}</span>
            </div>
          ),
        )}
      </div>
    </>
  );
}

// The picture, or the first letter of the name when there's no picture.
export function AvatarImage({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  return avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={avatarUrl} alt="" className={styles.avatarImage} />
  ) : (
    <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
  );
}
