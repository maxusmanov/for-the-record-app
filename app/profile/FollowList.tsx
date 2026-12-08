"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Sheet from "../components/Sheet";
import Avatar from "../components/Avatar";
import styles from "./profile.module.css";

type Person = { username: string; displayName: string | null; avatarUrl: string | null; isMe: boolean };

type FollowListProps = {
  // whose list
  username: string;
  list: "followers" | "following";
  // the number shown on the profile
  count: number | string;
};

// A followers / following number you can tap to see the people.
export default function FollowList({ username, list, count }: FollowListProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${styles.stat} ${styles.statButton}`} onClick={() => setOpen(true)}>
        <span className={styles.statLabel}>{list}</span>
        <span className={styles.statValue}>{count}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={`@${username} ${list}`}>
        <People username={username} list={list} onLeave={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

type State = { status: "loading" } | { status: "error" | "not-ready" } | { status: "ready"; people: Person[] };

// The list itself. Only mounted while the sheet is open, so it loads fresh
// each time (follows change).
function People({ username, list, onLeave }: { username: string; list: FollowListProps["list"]; onLeave: () => void }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/users/${encodeURIComponent(username)}/follows?list=${list}`)
      .then(async (res) => {
        if (res.status === 503) return { status: "not-ready" } as const;
        if (!res.ok) throw new Error("list failed");
        const data: { people: Person[] } = await res.json();
        return { status: "ready", people: data.people } as const;
      })
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [username, list]);

  return (
    <div className={styles.followList}>
      <h2 className={styles.followListTitle}>{list}</h2>

      {state.status === "loading" && <p className={styles.followListMessage}>loading…</p>}
      {state.status === "error" && (
        <p className={styles.followListMessage} role="alert">could not load the list</p>
      )}
      {state.status === "not-ready" && (
        <p className={styles.followListMessage}>following isn&apos;t switched on in the database yet</p>
      )}
      {state.status === "ready" && state.people.length === 0 && (
        <p className={styles.followListMessage}>
          {list === "followers" ? "no followers yet" : "not following anyone yet"}
        </p>
      )}

      {state.status === "ready" && state.people.length > 0 && (
        <ul className={styles.people}>
          {state.people.map((p) => {
            const name = p.displayName || p.username;
            return (
              <li key={p.username}>
                <Link
                  href={p.isMe ? "/profile" : `/profile/${p.username}`}
                  transitionTypes={["nav-forward"]}
                  className={styles.person}
                  onClick={onLeave}
                >
                  <Avatar name={name} seed={p.username} avatarUrl={p.avatarUrl} size={40} />
                  <span className={styles.personText}>
                    <span className={styles.personName}>{p.isMe ? `${name} (you)` : name}</span>
                    <span className={styles.personHandle}>@{p.username}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
