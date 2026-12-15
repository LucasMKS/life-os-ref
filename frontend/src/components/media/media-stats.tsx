"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Award,
  BarChart2,
  Calendar,
  Clock,
  Film,
  Loader2,
  Radio,
  Star,
  TrendingUp,
  Tv,
} from "lucide-react";
import { ActivityBars } from "@/components/ui/mini-charts";
import { EmptyState, StatCard, SurfacePanel } from "@/components/ui/page-shell";
import { buildLmsMediaUrl } from "@/lib/media-urls";
import { radarApi } from "@/lib/api";
import { useAuthStore } from "@/lib/authStore";
import { watchlistMoviesApi } from "@/lib/media-api";
import type { SerieWatchStatusDTO } from "@/lib/types";
import { useMemo } from "react";
import { summarizeShows } from "./media-summary";

export function MediaStats() {
  const userId = useAuthStore((state) => state.userId);
  const { data: rawShows = [], isLoading: isLoadingSeries } = useQuery<
    SerieWatchStatusDTO[]
  >({
    queryKey: ["media-episodes-to-watch", userId],
    queryFn: radarApi.getEpisodesToWatch,
    staleTime: 1000 * 60 * 5,
  });
  const {
    totalEpisodes, watchedEpisodes, seriesCompleted, totalRatings, mostGivenRating, bestEpisodes,
    topGenres, topNetworks, averageRating, ratingDistribution, seasonCompletions, seriesCompletions,
  } = useMemo(() => summarizeShows(Array.isArray(rawShows) ? rawShows : []), [rawShows]);

  const { data: rawMovies = [], isLoading: isLoadingMovies } = useQuery({
    queryKey: ["media-watchlist-movies-count"],
    queryFn: watchlistMoviesApi.getWatchlistMovies,
    staleTime: 1000 * 60 * 5,
  });
  const movies = Array.isArray(rawMovies) ? rawMovies : [];

  if (isLoadingSeries || isLoadingMovies) {
    return (
      <SurfacePanel>
        <div className="flex flex-col gap-3 py-12 items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-zinc-500" />
          <span className="text-xs text-zinc-500 font-medium">
            Carregando estatísticas...
          </span>
        </div>
      </SurfacePanel>
    );
  }

  const timeSpentSeriesMinutes = watchedEpisodes * 45;
  const totalMovies = movies.length;

  const formatTime = (totalMinutes: number) => {
    if (totalMinutes < 60) return totalMinutes + " min";
    const days = Math.floor(totalMinutes / (24 * 60));
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);

    const parts: string[] = [];
    if (days > 0) parts.push(`${days} dia${days > 1 ? "s" : ""}`);
    if (hours > 0) parts.push(`${hours} hora${hours > 1 ? "s" : ""}`);

    return parts.join(" e ");
  };

  const maxGenreCount = topGenres[0]?.count ?? 1;
  const maxNetworkCount = topNetworks[0]?.count ?? 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <StatCard
          label="Episódios Assistidos"
          value={watchedEpisodes}
          hint={`De um total de ${totalEpisodes} lançados`}
          icon={<Tv className="w-4 h-4 text-zinc-400" />}
        />
        <StatCard
          label="Tempo Assistindo"
          value={formatTime(timeSpentSeriesMinutes)}
          hint="Estimado (45 min/ep)"
          icon={<Clock className="w-4 h-4 text-zinc-400" />}
        />
        <StatCard
          label="Séries em Dia"
          value={seriesCompleted}
          hint="Sem episódios pendentes"
          icon={<Award className="w-4 h-4 text-emerald-400" />}
        />
        <StatCard
          label="Filmes na Watchlist"
          value={totalMovies}
          hint="Adicionados no LMS Filmes"
          icon={<Film className="w-4 h-4 text-zinc-400" />}
        />
      </div>

      {/* Genres & Networks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SurfacePanel
          title="Principais Gêneros de Séries"
          icon={<TrendingUp className="w-4 h-4 text-zinc-400" />}
        >
          {topGenres.length === 0 ? (
            <EmptyState title="Nenhum gênero disponível" />
          ) : (
            <div className="flex flex-col gap-4">
              {topGenres.map((genre) => {
                const percent = Math.round((genre.count / maxGenreCount) * 100);
                return (
                  <div key={genre.name} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-zinc-200">{genre.name}</span>
                      <span className="text-zinc-400 tabular-nums">
                        {genre.count} série{genre.count > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-zinc-200 rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SurfacePanel>

        <SurfacePanel
          title="Canais & Emissoras Principais"
          icon={<Radio className="w-4 h-4 text-zinc-400" />}
        >
          {topNetworks.length === 0 ? (
            <EmptyState title="Nenhuma emissora disponível" />
          ) : (
            <div className="flex flex-col gap-4">
              {topNetworks.map((net) => {
                const percent = Math.round((net.count / maxNetworkCount) * 100);
                return (
                  <div key={net.name} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-zinc-200">{net.name}</span>
                      <span className="text-sky-400 tabular-nums">
                        {net.count} série{net.count > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-sky-400/80 rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SurfacePanel>
      </div>

      {/* Ratings Distribution & Best Episodes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SurfacePanel
          title="Distribuição de Notas (Episódios)"
          icon={<BarChart2 className="w-4 h-4 text-zinc-400" />}
          action={
            totalRatings > 0 ? (
              <div className="flex gap-3 text-xs font-medium bg-raised border border-white/[0.06] px-2.5 py-1 rounded-lg tabular-nums">
                <span className="text-zinc-400">
                  Média:{" "}
                  <span className="text-white">{averageRating.toFixed(1)}★</span>
                </span>
                <span className="text-zinc-400">
                  Mais comum:{" "}
                  <span className="text-amber-400">
                    {mostGivenRating.toFixed(0)}★
                  </span>
                </span>
              </div>
            ) : null
          }
          className="lg:col-span-7 flex flex-col"
        >
          {totalRatings === 0 ? (
            <EmptyState
              title="Nenhum episódio avaliado ainda"
              description="Avalie episódios no LMS Filmes para acompanhar sua distribuição de notas."
            />
          ) : (
            <div className="w-full min-h-[220px] h-[220px]">
              <ActivityBars title="Episódios por nota" data={ratingDistribution.map(item => ({
                value: item.quantidade,
                label: String(item.rating),
                detail: "Nota " + item.rating + " · " + item.quantidade + " episódios",
              }))} />
            </div>
          )}
        </SurfacePanel>

        <SurfacePanel
          title="Melhores Episódios Avaliados"
          icon={<Star className="w-4 h-4 text-amber-400" />}
          className="lg:col-span-5"
        >
          {bestEpisodes.length === 0 ? (
            <EmptyState
              title="Sem episódios avaliados"
              description="Avalie episódios para ver seu ranking aqui."
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {bestEpisodes.map((ep, idx) => (
                <div
                  key={`${ep.showId}-${ep.seasonNumber}-${ep.episodeNumber}`}
                  className="flex items-center justify-between gap-3 p-2.5 bg-raised border border-white/[0.06] rounded-xl"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-5 h-5 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-zinc-300 leading-none">
                        {idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-zinc-500 font-semibold block uppercase tracking-wider truncate">
                        {ep.showTitle}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                        <span className="text-[10px] font-mono text-sky-400 font-semibold shrink-0">
                          S{String(ep.seasonNumber).padStart(2, "0")}-E
                          {String(ep.episodeNumber).padStart(2, "0")}
                        </span>
                        <span className="text-xs text-zinc-200 font-medium truncate">
                          {ep.name}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.05] text-zinc-200 border border-white/[0.08] shrink-0 tabular-nums">
                    <Star className="w-3 h-3 text-amber-400 fill-current" />
                    <span className="text-xs font-mono font-semibold">
                      {ep.rating?.toFixed(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SurfacePanel>
      </div>

      {/* Watching Pace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SurfacePanel
          title="Tempo de Conclusão (Temporadas)"
          icon={<Clock className="w-4 h-4 text-zinc-400" />}
        >
          {seasonCompletions.length === 0 ? (
            <EmptyState
              title="Nenhuma temporada concluída"
              description="Marque todos os episódios de uma temporada para ver a estatística."
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {seasonCompletions.map((comp) => {
                const url = buildLmsMediaUrl("SERIES", comp.showTmdbId);
                return (
                  <a
                    key={`${comp.showTmdbId}-${comp.seasonNumber}`}
                    href={url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 bg-raised border border-white/[0.06] hover:border-white/[0.12] rounded-xl transition-colors group"
                  >
                    <span className="text-[10px] text-zinc-500 font-semibold block uppercase tracking-wider group-hover:text-zinc-300 transition-colors">
                      {comp.showTitle}
                    </span>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mt-1">
                      <span className="text-xs text-zinc-200 font-medium">
                        {comp.seasonNumber}ª Temporada ({comp.episodesCount}{" "}
                        episódios)
                      </span>
                      <span className="text-xs font-medium text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-lg self-start sm:self-auto">
                        {comp.days === 0
                          ? "Maratona (mesmo dia)"
                          : comp.days === 1
                            ? "1 dia"
                            : `${comp.days} dias`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 mt-2">
                      <Calendar className="w-3 h-3" />
                      <span>
                        De{" "}
                        {comp.startDate.toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "long",
                        })}{" "}
                        até{" "}
                        {comp.endDate.toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "long",
                        })}
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </SurfacePanel>

        <SurfacePanel
          title="Tempo de Conclusão (Séries Completas)"
          icon={<Award className="w-4 h-4 text-emerald-400" />}
        >
          {seriesCompletions.length === 0 ? (
            <EmptyState
              title="Nenhuma série concluída"
              description="Marque todos os episódios de uma série para ver a estatística."
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {seriesCompletions.map((comp) => {
                const url = buildLmsMediaUrl("SERIES", comp.showTmdbId);
                return (
                  <a
                    key={comp.showTmdbId}
                    href={url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 bg-raised border border-white/[0.06] hover:border-white/[0.12] rounded-xl transition-colors group"
                  >
                    <span className="text-[10px] text-zinc-500 font-semibold block uppercase tracking-wider">
                      Série Concluída
                    </span>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mt-1">
                      <span className="text-xs text-zinc-200 font-semibold group-hover:text-emerald-400 transition-colors">
                        {comp.showTitle} ({comp.episodesCount} episódios)
                      </span>
                      <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg self-start sm:self-auto">
                        {comp.days === 0
                          ? "Maratona (mesmo dia)"
                          : comp.days === 1
                            ? "1 dia"
                            : `${comp.days} dias`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 mt-2">
                      <Calendar className="w-3 h-3" />
                      <span>
                        De{" "}
                        {comp.startDate.toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "long",
                        })}{" "}
                        até{" "}
                        {comp.endDate.toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "long",
                        })}
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </SurfacePanel>
      </div>
    </div>
  );
}
