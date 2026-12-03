"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AVATAR_BUCKET, squareJpeg } from "@/lib/avatar";
import { placeholderGradient } from "../components/placeholderGradient";
import { AvatarImage } from "./ProfileTop";
import styles from "./profile.module.css";

type AvatarEditorProps = {
  name: string;
  username: string | null;
  initialUrl: string | null;
};

// Your picture on your profile. Tap it to pick a new one from your phone.
// (No separate button: the picture itself is the button.)
export default function AvatarEditor({ name, username, initialUrl }: AvatarEditorProps) {
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // the hidden "choose a file" box; the picture button opens it
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("not logged in");

      // 1. shrink it and send it to your folder in the avatars bucket
      const picture = await squareJpeg(file);
      const path = `${data.user.id}/${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, picture, { contentType: "image/jpeg" });
      if (uploadError) {
        // no bucket yet = the migration hasn't been run
        setError(/bucket/i.test(uploadError.message) ? "pictures aren't set up yet" : "could not upload, try again");
        return;
      }

      // 2. make it the picture on your profile
      const res = await fetch("/api/profile/avatar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.code === "AVATAR_NOT_READY" ? "pictures aren't set up yet" : "could not save, try again");
        return;
      }
      setUrl(body.avatarUrl);
    } catch {
      setError("could not use that picture, try another");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* the "+" sits outside the circle, so it can't go inside the button */}
      <div className={styles.avatarWrap}>
        <button
          type="button"
          className={`${styles.avatar} ${styles.avatarButton}`}
          style={{ background: placeholderGradient(username ?? name) }}
          onClick={() => input.current?.click()}
          disabled={busy}
          aria-label={url ? "change profile picture" : "add profile picture"}
        >
          <AvatarImage name={name} avatarUrl={url} />
          {busy && <span className={styles.avatarBusy} aria-hidden="true" />}
        </button>
        {!url && !busy && <span className={styles.avatarPlus} aria-hidden="true" />}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          // clear it, so picking the same file again still counts
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      {error && (
        <p className={styles.bioError} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
