"use client";

import { useEffect, useState } from "react";
import { FaMedal } from "react-icons/fa6";
import { apiFetch } from "@/lib/api";

type LeaderboardEntry = {
  user: { id: string; fullName: string; username: string; avatarUrl?: string | null };
  count: number;
};

type WeeklyLeaderboard = {
  posters: LeaderboardEntry[];
  commenters: LeaderboardEntry[];
};

let leaderboardCache: WeeklyLeaderboard | null = null;
let leaderboardPromise: Promise<WeeklyLeaderboard> | null = null;

function loadLeaderboard() {
  if (leaderboardCache) return Promise.resolve(leaderboardCache);
  leaderboardPromise ??= apiFetch<WeeklyLeaderboard>("/leaderboard/weekly").then((data) => {
    leaderboardCache = data;
    return data;
  });
  return leaderboardPromise;
}

const medalColors = ["text-amber-500", "text-zinc-400", "text-orange-700"];
const medalNames = ["Gold", "Silver", "Bronze"];

export default function UserWeeklyMedals({ userId }: { userId: string }) {
  const [leaderboard, setLeaderboard] = useState<WeeklyLeaderboard | null>(leaderboardCache);

  useEffect(() => {
    let cancelled = false;
    loadLeaderboard()
      .then((data) => {
        if (!cancelled) setLeaderboard(data);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!leaderboard) return null;

  const posterRank = leaderboard.posters.findIndex((entry) => entry.user.id === userId);
  const commenterRank = leaderboard.commenters.findIndex((entry) => entry.user.id === userId);

  return (
    <span className="inline-flex items-center gap-1">
      <Medal rank={posterRank} ribbon="bg-red-500" label="top poster" />
      <Medal rank={commenterRank} ribbon="bg-blue-500" label="top commenter" />
    </span>
  );
}

function Medal({ rank, ribbon, label }: { rank: number; ribbon: string; label: string }) {
  if (rank < 0 || rank > 2) return null;

  return (
    <span
      className="relative inline-flex h-5 w-5 items-center justify-center"
      title={`${medalNames[rank]} ${label} this week`}
      aria-label={`${medalNames[rank]} ${label} this week`}
    >
      <span className={`absolute bottom-0 h-2.5 w-1 -rotate-12 rounded-sm ${ribbon}`} />
      <span className={`absolute bottom-0 h-2.5 w-1 rotate-12 rounded-sm ${ribbon}`} />
      <FaMedal aria-hidden="true" className={`relative text-sm ${medalColors[rank]}`} />
    </span>
  );
}
