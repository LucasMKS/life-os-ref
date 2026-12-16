"use client";

import { useQuery } from "@tanstack/react-query";
import { Film, Award, Tv } from "lucide-react";
import { StatCard } from "@/components/ui/page-shell";
import type { useEpisodeQueue } from "./use-episode-queue";
import { watchlistMoviesApi } from "@/lib/media-api";

export function MediaStatsStrip({ queue }: { queue: ReturnType<typeof useEpisodeQueue> }) {
  const unavailable = queue.isLoading || queue.unavailable;
  const { data: movies, isLoading: loadingMovies } = useQuery({
    queryKey: ["media-watchlist-movies-count"],
    queryFn: watchlistMoviesApi.getWatchlistMovies,
    staleTime: 1000 * 60 * 5,
  });

  return (
    <div className="os-summary os-media-summary">
      <StatCard label="Episódios Assistidos" value={unavailable ? "—" : queue.watchedEpisodes}
        icon={<Tv size={16} />} />
      <StatCard label="Séries em Dia" value={unavailable ? "—" : queue.upToDateShows.length}
        icon={<Award size={16} className="text-emerald-400" />} />
      <StatCard label="Filmes na Watchlist" value={loadingMovies || !Array.isArray(movies) ? "—" : movies.length}
        icon={<Film size={16} />} />
    </div>
  );
}
