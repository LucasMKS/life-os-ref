"use client";

import { useQuery } from "@tanstack/react-query";
import { Film, Sparkles, Tv } from "lucide-react";
import { StatCard } from "@/components/ui/page-shell";
import { radarApi } from "@/lib/api";
import { watchlistMoviesApi } from "@/lib/media-api";

type MediaOverview = {
  releasesThisWeek: number;
  totalUpcoming: number;
};

export function MediaStatsStrip({ seriesCount }: { seriesCount: number | null }) {
  const { data: movies, isLoading: loadingMovies } = useQuery({
    queryKey: ["media-watchlist-movies-count"],
    queryFn: watchlistMoviesApi.getWatchlistMovies,
    staleTime: 1000 * 60 * 5,
  });

  const { data: overview, isLoading: loadingOverview } = useQuery<MediaOverview>({
    queryKey: ["media-overview"],
    queryFn: radarApi.getMediaOverview,
    staleTime: 1000 * 60 * 10,
  });

  const movieCount = Array.isArray(movies) ? movies.length : "—";
  const releasesCount = overview?.releasesThisWeek ?? "—";

  return (
    <div className="os-summary os-media-summary">
      <StatCard
        label="Filmes na lista"
        value={loadingMovies ? "—" : movieCount}
        icon={<Film className="w-4 h-4 text-zinc-400" />}
      />
      <StatCard
        label="Séries em curso"
        value={seriesCount ?? "—"}
        icon={<Tv className="w-4 h-4 text-zinc-400" />}
      />
      <StatCard
        label="Estreias na semana"
        value={loadingOverview ? "—" : releasesCount}
        icon={<Sparkles className="w-4 h-4 text-emerald-400" />}
      />
    </div>
  );
}
