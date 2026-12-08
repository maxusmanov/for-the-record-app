"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Sheet from "./Sheet";
import Avatar from "./Avatar";
import {
  CommentsNotReady,
  MAX_COMMENT,
  deleteComment,
  fetchComments,
  postComment,
  type Comment,
} from "@/lib/comments";
import { timeAgo } from "@/lib/timeAgo";
import styles from "./Comments.module.css";

type CommentsButtonProps = {
  // the rating or review the comments belong to
  ratingId: string;
  // what the comments are about, like "Noa on BRAT"
  about: string;
  label?: string;
};

// A small "comments" button that opens the comments in a sheet, so they
// don't take up room on the page.
export function CommentsButton({ ratingId, about, label = "comments" }: CommentsButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={styles.openButton} onClick={() => setOpen(true)}>
        <span className={styles.bubble} aria-hidden="true" />
        {label}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={`comments: ${about}`}>
        <CommentsPanel ratingId={ratingId} about={about} />
      </Sheet>
    </>
  );
}

type Status = "loading" | "ready" | "error" | "not-ready";

// The list plus the box to write one. Only mounted while the sheet is open.
function CommentsPanel({ ratingId, about }: { ratingId: string; about: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchComments(ratingId)
      .then((list) => {
        if (cancelled) return;
        setComments(list);
        setStatus("ready");
      })
      .catch((e) => {
        if (!cancelled) setStatus(e instanceof CommentsNotReady ? "not-ready" : "error");
      });
    return () => {
      cancelled = true;
    };
  }, [ratingId]);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setPosting(true);
    setProblem(null);
    try {
      const comment = await postComment(ratingId, text);
      setComments((list) => [...list, comment]);
      setDraft("");
    } catch {
      setProblem("could not post your comment, try again");
    } finally {
      setPosting(false);
    }
  }

  async function remove(id: string) {
    const before = comments;
    setComments((list) => list.filter((c) => c.id !== id)); // gone straight away
    setProblem(null);
    try {
      await deleteComment(id);
    } catch {
      setComments(before);
      setProblem("could not delete that comment, try again");
    }
  }

  return (
    <div className={styles.panel}>
      <h2 className={styles.title}>comments</h2>
      <p className={styles.about}>{about}</p>

      {status === "loading" && <p className={styles.message}>loading…</p>}
      {status === "error" && <p className={styles.message} role="alert">could not load comments</p>}
      {status === "not-ready" && (
        <p className={styles.message}>comments aren&apos;t switched on yet (the database needs its comments table)</p>
      )}
      {status === "ready" && comments.length === 0 && <p className={styles.message}>no comments yet, say something</p>}

      {comments.length > 0 && (
        <ul className={styles.list}>
          {comments.map((c) => {
            const name = c.author?.displayName || (c.author ? c.author.username : "a listener");
            const avatar = (
              <Avatar name={name} seed={c.author?.username ?? name} avatarUrl={c.author?.avatarUrl} size={26} />
            );
            return (
              <li key={c.id} className={styles.comment}>
                <div className={styles.commentTop}>
                  {/* the picture and name both open their profile */}
                  {c.author ? (
                    <Link href={c.mine ? "/profile" : `/profile/${c.author.username}`} className={styles.author}>
                      {avatar}
                      {name}
                    </Link>
                  ) : (
                    <span className={styles.author}>
                      {avatar}
                      {name}
                    </span>
                  )}
                  <span className={styles.when}>{timeAgo(c.createdAt)}</span>
                  {c.canDelete && (
                    <button type="button" className={styles.delete} onClick={() => remove(c.id)}>
                      delete
                    </button>
                  )}
                </div>
                <p className={styles.body}>{c.body}</p>
              </li>
            );
          })}
        </ul>
      )}

      {problem && <p className={styles.problem} role="alert">{problem}</p>}

      {status === "ready" && (
        <form className={styles.form} onSubmit={post}>
          <input
            className={styles.input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="add a comment…"
            maxLength={MAX_COMMENT}
            aria-label="add a comment"
          />
          <button type="submit" className={styles.send} disabled={posting || !draft.trim()}>
            {posting ? "…" : "post"}
          </button>
        </form>
      )}
    </div>
  );
}
