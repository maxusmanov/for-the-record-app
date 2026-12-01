"use client";

import { logout } from "../auth/actions";
import BottomNav from "../components/BottomNav";
import Button from "../components/Button";
import PageTransition from "../components/PageTransition";
import { useRatings } from "@/lib/useRatings";
import type { Album } from "@/lib/types";
import Greeting from "./sections/Greeting";
import ListenCard from "./sections/ListenCard";
import FeaturedReviews from "./sections/FeaturedReviews";
import Friends from "./sections/Friends";
import styles from "./home.module.css";

type HomeViewProps = {
  // all of these come from the server (see page.tsx)
  userId: string;
  name: string;
  username: string | null;
  trending: Album[];
};

export default function HomeView({ userId, name, username, trending }: HomeViewProps) {
  // loaded once here and handed to the sections that need it
  const { ratings, status } = useRatings();

  // Each section is its own component, so add, remove or reorder them here.
  const sections = [
    <Greeting key="greeting" name={name} username={username} ratings={ratings} />,
    <ListenCard key="listen" albums={trending} ratings={ratings} />,
    <FeaturedReviews key="reviews" userId={userId} ratings={ratings} status={status} />,
    <Friends key="friends" />,
  ];

  return (
    <PageTransition>
      <main className={styles.main}>
        {sections}

        <form action={logout} className={styles.logout}>
          <Button variant="secondary">log out</Button>
        </form>
      </main>
      <BottomNav active="home" />
    </PageTransition>
  );
}
