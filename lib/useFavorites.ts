"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Like on Letterboxd, a profile shows up to four favorite albums.
export const MAX_FAVORITES = 4;

// Favorites used to be kept only in the browser (under these keys). They
// now live on the profile in the database, so other people can see them.
// The browser copy is still used until the database has the column, and
// picks saved there are moved to the profile once.
const OLD_KEY = "ftr-mock-favorites";
const keyFor = (username: string | null) => (username ? `${OLD_KEY}:${username}` : OLD_KEY);

function readLocal(key: string): string[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // storage can be blocked, the pick just won't be remembered
  }
}

async function saveToProfile(ids: string[]) {
  const res = await fetch("/api/profile/favorites", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ albumIds: ids }),
  });
  if (!res.ok) throw new Error("could not save favorites");
}

// Your favorite albums (Spotify ids, in the order picked) and a way to
// change them.
// serverIds: what your profile has saved, or null when the database
//   doesn't have favorites yet (then they're kept in this browser).
// ratedIds: the albums you've rated; picks that aren't rated anymore don't
//   count and are dropped on the next change.
export function useFavorites(username: string | null, ratedIds: string[], serverIds: string[] | null) {
  const key = keyFor(username);
  const onServer = serverIds !== null;
  const [saved, setSaved] = useState<string[]>(serverIds ?? []);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef<string[]>(serverIds ?? []);

  useEffect(() => {
    // read after the first render, because the server has no browser storage
    const local = readLocal(key) ?? readLocal(OLD_KEY) ?? [];
    if (!onServer) {
      latest.current = local;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSaved(local);
      return;
    }
    // Picks from before favorites were saved to the profile: move them
    // over once, if the profile has none yet.
    if ((serverIds ?? []).length === 0 && local.length > 0) {
      const moved = local.slice(0, MAX_FAVORITES);
      latest.current = moved;
      setSaved(moved);
      saveToProfile(moved).catch(() => {});
    }
    // either way the browser copies aren't needed anymore (the shared old
    // one too, so it isn't moved onto another account)
    writeLocal(key, []);
    writeLocal(OLD_KEY, []);
    // only on first load: later changes come from toggle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, onServer]);

  // only picks that are still rated count (and take up one of the 4 places)
  const ids = saved.filter((id) => ratedIds.includes(id));

  // adds the album, or removes it if it is already a favorite
  const toggle = useCallback(
    async (id: string) => {
      const before = latest.current;
      const current = before.filter((x) => ratedIds.includes(x));
      const next = current.includes(id)
        ? current.filter((x) => x !== id)
        : current.length < MAX_FAVORITES
          ? [...current, id]
          : current;
      latest.current = next;
      setSaved(next);
      setSaveFailed(false);

      if (!onServer) {
        writeLocal(key, next);
        return;
      }
      try {
        await saveToProfile(next);
      } catch {
        // put it back the way it was
        latest.current = before;
        setSaved(before);
        setSaveFailed(true);
      }
    },
    [key, ratedIds, onServer],
  );

  return { ids, toggle, saveFailed };
}
