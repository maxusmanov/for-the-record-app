"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import SearchBar from "../components/SearchBar";
import AlbumCard from "../components/AlbumCard";
import ArtistCard from "../components/ArtistCard";
import BottomNav from "../components/BottomNav";
import PageTransition from "../components/PageTransition";
import type { Album, Artist } from "@/lib/types";
import AlbumSheet from "./AlbumSheet";
import FollowingFeed from "./FollowingFeed";
import NotificationBell from "../components/NotificationBell";
import { useAlbumSearch } from "./useAlbumSearch";
import { useUserSearch, type UserResult } from "./useUserSearch";
import { placeholderGradient } from "../components/placeholderGradient";
import { useRatings } from "@/lib/useRatings";
import styles from "./page.module.css";

type DiscoverProps = {
  // both come from the server (see page.tsx)
  // still loading when the page first shows, see TrendingAlbums below
  albums: Promise<Album[]>;
  artists: Promise<Artist[]>;
};

export default function Discover({ albums, artists }: DiscoverProps) {
  // which tab is showing: your friends' ratings, or search + trending
  const [tab, setTab] = useState<"following" | "discover">("discover");
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  // starting with @ searches people instead of albums ("@frank" finds the
  // user frank, not Frank Ocean)
  const peopleMode = query.trim().startsWith("@");
  const { albums: results, status } = useAlbumSearch(peopleMode ? "" : query);
  const { users, status: userStatus } = useUserSearch(peopleMode ? query : "");
  // the album whose details are open in the sheet
  const [selected, setSelected] = useState<Album | null>(null);
  // used to show "you rated it" in the sheet
  const { ratingOf } = useRatings();

  return (
    <PageTransition>
      <main className={styles.main}>
        <header className={styles.header}>
          <h1 className={styles.title}>for the record</h1>
          <NotificationBell />
        </header>

        <div className={styles.tabs} role="tablist" aria-label="feeds">
          {(["following", "discover"] as const).map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              className={`${styles.tab} ${tab === name ? styles.activeTab : ""}`}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </div>

        {tab === "following" ? (
          <FollowingFeed
            onFindPeople={() => {
              setTab("discover");
              setQuery("@");
            }}
          />
        ) : (
          <>
            <SearchBar value={query} onChange={setQuery} placeholder="search albums, or @ for people" />
            {peopleMode ? (
              <PeopleResults query={query} users={users} status={userStatus} />
            ) : searching ? (
              // typing: show Spotify results
              <section className={styles.section} aria-live="polite">
                {status === "loading" && results.length === 0 && (
                  <p className={styles.message}>searching…</p>
                )}
                {status === "error" && (
                  <div className={styles.empty} role="alert">
                    <p className={styles.emptyTitle}>could not load results</p>
                    <p className={styles.emptyHint}>check your connection and try again</p>
                  </div>
                )}
                {status === "done" && results.length === 0 && (
                  <div className={styles.empty} role="status">
                    <p className={styles.emptyTitle}>nothing matches “{query.trim()}”</p>
                    <p className={styles.emptyHint}>try another album or artist</p>
                  </div>
                )}
                {status !== "error" && results.length > 0 && (
                  <div className={styles.grid}>
                    {results.map((album) => (
                      <AlbumCard key={album.id} album={album} onSelect={setSelected} />
                    ))}
                  </div>
                )}
              </section>
            ) : (
              // not typing: show what's popular on Apple Music right now
              <>
                <Suspense fallback={<RowLoading title="trending albums" />}>
                  <TrendingAlbums albums={albums} onSelect={setSelected} />
                </Suspense>
                <Suspense fallback={<RowLoading title="trending artists" />}>
                  <TrendingArtists artists={artists} />
                </Suspense>
              </>
            )}
          </>
        )}
      </main>
      <AlbumSheet
        album={selected}
        // only Spotify albums can have a rating
        userRating={selected?.source === "spotify" ? ratingOf(selected.id) : 0}
        onClose={() => setSelected(null)}
      />
      <BottomNav active="search" />
    </PageTransition>
  );
}

// The rows below wait for their chart with use(): until it arrives, the
// Suspense around them shows RowLoading instead.
function TrendingAlbums({ albums, onSelect }: { albums: Promise<Album[]>; onSelect: (album: Album) => void }) {
  const list = use(albums);
  if (list.length === 0) return null;
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>trending albums</h2>
      <div className={styles.row}>
        {list.map((album) => (
          <AlbumCard key={album.id} album={album} onSelect={onSelect} />
        ))}
      </div>
    </section>
  );
}

function TrendingArtists({ artists }: { artists: Promise<Artist[]> }) {
  const list = use(artists);
  if (list.length === 0) return null;
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>trending artists</h2>
      <div className={styles.row}>
        {list.map((artist) => (
          <ArtistCard key={artist.id} artist={artist} />
        ))}
      </div>
    </section>
  );
}

function RowLoading({ title }: { title: string }) {
  return (
    <section className={styles.section} aria-busy="true">
      <h2 className={styles.heading}>{title}</h2>
      <p className={styles.message}>loading…</p>
    </section>
  );
}

// Search results for people (the search starts with @).
function PeopleResults({
  query,
  users,
  status,
}: {
  query: string;
  users: UserResult[];
  status: ReturnType<typeof useUserSearch>["status"];
}) {
  const name = query.trim().replace(/^@+/, "");

  if (!name) {
    return <p className={styles.message}>type a username to find people</p>;
  }

  return (
    <section className={styles.section} aria-live="polite">
      {status === "loading" && users.length === 0 && <p className={styles.message}>searching…</p>}
      {status === "error" && (
        <div className={styles.empty} role="alert">
          <p className={styles.emptyTitle}>could not load people</p>
          <p className={styles.emptyHint}>check your connection and try again</p>
        </div>
      )}
      {status === "done" && users.length === 0 && (
        <div className={styles.empty} role="status">
          <p className={styles.emptyTitle}>no one called @{name}</p>
          <p className={styles.emptyHint}>check the spelling of their username</p>
        </div>
      )}
      {status !== "error" && users.length > 0 && (
        <ul className={styles.people}>
          {users.map((u) => (
            <li key={u.username}>
              <Link href={`/profile/${u.username}`} transitionTypes={["nav-forward"]} className={styles.person}>
                <span className={styles.personAvatar} style={{ background: placeholderGradient(u.username) }}>
                  {u.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={u.avatarUrl} alt="" className={styles.personImage} />
                  ) : (
                    <span aria-hidden="true">{(u.displayName || u.username).charAt(0).toUpperCase()}</span>
                  )}
                </span>
                <span className={styles.personText}>
                  <span className={styles.personName}>{u.displayName || u.username}</span>
                  <span className={styles.personHandle}>@{u.username}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
