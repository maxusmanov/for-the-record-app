import styles from "../home.module.css";

type DataTagProps = {
  // real: from the backend or a live chart
  // mock: the user's own ratings saved in this browser (see lib/ratings.ts)
  // sample: made up, there is no backend for it yet
  kind: "real" | "mock" | "sample";
  children: string;
};

// A small label so it's obvious on the page where each section's data comes from.
export default function DataTag({ kind, children }: DataTagProps) {
  return <p className={`${styles.tag} ${styles[kind]}`}>{children}</p>;
}
