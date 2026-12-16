"use client";

import { NearViewport } from "../ui/near-viewport";
import { lazy, Suspense, useState } from "react";
import { Calendar, LayoutGrid, PlayCircle } from "lucide-react";
import { FilterPill } from "@/components/ui/page-shell";
import { MediaStatsStrip } from "@/components/media/media-stats-strip";
import { useEpisodeQueue } from "./use-episode-queue";
import { EpisodeWatchlist } from "@/components/media/episode-watchlist";
const UpcomingReleasesRadar = lazy(() => import("./upcoming-releases-radar").then(m => ({ default: m.UpcomingReleasesRadar })));
const RecentWatchlistPreview = lazy(() => import("./recent-watchlist-preview").then(m => ({ default: m.RecentWatchlistPreview })));

type MediaSectionTab = "all" | "watching" | "radar";

const TABS: { id: MediaSectionTab; label: string; icon: React.ReactNode }[] = [
  { id: "all", label: "Visão geral", icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: "watching", label: "Assistindo", icon: <PlayCircle className="w-3.5 h-3.5" /> },
  { id: "radar", label: "Radar", icon: <Calendar className="w-3.5 h-3.5" /> },
];

export function MediaDashboard() {
  const queue = useEpisodeQueue();
  const [activeSection, setActiveSection] = useState<MediaSectionTab>("all");

  const showWatching = activeSection === "all" || activeSection === "watching";
  const showRadar = activeSection === "all" || activeSection === "radar";

  return (
    <div className="os-media-page w-full flex flex-col gap-6">
      {/* 1. Resumo Rápido */}
      <MediaStatsStrip queue={queue} />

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
            <section className="flex flex-col gap-5 min-w-0">
              <UpcomingReleasesRadar />
              <RecentWatchlistPreview />
            </section>
          </Suspense>
        </NearViewport>
      )}

    </div>
  );
}
