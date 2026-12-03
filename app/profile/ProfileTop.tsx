import type { ReactNode } from "react";
import { placeholderGradient } from "../components/placeholderGradient";
import styles from "./profile.module.css";

type ProfileTopProps = {
  name: string;
  username: string | null;
  avatarUrl: string | null;
  stats: { label: string; value: number | string }[];
  // extra things under the name, like the follow button
  children?: ReactNode;
};

// The top of every profile, yours or someone else's: picture, name,
// @username and the numbers row.
export default function ProfileTop({ name, username, avatarUrl, stats, children }: ProfileTopProps) {
  return (
    <>
      <header className={styles.header}>
        <div className={styles.avatar} style={{ background: placeholderGradient(username ?? name) }}>
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className={styles.avatarImage} />
          ) : (
            <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <h1 className={styles.name}>{name}</h1>
        {username && <p className={styles.username}>@{username}</p>}
        {children}
      </header>

      <dl className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <dt className={styles.statLabel}>{stat.label}</dt>
            <dd className={styles.statValue}>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
