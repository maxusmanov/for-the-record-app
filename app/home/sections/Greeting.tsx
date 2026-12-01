"use client";

import { useState } from "react";
import { USE_MOCK } from "@/lib/ratings";
import type { Rating } from "@/lib/types";
import DataTag from "./DataTag";
import styles from "../home.module.css";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

type GreetingProps = {
  // the display name from the profiles table
  name: string;
  username: string | null;
  ratings: Rating[];
};

export default function Greeting({ name, username, ratings }: GreetingProps) {
  // read the clock once, so the count doesn't shift between renders
  const [now] = useState(() => Date.now());
  const average = ratings.length
    ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
    : null;
  // the last 7 days, not the calendar week
  const weekAgo = now - WEEK_MS;
  const thisWeek = ratings.filter((r) => Date.parse(r.ratedAt) >= weekAgo).length;

  const stats = [
    { label: "albums rated", value: String(ratings.length) },
    { label: "average rating", value: average === null ? "–" : `${average.toFixed(1)} ★` },
    { label: "this week", value: String(thisWeek) },
  ];

  return (
    <section>
      <h1 className={styles.title}>hi, {name}</h1>
      {username && <p className={styles.username}>@{username}</p>}

      <dl className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <dt className={styles.statLabel}>{stat.label}</dt>
            <dd className={styles.statValue}>{stat.value}</dd>
          </div>
        ))}
      </dl>
      {USE_MOCK && <DataTag kind="mock">stats use mock ratings saved in this browser</DataTag>}
    </section>
  );
}
