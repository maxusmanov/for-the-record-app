import type { ReactNode } from "react";
import { placeholderGradient } from "../components/placeholderGradient";
import styles from "./profile.module.css";

type ProfileTopProps = {
  name: string;
  username: string | null;
  avatarUrl: string | null;
  stats: { label: string; value: number | string; onClick?: () => void }[];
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

      <dl className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <dt className={styles.statLabel}>{stat.label}</dt>
            <dd className={styles.statValue}>
              {stat.onClick ? (
                <button
                  type="button"
                  className={styles.statButton}
                  aria-label={`${stat.value} ${stat.label}`}
                  aria-haspopup="dialog"
                  onClick={stat.onClick}
                >
                  {stat.value}
                </button>
              ) : stat.value}
            </dd>
          </div>
        ))}
      </dl>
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
