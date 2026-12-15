import { ChartPie } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { statsApi } from "@/lib/api";
import { SurfacePanel } from "../ui/page-shell";
import { Breakdown } from "../ui/mini-charts";

export function MediaBalanceWidget() {
  const { data, isPending } = useQuery({
    queryKey: ["media-balance-stats"], queryFn: statsApi.getMediaBalance,
  });
  const entries = (Array.isArray(data) ? data : []).map((item, index) => ({
    name: String(item?.name ?? (index === 0 ? "Filmes" : "Séries")),
    value: Math.max(0, Number(item?.value) || 0),
    color: String(item?.color ?? ""),
  }));
  return <SurfacePanel title="Balanço de mídia" icon={<ChartPie size={17} className="text-purple-400" />}>
    {entries.length ? <Breakdown data={entries} totalLabel="Finalizados" /> :
      <p className="text-sm text-zinc-400 py-6">{isPending ? "Carregando títulos…" : "Sem títulos finalizados para exibir."}</p>}
  </SurfacePanel>;
}
