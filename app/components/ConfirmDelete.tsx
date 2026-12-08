"use client";

import { useState } from "react";
import styles from "./ConfirmDelete.module.css";

type ConfirmDeleteProps = {
  // the button text, like "delete review"
  label: string;
  // what will be lost, shown when asking "sure?"
  warning: string;
  onConfirm: () => void;
};

// A small "delete" button that asks first, right where it is, so nothing
// is deleted by a stray tap.
export default function ConfirmDelete({ label, warning, onConfirm }: ConfirmDeleteProps) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" className={styles.delete} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }

  return (
    <div className={styles.ask} role="group" aria-label={label}>
      <span className={styles.warning}>{warning}</span>
      <button
        type="button"
        className={styles.yes}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        delete
      </button>
      <button type="button" className={styles.no} onClick={() => setAsking(false)} autoFocus>
        cancel
      </button>
    </div>
  );
}
