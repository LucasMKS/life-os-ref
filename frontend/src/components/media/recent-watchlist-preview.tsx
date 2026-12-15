"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Clock } from "lucide-react";
import { EmptyState, SurfacePanel } from "@/components/ui/page-shell";
import { MediaPoster } from "@/components/media/media-poster";
import { LMS_BASE_URL, buildLmsMediaUrl, buildTmdbImageUrl } from "@/lib/media-urls";
import { sanitizeUrl } from "@/lib/security";
import { radarApi } from "@/lib/api";

interface RecentWatchlistItem {
  id: string;
  mediaType: "MOVIE" | "SERIES";
  title: string;
  posterPath: string | null;
  addedAt: string;
}

export function RecentWatchlistPreview() {
  const safeLmsUrl = sanitizeUrl(LMS_BASE_URL);

  const { data: recent = [], isLoading } = useQuery<RecentWatchlistItem[]>({
    queryKey: ["media-recent-watchlist-preview"],
    queryFn: radarApi.getRecentWatchlist,
    staleTime: 1000 * 60 * 5,
  });

  return (
    <SurfacePanel
      title="Últimos adicionados"
      icon={<Clock className="w-4 h-4 text-zinc-400" />}
      action={
        safeLmsUrl ? (
          <a
            href={safeLmsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] px-2.5 py-1 rounded-xl border border-white/[0.06] transition-colors"
          >
            <span>Catálogo</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        ) : null
      }
      className="flex-1 flex flex-col"
    >
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="aspect-[2/3] bg-white/[0.04] animate-pulse rounded-xl"
            />
          ))}
        </div>
      ) : recent.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-5 h-5" />}
          title="Watchlist vazia"
          description="Adicione títulos no LMS Filmes para vê-los aqui."
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {recent.map((item) => {
            const posterUrl = buildTmdbImageUrl(item.posterPath, "w500");
            const linkUrl = buildLmsMediaUrl(item.mediaType, item.id);

            const cardContent = (
              <div className="group relative aspect-[2/3] rounded-xl overflow-hidden bg-surface border border-white/[0.06] hover:border-white/[0.18] transition-all">
                <MediaPoster
                  src={posterUrl}
                  alt={item.title}
                  type={item.mediaType}
                  iconClassName="w-6 h-6 text-zinc-700"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-2.5 pt-8">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider mb-1 ${
                      item.mediaType === "MOVIE"
                        ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                        : "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                    }`}
                  >
                    {item.mediaType === "MOVIE" ? "Filme" : "Série"}
                  </span>
                  <p className="text-xs font-semibold text-white line-clamp-2 leading-tight group-hover:text-zinc-200 transition-colors">
                    {item.title}
                  </p>
                </div>
              </div>
            );

            return linkUrl ? (
              <a
                key={`${item.mediaType}-${item.id}`}
                href={linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                {cardContent}
              </a>
            ) : (
              <div key={`${item.mediaType}-${item.id}`}>{cardContent}</div>
            );
          })}
        </div>
      )}
    </SurfacePanel>
  );
}
