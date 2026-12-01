import type { Rating } from "./types";

// Beli-style ranking: after picking stars, the user answers a few
// "which did you like more?" questions. Each answer halves the list, like
// guessing a number, so placing an album among 64 others takes about 6 taps.
//
// Albums are only compared with albums that have the same stars, so a
// 4-star album can never end up above a 5-star one.
// Each rating gets a rankPosition number: higher means liked more.

// Best first: more stars first, then higher rankPosition. Albums that were
// never ranked come after the ranked ones with the same stars, newest first.
export function compareRanked(a: Rating, b: Rating): number {
  if (a.rating !== b.rating) return b.rating - a.rating;
  const pa = a.rankPosition ?? null;
  const pb = b.rankPosition ?? null;
  if (pa !== null && pb !== null && pa !== pb) return pb - pa;
  if (pa !== null && pb === null) return -1;
  if (pa === null && pb !== null) return 1;
  return b.ratedAt.localeCompare(a.ratedAt);
}

// The ranked albums a new album with these stars is compared against,
// best first. The album being rated is left out.
export function rankedPeers(ratings: Rating[], stars: number, spotifyAlbumId: string): Rating[] {
  return ratings
    .filter((r) => r.rating === stars && r.spotifyAlbumId !== spotifyAlbumId && r.rankPosition != null)
    .sort(compareRanked);
}

// The rankPosition for an album placed at `index` in a best-first list:
// halfway between its neighbours, or one past the end.
export function positionAt(peers: Rating[], index: number): number {
  const above = peers[index - 1]?.rankPosition;
  const below = peers[index]?.rankPosition;
  if (above != null && below != null) return (above + below) / 2;
  if (below != null) return below + 1;
  if (above != null) return above - 1;
  return 0;
}

// About how many questions placing an album among `count` others takes.
export function questionsFor(count: number): number {
  return count === 0 ? 0 : Math.ceil(Math.log2(count + 1));
}

// One step of the questions: the range of places still possible.
// The album goes at `low` once low === high.
export type Search = { low: number; high: number };

export function startSearch(count: number): Search {
  return { low: 0, high: count };
}

// The album to ask about next, or null when the place is found.
export function nextIndex(search: Search): number | null {
  return search.low < search.high ? Math.floor((search.low + search.high) / 2) : null;
}

// Narrows the range after an answer.
// "new" = the new album was better, "old" = the other one was,
// "tie" = too close to call, so it goes right after that album.
export function answer(search: Search, choice: "new" | "old" | "tie"): Search {
  const mid = nextIndex(search);
  if (mid === null) return search;
  if (choice === "new") return { low: search.low, high: mid };
  if (choice === "old") return { low: mid + 1, high: search.high };
  return { low: mid + 1, high: mid + 1 };
}
