interface ReadingRecord {
  status: string;
  startedAt?: string;
  finishedAt?: string;
  totalPages?: number;
  readPages?: number;
  sessions?: { sessionDate?: string; pagesRead?: number }[];
}

const DAY = 86_400_000;
const PAGE_SIZE = 30;
const dateLabel = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC", day: "2-digit", month: "short", year: "numeric",
});

// Reading sessions in the API are LocalDateTime values. Only the calendar
// component matters here. Using UTC day numbers avoids DST and date-only shifts.
function dateNumber(value?: string) {
  if (!value || typeof value !== "string") return NaN;
  return Date.parse(value.slice(0, 10) + "T00:00:00Z");
}
function dateKey(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}

export function summarizeReading(book: ReadingRecord | undefined, todayKey: string) {
  if (!book || book.status === "WANT_TO_READ") return null;
  const today = dateNumber(todayKey);
  if (!Number.isFinite(today)) return null;
  const byDay = new Map<string, number>();
  let firstDay = todayKey;
  if (Array.isArray(book.sessions)) {
    for (const session of book.sessions) {
      if (typeof session?.sessionDate !== "string") continue;
      const key = session.sessionDate.slice(0, 10);
      if (!byDay.has(key) && !Number.isFinite(dateNumber(key))) continue;
      if (key < firstDay) firstDay = key;
      const pages = Number(session.pagesRead);
      if (Number.isFinite(pages)) byDay.set(key, (byDay.get(key) ?? 0) + pages);
    }
  }
  let pagesLogged = 0;
  let activeDays = 0;
  for (const pages of byDay.values()) {
    if (pages > 0) {
      pagesLogged += pages;
      activeDays++;
    }
  }
  const started = dateNumber(book.startedAt);
  const finished = dateNumber(book.finishedAt);
  const start = Number.isFinite(started) ? started : dateNumber(firstDay);
  const end = book.status === "READ" && Number.isFinite(finished) ? finished : today;
  const elapsed = Math.max(0, (end - start) / DAY);
  const pagesLeft = (book.totalPages ?? 0) - (book.readPages ?? 0);
  const average = activeDays ? pagesLogged / activeDays : 0;
  const days = average > 0 && pagesLeft > 0 ? Math.ceil(pagesLeft / average) : 0;
  const estimated = new Date(today + days * DAY);
  const estimate = book.status === "READING" && days && Number.isFinite(estimated.getTime())
    ? { avg: Math.round(average * 10) / 10, days, dateStr: dateLabel.format(estimated) }
    : null;

  return {
    start, today, byDay, activeDays, estimate,
    startLabel: dateLabel.format(start),
    dayCount: elapsed + 1,
    duration: Math.max(1, elapsed),
  };
}

interface CalendarDay {
  dateKey: string;
  date: string;
  pages: number;
  intensityClass: string;
  isEditable: boolean;
}

export function readingCalendarPage(summary: ReturnType<typeof summarizeReading>, requested: number | null) {
  const days: (CalendarDay | null)[] = [];
  if (!summary) return { days, totalPages: 0, page: 0, pageRangeLabel: "", pagePagesTotal: 0, notStarted: true };

  const totalPages = Math.ceil(summary.dayCount / PAGE_SIZE);
  const page = Math.max(0, Math.min(requested ?? totalPages - 1, totalPages - 1));
  const offset = page * PAGE_SIZE;
  let pagePagesTotal = 0;
  for (let i = offset; i < Math.min(offset + PAGE_SIZE, summary.dayCount); i++) {
    const stamp = summary.start + i * DAY;
    const key = dateKey(stamp);
    const pages = summary.byDay.get(key) ?? 0;
    pagePagesTotal += pages;
    const intensityClass = pages > 30 ? "bg-emerald-500/80 border-emerald-400/60"
      : pages > 10 ? "bg-emerald-700/60 border-emerald-600/50"
      : pages > 0 ? "bg-emerald-950/80 border-emerald-800/50"
      : "bg-white/[0.04] border-white/[0.06]";
    days.push({
      dateKey: key, date: dateLabel.format(stamp), pages, intensityClass,
      isEditable: stamp === summary.today || stamp === summary.today - DAY,
    });
  }
  const first = days[0]!;
  const last = days[days.length - 1]!;
  const short = (label: string) => label.replace(/\s+de\s+\d{4}$/, "");
  const pageRangeLabel = first === last ? short(first.date) : short(first.date) + " — " + short(last.date);
  while (days.length < PAGE_SIZE) days.push(null);
  return { days, totalPages, page, pageRangeLabel, pagePagesTotal, notStarted: false };
}
