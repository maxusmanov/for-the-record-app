import StarRating from "../components/StarRating";
import RatingActions from "../components/RatingActions";
import type { Rating } from "@/lib/types";
import styles from "./profile.module.css";

// Written reviews, each with a "view comments" button. The comments open in
// a sheet instead of being shown on the page, so they don't take up room.
export default function ReviewList({ reviews, author }: { reviews: Rating[]; author: string }) {
  return (
    <ul className={styles.list}>
      {reviews.map((r) => (
        <li key={r.spotifyAlbumId} className={styles.review}>
          <div className={styles.reviewTop}>
            <p className={styles.albumName}>{r.albumName}</p>
            <StarRating value={r.rating} />
          </div>
          <p className={styles.albumArtist}>{r.artistName}</p>
          <p className={styles.reviewText}>{r.review}</p>
          <RatingActions ratingId={r.id} about={`${author} on ${r.albumName}`} commentsLabel="view comments" />
        </li>
      ))}
    </ul>
  );
}
