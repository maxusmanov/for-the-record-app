import { use } from "react";
import Image from "next/image";
import Link from "next/link";
import { placeholderGradient } from "../../components/placeholderGradient";
import { rateHref } from "@/lib/ratings";
import type { Album, Rating } from "@/lib/types";
import styles from "../home.module.css";

type ListenCardProps = {
  // Apple Music's most-played albums, from the server (still loading at first)
  albums: Promise<Album[]>;
  ratings: Rating[];
};

// Suggests one trending album the user hasn't rated yet.
export default function ListenCard({ albums: chart, ratings }: ListenCardProps) {
  // waits here for the chart; the Suspense in HomeView shows nothing meanwhile
  const albums = use(chart);
  // Chart albums have Apple ids and ratings have Spotify ids,
  // so match them by name instead.
  const key = (title: string, artist: string) => `${title}|${artist}`.toLowerCase();
  const rated = new Set(ratings.map((r) => key(r.albumName, r.artistName)));
  const album = albums.find((a) => !rated.has(key(a.title, a.artist)));
  if (!album) return null;

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>have you listened to this?</h2>
      <article className={styles.listen}>
        <div className={styles.listenCover} style={{ background: placeholderGradient(album.id) }}>
          {album.coverUrl && (
            <Image src={album.coverUrl} alt="" fill sizes="96px" className={styles.image} />
          )}
        </div>
        <div className={styles.info}>
          <p className={styles.albumName}>{album.title}</p>
          <p className={styles.albumArtist}>{album.artist}</p>
          {album.year && <p className={styles.meta}>{album.year}</p>}
          {/* chart albums open the rate page with a search for this album */}
          <Link href={rateHref(album)} transitionTypes={["nav-forward"]} className={styles.pill}>
            rate it
          </Link>
        </div>
      </article>
    </section>
  );
}
