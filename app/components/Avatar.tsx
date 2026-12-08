import { placeholderGradient } from "./placeholderGradient";
import styles from "./Avatar.module.css";

type AvatarProps = {
  // used for the fallback letter
  name: string;
  // picks the fallback gradient, so the same person always gets the same one
  seed: string;
  avatarUrl: string | null | undefined;
  // width and height in px
  size?: number;
};

// A small round profile picture. Without a picture it shows the first
// letter of the name on a gradient.
export default function Avatar({ name, seed, avatarUrl, size = 28 }: AvatarProps) {
  return (
    <span
      className={styles.avatar}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.46), background: placeholderGradient(seed) }}
      aria-hidden="true"
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt="" className={styles.image} />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
}
