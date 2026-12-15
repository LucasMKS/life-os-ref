import { BookOpen } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { readingApi } from "@/lib/api";
import { ActivityBars } from "../ui/mini-charts";
import { SurfacePanel } from "../ui/page-shell";

export function ReadingPulseWidget() {
  const { data, isPending, isError } = useQuery<{ day: string; pages: number }[]>({
    queryKey: ["reading-pulse"], queryFn: readingApi.getReadingPulse,
  });
  const { data: summary } = useQuery<{ currentStreak?: number }>({
    queryKey: ["reading-summary"], queryFn: readingApi.getReadingSummary, staleTime: 300_000,
  });
  const points = (Array.isArray(data) ? data : []).slice(-7).map(item => ({
    label: String(item.day ?? "").slice(0, 3),
    value: Number(item.pages) || 0,
    detail: item.day + " · " + (Number(item.pages) || 0) + " páginas",
  }));
  const total = points.reduce((n, point) => n + point.value, 0);
  return <SurfacePanel title="Ritmo de leitura" icon={<BookOpen className="text-emerald-400" size={17} />}
    action={summary?.currentStreak > 0 && <span className="text-xs text-emerald-400">{summary.currentStreak} dias seguidos</span>}>
    {isPending || isError || !points.length ?
      <p className="text-zinc-400 text-sm py-6">{isPending ? "Carregando leituras…" : isError ? "Leituras indisponíveis." : "Sem registros nesta semana."}</p> :
      <ActivityBars data={points} title={total + " páginas nos últimos 7 dias"} />}
  </SurfacePanel>;
}
