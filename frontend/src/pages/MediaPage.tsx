import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Film, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { MediaDashboard } from "@/components/media/media-page";
import { PageHeader, PageShell } from "@/components/ui/page-shell";
import { LMS_BASE_URL } from "@/lib/media-urls";
import { sanitizeUrl } from "@/lib/security";
import { radarApi } from "@/lib/api";

export default function MediaPage() {
  const safeLmsUrl = sanitizeUrl(LMS_BASE_URL);
  const queryClient = useQueryClient();
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await radarApi.syncWithLmsFilmes();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["media-episodes-to-watch"] }),
        queryClient.invalidateQueries({ queryKey: ["media-upcoming-radar"] }),
        queryClient.invalidateQueries({ queryKey: ["media-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["media-watchlist-movies-count"] }),
        queryClient.invalidateQueries({ queryKey: ["release-radar"] }),
        queryClient.invalidateQueries({ queryKey: ["media-weekly-calendar"] }),
        queryClient.invalidateQueries({ queryKey: ["media-recent-watchlist-preview"] }),
      ]);

      if (!res?.synced) {
        toast.warning("Sincronização incompleta. Confira a conexão com o LMS Filmes e tente de novo.");
        return;
      }
      const added = res?.addedEpisodes ?? 0;
      const removed = res?.removedEpisodes ?? 0;
      const ghosts = res?.removedGhosts ?? 0;
      const rewatches = res?.syncedRewatches ?? 0;
      const changes = added + removed + ghosts + rewatches;

      const details: string[] = [];
      if (added > 0) details.push(`+${added} eps`);
      if (removed > 0) details.push(`-${removed} eps`);
      if (ghosts > 0) details.push(`${ghosts} removida(s)`);
      if (rewatches > 0) details.push(`${rewatches} contadores de revisão`);

      toast.success(
        changes > 0
          ? `Sincronizado com LMS Filmes! (${details.join(", ")})`
          : "Sincronizado com o LMS Filmes! Tudo atualizado.",
      );
    } catch {
      toast.error("Não foi possível sincronizar com o LMS Filmes agora.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <PageShell maxWidth="7xl">
      <PageHeader
        accent="purple"
        eyebrow="Minha lista"
        icon={<Film className="w-3.5 h-3.5" />}
        title="Filmes e séries"
        subtitle="Próximos lançamentos, episódios para continuar assistindo e estatísticas da sua watchlist."
        actions={
          <div className="os-media-actions flex items-center gap-2 flex-wrap">
            <button
              type="button"
              aria-label={syncing ? "Sincronizando" : "Sincronizar"}
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-500/10 text-purple-200 border border-purple-500/25 hover:bg-purple-500/20 disabled:opacity-60 text-xs font-medium transition-colors cursor-pointer"
              title="Reconciliar episódios e limpar cache do Radar com o LMS Filmes"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span>{syncing ? "Sincronizando..." : "Sincronizar"}</span>
            </button>

            {safeLmsUrl ? (
              <a
                aria-label="Abrir LMS Filmes"
                title="Abrir LMS Filmes"
                href={safeLmsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.1] text-xs font-medium transition-colors"
              >
                <span>LMS Filmes</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
              </a>
            ) : null}
          </div>
        }
      />

      <MediaDashboard />
    </PageShell>
  );
}
