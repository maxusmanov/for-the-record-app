// Finds an album's genre with Apple's free music search (no key needed).
// Albums found through Spotify come without genres (Spotify stopped sending
// them), so without this only albums rated from the Apple chart had genres,
// and the genre filters on the home page stayed empty.
// Apple's names match the chart's ("Pop", "Hip-Hop/Rap", ...).

// Apple allows roughly 20 searches a minute, so callers look up a few at a time.
const TIMEOUT_MS = 3000;

// lowercase, without "(Deluxe)", "[Remastered]", " - Single" and punctuation
function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/\s*[([].*?[)\]]/g, "")
    .replace(/\s+-\s+(single|ep)$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

type AppleAlbum = { collectionName: string; artistName: string; primaryGenreName: string };

// The genre of this album, as a list like ["Pop"]. Empty when Apple has
// nothing that matches. null when the search itself failed (try again later).
export async function lookUpGenres(albumName: string, artistName: string): Promise<string[] | null> {
  const album = normalize(albumName);
  const artist = normalize(artistName);
  if (!album || !artist) return [];

  let results: AppleAlbum[];
  try {
    const params = new URLSearchParams({ term: `${artistName} ${albumName}`, entity: "album", limit: "25" });
    const res = await fetch(`https://itunes.apple.com/search?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    results = (await res.json()).results ?? [];
  } catch {
    return null;
  }

  // only albums by this artist ("Charli xcx & Lorde" counts as Charli xcx)
  const byArtist = results.filter((r) => {
    const name = normalize(r.artistName ?? "");
    return name.includes(artist) || artist.includes(name);
  });

  // the album itself, if Apple has it under the same name
  const same = byArtist.find((r) => normalize(r.collectionName ?? "") === album);
  if (same?.primaryGenreName) return [same.primaryGenreName];

  // otherwise the genre this artist's albums have most often
  const counts = new Map<string, number>();
  for (const r of byArtist) {
    if (r.primaryGenreName) counts.set(r.primaryGenreName, (counts.get(r.primaryGenreName) ?? 0) + 1);
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  return best ? [best[0]] : [];
}
