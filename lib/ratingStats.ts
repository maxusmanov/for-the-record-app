import type { Rating } from "./types";

export type GenreCount = { genre: string; count: number };

// How many rated albums each genre has, most first (ties by name).
// Ratings without genres (older ones, or albums found by search) are left out.
export function genreCounts(ratings: Rating[]): GenreCount[] {
  const counts = new Map<string, number>();
  for (const r of ratings) {
    // an album listed under the same genre twice still counts once
    for (const genre of new Set(r.genres ?? [])) {
      counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));
}
