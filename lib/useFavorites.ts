"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Like on Letterboxd, a profile shows up to four favorite albums.
export const MAX_FAVORITES = 4;

// There is no favorites table or endpoint yet, so the picks are kept in this
// browser only. When the backend has one, load and save here instead.
// Each account gets its own key, so two accounts on one browser don't share picks.
const OLD_KEY = "ftr-mock-favorites";
const keyFor = (username: string | null) => (username ? `${OLD_KEY}:${username}` : OLD_KEY);

function read(key: string): string[] | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

// The Spotify ids of the favorite albums, in the order they were picked.
// ratedIds: the albums you have rated (favorites are picked from those).
// Picks that aren't rated anymore are dropped.
export function useFavorites(username: string | null, ratedIds: string[]) {
  const key = keyFor(username);
  const [saved, setSaved] = useState<string[]>([]);
  const latest = useRef<string[]>([]);

  useEffect(() => {
    // read after the first render, because the server has no browser storage.
    // Picks saved before keys were per account are carried over once.
    const loaded = read(key) ?? read(OLD_KEY) ?? [];
    latest.current = loaded;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(loaded);
  }, [key]);

  // only picks that are still rated count (and take up one of the 4 places)
  const ids = saved.filter((id) => ratedIds.includes(id));

  // adds the album, or removes it if it is already a favorite
  const toggle = useCallback((id: string) => {
    const current = latest.current.filter((x) => ratedIds.includes(x));
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : current.length < MAX_FAVORITES
        ? [...current, id]
        : current;
    latest.current = next;
    setSaved(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // storage can be blocked, the pick just won't be remembered
    }
  }, [key, ratedIds]);

  return { ids, toggle };
}
