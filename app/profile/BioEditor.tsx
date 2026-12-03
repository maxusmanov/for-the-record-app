"use client";

import { useState } from "react";
import { MAX_BIO } from "@/lib/bio";
import styles from "./profile.module.css";

// Your bio under your name. Tap it (or "add a bio") to write or change it.
export default function BioEditor({ initialBio }: { initialBio: string | null }) {
  const [bio, setBio] = useState(initialBio);
  // the text being typed, or null when not editing
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function edit() {
    setDraft(bio ?? "");
    setError(null);
  }

  async function save() {
    if (draft === null) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio: draft }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          body?.error?.code === "BIO_NOT_READY" ? "bios aren't set up yet" : "could not save, try again",
        );
        return;
      }
      setBio(body.bio);
      setDraft(null);
    } catch {
      setError("could not save, try again");
    } finally {
      setSaving(false);
    }
  }

  if (draft === null) {
    return (
      <button type="button" className={bio ? styles.bio : styles.bioEmpty} onClick={edit}>
        {bio ?? "add a bio"}
      </button>
    );
  }

  return (
    <div className={styles.bioEdit}>
      <textarea
        className={styles.bioInput}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="say something about your taste"
        maxLength={MAX_BIO}
        rows={3}
        aria-label="bio"
        autoFocus
      />
      <p className={styles.bioCount}>
        {draft.length} / {MAX_BIO}
      </p>
      {error && (
        <p className={styles.bioError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.bioActions}>
        <button type="button" className={styles.bioCancel} onClick={() => setDraft(null)} disabled={saving}>
          cancel
        </button>
        <button type="button" className={styles.bioSave} onClick={save} disabled={saving}>
          {saving ? "saving…" : "save"}
        </button>
      </div>
    </div>
  );
}
