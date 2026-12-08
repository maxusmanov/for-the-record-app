import Link from "next/link";
import type { FollowDirection, FollowProfile } from "@/lib/follows";
import Sheet from "../components/Sheet";
import { placeholderGradient } from "../components/placeholderGradient";
import { AvatarImage } from "./ProfileTop";
import styles from "./profile.module.css";

type FollowListSheetProps = {
  direction: FollowDirection | null;
  people: FollowProfile[] | null;
  onClose: () => void;
};

export default function FollowListSheet({ direction, people, onClose }: FollowListSheetProps) {
  return (
    <Sheet open={direction !== null} onClose={onClose} label={direction ?? "Connections"}>
      <h2 className={styles.heading}>{direction}</h2>
      {people === null ? (
        <p role="alert">Could not load this list. Refresh the page to try again.</p>
      ) : people.length === 0 ? (
        <p>{direction === "followers" ? "No followers yet." : "This account isn’t following anyone yet."}</p>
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
                    prefetch={false}
                    onNavigate={onClose}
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
  );
}
