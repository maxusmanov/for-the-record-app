import type { Album } from "@/lib/types";

// SAMPLE DATA, NOT REAL.
// There is no follows table or friends endpoint yet, so these friends, their
// ratings and the album averages are made up. Replace this file with a real
// fetch once the backend has friends.

export type FriendRating = {
  id: string;
  name: string;
  username: string;
  // the album has no Spotify id, so the rate page searches for it by name
  album: Album;
  rating: number;
  // what everyone gave the album on average, out of 5
  average: number;
  review?: string;
  when: string;
};

export const sampleFriends: FriendRating[] = [
  {
    id: "sample-1",
    name: "maya",
    username: "mayalistens",
    album: { id: "sample-album-1", title: "Blonde", artist: "Frank Ocean", year: 2016 },
    rating: 2,
    average: 4.6,
    review: "pretty, but it never goes anywhere for me",
    when: "2h ago",
  },
  {
    id: "sample-2",
    name: "jordan",
    username: "jdubs",
    album: { id: "sample-album-2", title: "In Rainbows", artist: "Radiohead", year: 2007 },
    rating: 5,
    average: 4.5,
    when: "yesterday",
  },
  {
    id: "sample-3",
    name: "priya",
    username: "priyaplays",
    album: { id: "sample-album-3", title: "Chromakopia", artist: "Tyler, The Creator", year: 2024 },
    rating: 5,
    average: 2.9,
    review: "his best one, and i will die on this hill",
    when: "3d ago",
  },
];
