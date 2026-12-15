import type { Trip } from "@/lib/types";

export function parseSafeDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const clean = dateStr.split("T")[0];
  const d = new Date(`${clean}T00:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

export function formatDateBR(dateStr?: string | null): string {
  if (!dateStr) return "--/--/----";
  const clean = dateStr.split("T")[0];
  const parts = clean.split("-");
  if (parts.length !== 3) return clean;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export function getTripStatusInfo(trip: Trip, today: Date) {
  const start = parseSafeDate(trip.startDate);
  const end = parseSafeDate(trip.endDate);

  if (!start || !end) {
    return {
      state: "UPCOMING" as const,
      label: "Datas pendentes",
      badgeClass: "text-zinc-400 bg-white/[0.05] border-white/[0.08]",
    };
  }

  if (today < start) {
    const diffTime = Math.abs(start.getTime() - today.getTime());
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    return {
      state: "UPCOMING" as const,
      label: diffDays === 1 ? "Falta 1 dia" : "Faltam " + diffDays + " dias",
      badgeClass: "text-zinc-200 bg-white/[0.06] border-white/[0.1]",
    };
  }

  if (today > end) {
    return {
      state: "PAST" as const,
      label: "Realizada",
      badgeClass: "text-zinc-500 bg-white/[0.03] border-white/[0.06]",
    };
  }

  const diffTime = Math.abs(today.getTime() - start.getTime());
  const currentDay = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
  const totalDays =
    Math.round(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  return {
    state: "ACTIVE" as const,
    label: `Em andamento · Dia ${currentDay}/${totalDays}`,
    badgeClass: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  };
}

// Date-only values are calendar days, independent of the browser's time zone.
// Enumerate at UTC midnight to avoid daylight-saving transitions.
export function itineraryDays(startDate?: string | null, endDate?: string | null) {
  if (!startDate || !endDate) return [];
  const start = Date.parse(startDate.split("T")[0] + "T00:00:00Z");
  const end = Date.parse(endDate.split("T")[0] + "T00:00:00Z");
  const days: string[] = [];
  for (let day = start; day <= end && days.length < 180; day += 86_400_000) {
    days.push(new Date(day).toISOString().slice(0, 10));
  }
  return days;
}
