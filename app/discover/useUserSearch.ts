import { useEffect, useState } from "react";
import type { SearchStatus } from "./useAlbumSearch";

// One person from GET /api/users/search
export type UserResult = {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

// Searches people by username as the user types (when the search starts
// with @). Works like useAlbumSearch: waits for a pause in typing first.
export function useUserSearch(query: string) {
  const [users, setUsers] = useState<UserResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");

  useEffect(() => {
    const q = query.trim().replace(/^@+/, "");
    if (!q) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("loading");
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("search failed");
        const data: { users?: UserResult[] } = await res.json();
        setUsers(data.users ?? []);
        setStatus("done");
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setStatus("error");
      }
    }, 300);

    // the query changed again: cancel the old timer and request
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return { users, status };
}
