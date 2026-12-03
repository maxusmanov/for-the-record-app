import BottomNav from "./BottomNav";
import styles from "./PageLoading.module.css";

// Shown while a page waits for its data (the charts can take a few seconds),
// so the screen is never just black.
export default function PageLoading({ active }: { active: string }) {
  return (
    <>
      <main className={styles.main} aria-busy="true">
        <p className={styles.text} role="status">loading…</p>
      </main>
      <BottomNav active={active} />
    </>
  );
}
