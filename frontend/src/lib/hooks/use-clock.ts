import { useCallback, useMemo, useSyncExternalStore } from "react";

// Schedule just the next meaningful change. No background polling or ticking
// the entire page every second. Refresh on return from sleep or another tab.
function watchClock(notify: () => void, next: () => number) {
  let timer: number | undefined;
  function schedule() {
    window.clearTimeout(timer);
    if (document.hidden) return;
    const target = next();
    if (Number.isFinite(target)) {
      timer = window.setTimeout(refresh, Math.min(2_147_483_647, Math.max(1, target - Date.now())));
    }
  }
  function refresh() {
    schedule();
    if (!document.hidden) notify();
  }
  schedule();
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}

const startOfHour = () => new Date().setMinutes(0, 0, 0);
const startOfDay = () => new Date().setHours(0, 0, 0, 0);
// Adding one elapsed hour to the first occurrence of a repeated local hour
// can yield a deadline in the past. Schedule the next distinct wall-clock hour.
function nextHour() {
  const now = new Date();
  return now.setHours(now.getHours() + 1, 0, 0, 0);
}
const watchHour = (notify: () => void) => watchClock(notify, nextHour);
const watchDay = (notify: () => void) => watchClock(notify, () => new Date().setHours(24, 0, 0, 0));

export function useLocalDate(unit: "day" | "hour" = "day") {
  const time = useSyncExternalStore(unit === "day" ? watchDay : watchHour, unit === "day" ? startOfDay : startOfHour);
  return useMemo(() => new Date(time), [time]);
}

export function useNextDeadline(next: () => number) {
  const subscribe = useCallback((notify: () => void) => watchClock(notify, next), [next]);
  return useSyncExternalStore(subscribe, next);
}
