"use client";

import { Suspense } from "react";
import BottomNav from "../components/BottomNav";
import PageTransition from "../components/PageTransition";
import { useRatings } from "@/lib/useRatings";
import type { Album } from "@/lib/types";
import Greeting from "./sections/Greeting";
import Rotation from "./sections/Rotation";
import ListenCard from "./sections/ListenCard";
import TopFive from "../components/TopFive";
import TopGenres from "./sections/TopGenres";
import TopTen from "./sections/TopTen";
import FeaturedReviews from "./sections/FeaturedReviews";
import Friends from "./sections/Friends";
import styles from "./home.module.css";

type HomeViewProps = {
  // all of these come from the server (see page.tsx)
  name: string;
  username: string | null;
  // Apple's chart, still loading when the page first shows
  trending: Promise<Album[]>;
};

export default function HomeView({ name, username, trending }: HomeViewProps) {
  // loaded once here and handed to the sections that need it
  const { ratings, status, ratingOf } = useRatings();

  // Each section is its own component, so add, remove or reorder them here.
  const sections = [
    <Greeting key="greeting" name={name} username={username} />,
    <Rotation key="rotation" ratings={ratings} />,
    // the card waits for the chart on its own, the rest of the page doesn't
    <Suspense key="listen" fallback={null}>
      <ListenCard albums={trending} ratings={ratings} />
    </Suspense>,
    // the star breakdown ("your ratings") now lives on the profile
    <TopFive key="top5" ratings={ratings} title="your top 5s" ratingOf={ratingOf} />,
    <TopGenres key="genres" ratings={ratings} />,
    <TopTen key="top" ratings={ratings} />,
    <FeaturedReviews key="reviews" ratings={ratings} status={status} />,
    <Friends key="friends" />,
  ];

  return (
    <PageTransition>
      <main className={styles.main}>{sections}</main>
      <BottomNav active="home" />
    </PageTransition>
  );
}
