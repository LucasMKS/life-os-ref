"use client";

import { Suspense, lazy, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  ExternalLink,
  Gamepad2,
  LayoutGrid,
  Rss,
  Tv,
} from "lucide-react";
import { gamingApi } from "@/lib/api";
import { sanitizeUrl } from "@/lib/security";
import { FilterPill } from "@/components/ui/page-shell";
import { SteamProfileHeader } from "./steam/steam-profile-header";
import { SteamStatsChart } from "./steam/steam-stats-chart";
import { SteamLinkPrompt } from "./steam/steam-link-prompt";
import { NearViewport } from "@/components/ui/near-viewport";
import { isAxiosError } from "axios";

const SteamTopInsights = lazy(() => import("./steam/steam-top-insights").then(m => ({ default: m.SteamTopInsights })));
const CinefyMonitor = lazy(() => import("./cinefy-monitor").then(m => ({ default: m.CinefyMonitor })));
const TwitchWidget = lazy(() => import("./twitch-widget").then(m => ({ default: m.TwitchWidget })));
const TwitchDvrSection = lazy(() => import("./twitch-dvr-section").then(m => ({ default: m.TwitchDvrSection })));
const GamingNewsTab = lazy(() => import("./tabs/gaming-news-tab").then(m => ({ default: m.GamingNewsTab })));

const SteamLibraryModal = lazy(() =>
  import("./steam/steam-library-modal").then((m) => ({
    default: m.SteamLibraryModal,
  }))
);

type GamingSectionTab = "all" | "steam" | "twitch" | "news";

const TABS: { id: GamingSectionTab; label: string; icon: React.ReactNode }[] = [
  { id: "all", label: "Visão geral", icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: "steam", label: "Steam", icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { id: "twitch", label: "Lives & DVR", icon: <Tv className="w-3.5 h-3.5" /> },
  { id: "news", label: "Notícias", icon: <Rss className="w-3.5 h-3.5" /> },
];

function getDvrUrl(): string | null {
  const envUrl = (import.meta as unknown as { env?: Record<string, string> })
    ?.env?.VITE_TWITCH_DVR_URL;
  const fallback =
    typeof window !== "undefined" && window.location.hostname === "localhost"
      ? "http://localhost:8082"
      : "https://dvr.lucasmks.com.br";
  return sanitizeUrl(envUrl || fallback);
}

export function GamingDashboard() {
  const [activeTab, setActiveTab] = useState<GamingSectionTab>(() => new URLSearchParams(window.location.search).get("tab") === "dvr" ? "twitch" : "all");
  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);

  const { data: profile, isPending: checkingSteam, error, refetch } = useQuery({
    queryKey: ["steam-profile"],
    queryFn: gamingApi.getSteamProfile,
    retry: false,
  });

  const missingProfile = isAxiosError(error) && error.response?.status === 404;
  const dvrUrl = getDvrUrl();
  const showSteam = activeTab === "all" || activeTab === "steam";
  const showTwitch = activeTab === "all" || activeTab === "twitch";
  const showNews = activeTab === "all" || activeTab === "news";

  return (
    <div className="os-gaming flex flex-col gap-6 w-full">
      {/* Navigation Filter Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="os-sections">
          {TABS.map((tab) => (
            <FilterPill
              key={tab.id}
              active={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              accent="blue"
            >
              {tab.icon}
              <span>{tab.label}</span>
            </FilterPill>
          ))}
        </div>

        <div className="os-game-actions flex flex-wrap items-center gap-2">
          {!showSteam && profile && (
            <button
              type="button"
              onClick={() => setIsLibraryModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.1] text-xs font-medium transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-zinc-400" />
              <span>Biblioteca Steam</span>
            </button>
          )}
          {dvrUrl && (
            <a
              href={dvrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.1] text-xs font-medium transition-colors"
            >
              <span>Painel DVR</span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500" />
            </a>
          )}
        </div>
      </div>

      {/* 1. STEAM SECTION */}
      {showSteam && (
        <section className="flex flex-col gap-4">
          {checkingSteam ? <div className="os-placeholder os-loading-steam" role="status" aria-label="Carregando Steam" /> : profile ? (
            <>
              <SteamProfileHeader
                onOpenLibrary={() => setIsLibraryModalOpen(true)}
              />
              <SteamStatsChart />
              <NearViewport height={180}>
                <Suspense fallback={<div className="os-placeholder" />}><SteamTopInsights /></Suspense>
              </NearViewport>
            </>
          ) : error && !missingProfile ? (
            <div className="os-panel p-5 text-sm">
              <p>Não foi possível consultar a Steam agora.</p>
              <button className="os-primary mt-3" onClick={() => refetch()}>Tentar novamente</button>
            </div>
          ) : (
            <SteamLinkPrompt />
          )}
        </section>
      )}

      {/* 2. TWITCH & DVR SECTION */}
      {showTwitch && (
        <NearViewport eager={activeTab === "twitch"} height={530}>
          <Suspense fallback={<div className="os-placeholder" />}>
            <section className="flex flex-col gap-4">
              <CinefyMonitor />
              <TwitchWidget showManagement={true} />
              <TwitchDvrSection />
            </section>
          </Suspense>
        </NearViewport>
      )}

      {showNews && (
        <NearViewport eager={activeTab === "news"}>
          <Suspense fallback={<div className="os-placeholder" />}><GamingNewsTab /></Suspense>
        </NearViewport>
      )}

      {/* LAZY STEAM LIBRARY MODAL */}
      {isLibraryModalOpen && (
        <Suspense fallback={null}>
          <SteamLibraryModal
            isOpen={isLibraryModalOpen}
            onClose={() => setIsLibraryModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
