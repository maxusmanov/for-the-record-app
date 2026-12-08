"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Sheet from "./Sheet";
import Avatar from "./Avatar";
import { CommentsButton } from "./Comments";
import { timeAgo } from "@/lib/timeAgo";
import type { NotificationItem } from "@/app/api/notifications/route";
import styles from "./NotificationBell.module.css";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; unread: number; items: NotificationItem[] };

// The bell in the page header. A pink dot means something new happened
// (a comment or like on your ratings, or a new follower). Tapping it opens
// the list and marks everything as seen.
export default function NotificationBell() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error("notifications failed");
      const data: { unread: number; items: NotificationItem[] } = await res.json();
      setState({ status: "ready", ...data });
    } catch {
      setState((s) => (s.status === "ready" ? s : { status: "error" }));
    }
  }, []);

  // check when the page shows, and again whenever you come back to the tab
  useEffect(() => {
    // the first check waits a moment, so it isn't run while React is still
    // setting the page up
    const first = setTimeout(load, 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  function openList() {
    setOpen(true);
    if (state.status === "ready" && state.unread > 0) {
      // the dot goes now; the list keeps showing which ones are new until
      // it's next loaded
      setState({ ...state, unread: 0 });
      fetch("/api/notifications/seen", { method: "POST" }).catch(() => {});
    }
  }

  const unread = state.status === "ready" ? state.unread : 0;

  return (
    <>
      <button
        type="button"
        className={styles.bell}
        onClick={openList}
        aria-label={unread > 0 ? `notifications, ${unread} new` : "notifications"}
      >
        <span className={styles.icon} aria-hidden="true" />
        {unread > 0 && <span className={styles.dot} aria-hidden="true" />}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} label="notifications">
        <div className={styles.panel}>
          <h2 className={styles.title}>notifications</h2>

          {state.status === "loading" && <p className={styles.message}>loading…</p>}
          {state.status === "error" && (
            <p className={styles.message} role="alert">could not load notifications</p>
          )}
          {state.status === "ready" && state.items.length === 0 && (
            <p className={styles.message}>
              nothing yet. when someone likes or comments on your ratings, or follows you, it shows up here
            </p>
          )}

          {state.status === "ready" && (
            <>
              <Group title="new" items={state.items.filter((n) => n.unread)} onLeave={() => setOpen(false)} />
              <Group title="earlier" items={state.items.filter((n) => !n.unread)} onLeave={() => setOpen(false)} />
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}

// "new" (since you last opened the list) or "earlier", with a small title.
// Left out when it has nothing in it.
function Group({ title, items, onLeave }: { title: string; items: NotificationItem[]; onLeave: () => void }) {
  if (items.length === 0) return null;
  const isNew = title === "new";
  return (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      <ul className={`${styles.list} ${isNew ? styles.listNew : ""}`}>
        {items.map((n) => (
          <Row key={n.id} item={n} onLeave={onLeave} />
        ))}
      </ul>
    </section>
  );
}

// One notification. onLeave closes the sheet before going to a profile.
function Row({ item, onLeave }: { item: NotificationItem; onLeave: () => void }) {
  const name = item.actor?.displayName || item.actor?.username || "someone";
  const album = item.rating?.albumName ?? "an album";
  const who = item.actor ? (
    <Link href={`/profile/${item.actor.username}`} className={styles.name} onClick={onLeave}>
      {name}
    </Link>
  ) : (
    <span className={styles.name}>{name}</span>
  );

  return (
    <li className={`${styles.row} ${item.unread ? styles.rowNew : ""}`}>
      <Avatar name={name} seed={item.actor?.username ?? name} avatarUrl={item.actor?.avatarUrl} size={36} />
      <div className={styles.text}>
        <p className={styles.line}>
          {who}{" "}
          {item.type === "comment" && <>commented on your rating of <span className={styles.album}>{album}</span></>}
          {item.type === "like" && <>liked your rating of <span className={styles.album}>{album}</span></>}
          {item.type === "follow" && <>started following you</>}{" "}
          <span className={styles.when}>{timeAgo(item.createdAt)}</span>
        </p>
        {item.text && <p className={styles.quote}>{item.text}</p>}
        {item.type === "comment" && item.rating && (
          <CommentsButton ratingId={item.rating.id} about={`you on ${album}`} label="reply" />
        )}
      </div>
      {item.unread && <span className={styles.new} aria-hidden="true" />}
    </li>
  );
}
