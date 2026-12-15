"use client";

import { useLocalDate } from "@/lib/hooks/use-clock";
import { getLocalDateString } from "@/lib/date-utils";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ActivityBars } from "@/components/ui/mini-charts";
import { Clock, Loader2, TrendingDown, TrendingUp } from "lucide-react";
import { gamingApi, statsApi } from "@/lib/api";
import { SurfacePanel } from "@/components/ui/page-shell";

const DAYS_WINDOW = 14;

const formatHours = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
};

export function SteamStatsChart() {
  const today = useLocalDate();
  const { data: profile } = useQuery({
    queryKey: ["steam-profile"],
    queryFn: gamingApi.getSteamProfile,
    retry: false,
  });

  const { data: playtimeStats, isLoading } = useQuery({
    queryKey: ["gaming-playtime"],
    queryFn: () => statsApi.getDailyPlaytime(),
    enabled: !!profile,
  });

  const { dataset, totalMinutes, weekDelta } = useMemo(() => {
    const byDate = new Map<string, number>();
    const logs = Array.isArray(playtimeStats) ? playtimeStats : [];
    logs.forEach((log: { date?: string; minutesPlayed?: number }) => {
      if (!log?.date) return;
      byDate.set(log.date, (byDate.get(log.date) ?? 0) + (log.minutesPlayed ?? 0));
    });


    const days: { day: string; fullDay: string; minutes: number; iso: string }[] =
      [];
    for (let i = DAYS_WINDOW - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = getLocalDateString(d);
      const minutes = byDate.get(iso) ?? 0;
      days.push({
        iso,
        minutes,
        day: d.toLocaleDateString("pt-BR", {
          weekday: "short",
          day: "2-digit",
        }),
        fullDay: d.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "numeric",
          month: "long",
        }),
      });
    }

    const total = days.reduce((acc, d) => acc + d.minutes, 0);
    const lastWeek = days.slice(-7).reduce((acc, d) => acc + d.minutes, 0);
    const previousWeek = days.slice(0, 7).reduce((acc, d) => acc + d.minutes, 0);
    const delta =
      previousWeek === 0
        ? lastWeek > 0
          ? 100
          : 0
        : Math.round(((lastWeek - previousWeek) / previousWeek) * 100);

    return { dataset: days, totalMinutes: total, weekDelta: delta };
  }, [playtimeStats, today]);

  const totalHours = Math.round(totalMinutes / 60);
  const isPositive = weekDelta >= 0;

  return (
    <SurfacePanel
      title={`Pulso de Jogo · Últimos ${DAYS_WINDOW} dias`}
      icon={<Clock className="w-3.5 h-3.5" />}
      action={
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-base sm:text-lg text-white tabular-nums leading-none">
            {isLoading ? "—" : `${totalHours}h`}
          </span>
          {!isLoading && totalMinutes > 0 && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                isPositive
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : "bg-red-500/10 text-red-400 border-red-500/20"
              }`}
            >
              {isPositive ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {Math.abs(weekDelta)}%
            </span>
          )}
        </div>
      }
    >
      <div className="w-full h-[210px]">
        {isLoading ? (
          <div className="w-full h-full flex items-center justify-center text-zinc-500">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : (
          <ActivityBars title="Tempo de jogo por dia" data={dataset.map(point => ({
            label: point.iso.slice(-2), value: point.minutes,
            detail: point.fullDay + " · " + formatHours(point.minutes),
          }))} />
        )}
      </div>
    </SurfacePanel>
  );
}
