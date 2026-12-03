"use client";

import { useState } from "react";
import StarRating from "./StarRating";
import { placeholderGradient } from "./placeholderGradient";
import AlbumSheet from "../discover/AlbumSheet";
import { compareRanked } from "@/lib/ranking";
import type { Album, Rating } from "@/lib/types";
import styles from "./TopFive.module.css";

const COUNT = 5;

type TopFiveProps = {
  ratings: Rating[];
  // "your top 5s" or "their top 5s"
  title: string;
  // the viewer's own stars for an album, shown in the album details
  ratingOf?: (spotifyAlbumId: string) => number;
};

// The 5 best and 5 worst albums in someone's ranking (stars first, then
// their "which did you like more?" order). Tapping one opens its details.
export default function TopFive({ ratings, title, ratingOf }: TopFiveProps) {
  const [side, setSide] = useState<"best" | "worst">("best");
  const [selected, setSelected] = useState<Album | null>(null);

  if (ratings.length === 0) return null;

  const ordered = [...ratings].sort(compareRanked);
  // the worst list only makes sense once it doesn't repeat the best one
  const hasWorst = ordered.length > COUNT;
  const showing = side === "worst" && hasWorst ? "worst" : "best";
  const list =
    showing === "best"
      ? ordered.slice(0, COUNT).map((r, i) => ({ r, place: i + 1 }))
      : ordered
          .slice(-COUNT)
          .reverse()
          .map((r, i) => ({ r, place: ordered.length - i }));

  return (
    <section className={styles.section}>
      <div className={styles.top}>
        <h2 className={styles.heading}>{title}</h2>
        <div className={styles.toggle} role="group" aria-label="which end of the ranking">
          {(["best", "worst"] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={`${styles.toggleButton} ${showing === s ? styles.toggleActive : ""}`}
              aria-pressed={showing === s}
              disabled={s === "worst" && !hasWorst}
              onClick={() => setSide(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <ol className={styles.list}>
        {list.map(({ r, place }) => (
          <li key={r.spotifyAlbumId}>
            <button type="button" className={styles.row} onClick={() => setSelected(toAlbum(r))}>
              <span className={styles.place}>{place}</span>
              <span className={styles.cover} style={{ background: placeholderGradient(r.spotifyAlbumId) }}>
                {r.coverUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.coverUrl} alt="" className={styles.coverImage} />
                )}
              </span>
              <span className={styles.info}>
                <span className={styles.title}>{r.albumName}</span>
                <span className={styles.artist}>{r.artistName}</span>
              </span>
              <StarRating value={r.rating} />
            </button>
          </li>
        ))}
      </ol>
      {!hasWorst && <p className={styles.hint}>rate more than {COUNT} albums to see the worst 5</p>}

      <AlbumSheet
        album={selected}
        userRating={selected && ratingOf ? ratingOf(selected.id) : 0}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}

// A rating holds enough to show the album details and link to the rate page.
function toAlbum(r: Rating): Album {
  return {
    id: r.spotifyAlbumId,
    title: r.albumName,
    artist: r.artistName,
    year: r.releaseYear ? Number(r.releaseYear) : undefined,
    coverUrl: r.coverUrl ?? undefined,
    genres: r.genres,
    source: "spotify",
  };
}
