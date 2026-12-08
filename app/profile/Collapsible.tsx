import type { ReactNode } from "react";
import styles from "./profile.module.css";

type CollapsibleProps = {
  title: string;
  // shown next to the title, so you know what's inside while it's closed
  count?: number;
  children: ReactNode;
};

// A profile section you can open and close by tapping its title. Closed at
// first, so long lists don't push everything else down. Uses the browser's
// own <details>, which works with the keyboard and screen readers as is.
export default function Collapsible({ title, count, children }: CollapsibleProps) {
  return (
    <details className={`${styles.section} ${styles.collapsible}`}>
      <summary className={styles.summary}>
        <h2 className={styles.heading}>
          {title}
          {count !== undefined && <span className={styles.count}>{count}</span>}
        </h2>
        <span className={styles.chevron} aria-hidden="true" />
      </summary>
      <div className={styles.collapsibleBody}>{children}</div>
    </details>
  );
}
