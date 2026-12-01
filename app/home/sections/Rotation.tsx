import Link from "next/link";
import { placeholderGradient } from "../../components/placeholderGradient";
import { rateHref } from "@/lib/ratings";
import type { Rating } from "@/lib/types";
import styles from "../home.module.css";

type RotationProps = {
  ratings: Rating[];
};

// Brings back the album the user rated longest ago, to see if they'd change it.
export default function Rotation({ ratings }: RotationProps) {
  const oldest = ratings.reduce<Rating | null>(
    (old, r) => (!old || r.ratedAt < old.ratedAt ? r : old),
    null,
  );
  if (!oldest) return null;

  // a rating is always a Spotify album, so the rate page can open it directly
  const href = rateHref({
    id: oldest.spotifyAlbumId,
    title: oldest.albumName,
    artist: oldest.artistName,
    year: Number(oldest.releaseYear) || undefined,
    coverUrl: oldest.coverUrl ?? undefined,
    genres: oldest.genres,
    source: "spotify",
  });

  return (
    <section className={styles.section}>
      <article className={styles.rotation}>
        <div className={styles.thumb} style={{ background: placeholderGradient(oldest.spotifyAlbumId) }}>
          {oldest.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={oldest.coverUrl} alt="" className={styles.thumbImage} />
          )}
        </div>
        <div className={styles.info}>
          <p className={styles.eyebrow}>back in your rotation</p>
          <p className={styles.rotationText}>still feel the same about {oldest.albumName}?</p>
        </div>
        <Link
          href={href}
          transitionTypes={["nav-forward"]}
          className={styles.plus}
          aria-label={`rate ${oldest.albumName} again`}
        >
          +
        </Link>
      </article>
    </section>
  );
}
