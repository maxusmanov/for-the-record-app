import StarRating from "../components/StarRating";
import RatingActions from "../components/RatingActions";
import ConfirmDelete from "../components/ConfirmDelete";
import type { Rating } from "@/lib/types";
import styles from "./profile.module.css";

// Written reviews, each with a "view comments" button. The comments open in
// a sheet instead of being shown on the page, so they don't take up room.
// onDelete: only on your own profile, removes the review (the stars stay).
export default function ReviewList({
  reviews,
  author,
  onDelete,
}: {
  reviews: Rating[];
  author: string;
  onDelete?: (r: Rating) => void;
}) {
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
          {onDelete && (
            <ConfirmDelete
              label="delete review"
              warning="delete this review? your stars stay."
              onConfirm={() => onDelete(r)}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
