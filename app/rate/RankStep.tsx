"use client";

import { useState } from "react";
import Image from "next/image";
import { placeholderGradient } from "../components/placeholderGradient";
import { answer, nextIndex, positionAt, questionsFor, startSearch, type Search } from "@/lib/ranking";
import type { Album, Rating } from "@/lib/types";
import styles from "./rate.module.css";

type RankStepProps = {
  // the album being rated
  album: Album;
  stars: number;
  // the user's ranked albums with the same stars, best first
  peers: Rating[];
  // called with the album's new rankPosition, or null if the user skipped
  onDone: (rankPosition: number | null) => void;
};

// "Which did you like more?" Each answer halves the albums it could go
// between, so it finds the right place in a few taps.
export default function RankStep({ album, stars, peers, onDone }: RankStepProps) {
  const [search, setSearch] = useState<Search>(() => startSearch(peers.length));
  const [asked, setAsked] = useState(1);

  const index = nextIndex(search);
  // nothing left to ask (the parent moves on in pick())
  if (index === null) return null;
  const other = peers[index];

  function pick(choice: "new" | "old" | "tie") {
    const next = answer(search, choice);
    if (nextIndex(next) === null) {
      onDone(positionAt(peers, next.low));
    } else {
      setSearch(next);
      setAsked(asked + 1);
    }
  }

  return (
    <section className={styles.rank} aria-live="polite">
      <p className={styles.rankEyebrow}>find its place among your {stars}-star albums</p>
      <h2 className={styles.rankQuestion}>which did you like more?</h2>

      <div className={styles.versus}>
        <Choice
          id={album.id}
          title={album.title}
          artist={album.artist}
          coverUrl={album.coverUrl ?? null}
          isNew
          onPick={() => pick("new")}
        />
        <Choice
          id={other.spotifyAlbumId}
          title={other.albumName}
          artist={other.artistName}
          coverUrl={other.coverUrl}
          onPick={() => pick("old")}
        />
      </div>

      <button type="button" className={styles.secondary} onClick={() => pick("tie")}>
        too close to call
      </button>
      <p className={styles.hint}>
        question {asked} of about {questionsFor(peers.length)} ·{" "}
        <button type="button" className={styles.change} onClick={() => onDone(null)}>
          skip ranking
        </button>
      </p>
    </section>
  );
}

type ChoiceProps = {
  id: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  isNew?: boolean;
  onPick: () => void;
};

function Choice({ id, title, artist, coverUrl, isNew, onPick }: ChoiceProps) {
  return (
    <button
      type="button"
      className={`${styles.choice} ${isNew ? styles.choiceNew : ""}`}
      onClick={onPick}
      aria-label={`${title} by ${artist}${isNew ? ", the album you're rating" : ""}`}
    >
      <span className={styles.choiceCover} style={{ background: placeholderGradient(id) }}>
        {coverUrl && <Image src={coverUrl} alt="" fill sizes="150px" className={styles.image} />}
      </span>
      <span className={styles.choiceTitle}>{title}</span>
      <span className={styles.choiceArtist}>{artist}</span>
      {isNew && <span className={styles.choiceTag}>rating now</span>}
    </button>
  );
}
