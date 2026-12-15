"use client";

import { NearViewport } from "../ui/near-viewport";
import { lazy, Suspense, useState } from "react";
import { BarChart2, Calendar, LayoutGrid, PlayCircle } from "lucide-react";
import { FilterPill } from "@/components/ui/page-shell";
import { MediaStatsStrip } from "@/components/media/media-stats-strip";
import { useEpisodeQueue } from "./use-episode-queue";
import { EpisodeWatchlist } from "@/components/media/episode-watchlist";
const MediaStats = lazy(() => import("./media-stats").then(m => ({ default: m.MediaStats })));
const UpcomingReleasesRadar = lazy(() => import("./upcoming-releases-radar").then(m => ({ default: m.UpcomingReleasesRadar })));
const RecentWatchlistPreview = lazy(() => import("./recent-watchlist-preview").then(m => ({ default: m.RecentWatchlistPreview })));

type MediaSectionTab = "all" | "watching" | "radar" | "stats";

const TABS: { id: MediaSectionTab; label: string; icon: React.ReactNode }[] = [
  { id: "all", label: "Visão geral", icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: "watching", label: "Assistindo", icon: <PlayCircle className="w-3.5 h-3.5" /> },
  { id: "radar", label: "Radar", icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: "stats", label: "Estatísticas", icon: <BarChart2 className="w-3.5 h-3.5" /> },
];

export function MediaDashboard() {
  const queue = useEpisodeQueue();
  const [activeSection, setActiveSection] = useState<MediaSectionTab>("all");

  const showWatching = activeSection === "all" || activeSection === "watching";
  const showRadar = activeSection === "all" || activeSection === "radar";
  const showStats = activeSection === "all" || activeSection === "stats";

  return (
    <div className="os-media-page w-full flex flex-col gap-6">
      {/* 1. Resumo Rápido */}
      <MediaStatsStrip seriesCount={queue.isLoading || queue.unavailable ? null : queue.toWatchShows.length} />

      {/* Navegação por Seção */}
      <div className="os-sections">
        {TABS.map((tab) => (
          <FilterPill
            key={tab.id}
            accent="purple"
            active={activeSection === tab.id}
            onClick={() => setActiveSection(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </FilterPill>
        ))}
      </div>

      {/* 2. Continuar Assistindo */}
      {showWatching && (
        <section className="flex flex-col gap-3">
          <EpisodeWatchlist queue={queue} />
        </section>
      )}

      {/* 3. Radar de Estreias & Recentes */}
      {showRadar && (
        <NearViewport eager={activeSection === "radar"} height={360}>
          <Suspense fallback={<div className="os-placeholder" />}>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 md:gap-6 items-stretch">
              <div className="lg:col-span-8 flex flex-col min-w-0">
                <UpcomingReleasesRadar />
              </div>
              <div className="lg:col-span-4 flex flex-col min-w-0">
                <RecentWatchlistPreview />
              </div>
            </section>
          </Suspense>
        </NearViewport>
      )}

      {/* 4. Estatísticas e Hábitos */}
      {showStats && (
        <section className="flex flex-col gap-4">
          <NearViewport eager={activeSection === "stats"}>
            <Suspense fallback={<div className="os-placeholder" />}><MediaStats /></Suspense>
          </NearViewport>
        </section>
      )}
    </div>
  );
}
