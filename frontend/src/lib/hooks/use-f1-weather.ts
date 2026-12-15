import { useCallback } from "react";
import { useNextDeadline } from "./use-clock";
import { useQuery } from "@tanstack/react-query";
import { f1Api } from "@/lib/api";

export interface F1Session {
  id: string;
  name: string;
  meetingName?: string;
  date: string;
  status: string;
}

// F1Service serializes the UTC session start as LocalDateTime (no suffix).
export function sessionDate(raw: string) {
  return new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : raw + "Z");
}

// The scheduler stores minutes. Match its cutoff even for starts with seconds.
export const reminderTime = (start: number) => Math.floor(start / 60_000) * 60_000 - 600_000;

export function useSessionTiming(start: number, live: boolean) {
  const weatherFrom = start - 4 * 3_600_000;
  const reminderUntil = reminderTime(start);
  const next = useNextDeadline(useCallback(() => {
    if (live || !Number.isFinite(start)) return Infinity;
    const now = Date.now();
    if (now < weatherFrom) return weatherFrom;
    if (now < reminderUntil) return reminderUntil;
    return now < start ? start : Infinity;
  }, [live, start, weatherFrom, reminderUntil]));
  return {
    canRemind: next === weatherFrom || next === reminderUntil,
    showWeather: live || next === reminderUntil || next === start,
  };
}

export function useF1Sessions(poll = false) {
  return useQuery<F1Session[]>({
    queryKey: ["f1-next-sessions"],
    queryFn: async () => {
      const sessions = await f1Api.getNextSessions();
      return Array.isArray(sessions) ? sessions : [];
    },
    staleTime: 120_000, refetchInterval: poll ? 300_000 : false,
  });
}

export function useF1Weather() {
  const { data: sessions = [] } = useF1Sessions();
  const { showWeather: imminent } = useSessionTiming(
    sessionDate(sessions[0]?.date ?? "").getTime(),
    sessions.some(s => /^(ao vivo|live)$/i.test(s.status)),
  );
  return useQuery({
    queryKey: ["f1-weather-latest"],
    queryFn: f1Api.getLiveWeather,
    refetchInterval: imminent ? 60_000 : false,
    staleTime: imminent ? 30_000 : 600_000,
  });
}
