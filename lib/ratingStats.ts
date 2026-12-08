import type { Rating } from "./types";

export type GenreCount = { genre: string; count: number };

// Apple splits electronic music into lots of small genres. They're shown as
// one "Electronic" group instead, so the genre chips don't fill up with
// near-duplicates. Add a name here to fold it in too.
const ELECTRONIC = "Electronic";
const FOLDED: Record<string, string> = Object.fromEntries(
  [
    "Dance",
    "Electronic",
    "Electronica",
    "Trance",
    "House",
    "Techno",
    "Dubstep",
    "Drum & Bass",
    "Jungle/Drum'n'bass",
    "Breakbeat",
    "Hardcore",
    "Downtempo",
    "IDM/Experimental",
    "Electro",
    "Ambient",
  ].map((name) => [name.toLowerCase(), ELECTRONIC]),
);

// A rating's genres as they're shown: grouped as above, no repeats.
export function displayGenres(genres: string[] | null | undefined): string[] {
  return [...new Set((genres ?? []).map((g) => FOLDED[g.toLowerCase()] ?? g))];
}

// How many rated albums each genre has, most first (ties by name).
// Ratings without genres (older ones, or albums found by search) are left out.
export function genreCounts(ratings: Rating[]): GenreCount[] {
  const counts = new Map<string, number>();
  for (const r of ratings) {
    // an album listed as both Dance and Trance still counts once (Electronic)
    for (const genre of displayGenres(r.genres)) {
      counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));
}
