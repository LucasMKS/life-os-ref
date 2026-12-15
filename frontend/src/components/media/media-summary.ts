import type { EpisodeDTO, SerieWatchStatusDTO } from "@/lib/types";

interface Completion {
  showTitle: string;
  showTmdbId: string;
  days: number;
  startDate: Date;
  endDate: Date;
  episodesCount: number;
}
type TopEpisode = EpisodeDTO & { showTitle: string; showId: string };
type Window = { start: number; end: number; count: number; complete: boolean };

function emptyWindow(): Window {
  return { start: Infinity, end: -Infinity, count: 0, complete: true };
}

function recordDate(period: Window, timestamp: number) {
  period.count++;
  if (!Number.isFinite(timestamp)) period.complete = false;
  else {
    period.start = Math.min(period.start, timestamp);
    period.end = Math.max(period.end, timestamp);
  }
}

function asCompletion(show: SerieWatchStatusDTO, period: Window): Completion {
  return {
    showTitle: show.title, showTmdbId: show.tmdbId,
    startDate: new Date(period.start), endDate: new Date(period.end),
    episodesCount: period.count, days: Math.floor((period.end - period.start) / 86400000),
  };
}

function countLabels(counts: Map<string, number>, labels?: string[]) {
  if (!Array.isArray(labels)) return;
  for (const name of labels) if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
}

function mostFrequent(counts: Map<string, number>) {
  return Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count).slice(0, 5);
}

// Scan episode histories once. Keep date ranges per season and at most
// five ranked episodes, instead of copying and sorting the entire history.
export function summarizeShows(shows: SerieWatchStatusDTO[]) {
  const seasonCompletions: (Completion & { seasonNumber: number })[] = [];
  const seriesCompletions: Completion[] = [];
  const genres = new Map<string, number>();
  const networks = new Map<string, number>();
  const frequencies = new Map<number, number>();
  const bestEpisodes: TopEpisode[] = [];
  let totalRatings = 0, sum = 0, totalEpisodes = 0, watchedEpisodes = 0, seriesCompleted = 0;

  for (const show of shows) {
    const aired = show.totalAiredEpisodes ?? 0;
    totalEpisodes += aired;
    watchedEpisodes += (show.rewatchCount ?? 0) * aired;
    if (show.rewatching) seriesCompleted += show.rewatchCount ?? 0;
    else if (aired && !show.unwatchedCount && !show.watchLater) seriesCompleted += 1 + (show.rewatchCount ?? 0);
    countLabels(genres, show.genres);
    countLabels(networks, show.networks);

    if (!Array.isArray(show.episodes)) continue;
    const series = emptyWindow();
    const seasons = new Map<number, Window>();
    for (const ep of show.episodes) {
      let season = seasons.get(ep.seasonNumber);
      if (!season) {
        season = emptyWindow();
        seasons.set(ep.seasonNumber, season);
      }
      if (!ep.watched) {
        season.complete = false;
        series.complete = false;
        continue;
      }
      watchedEpisodes++;
      const time = ep.watchedAt ? Date.parse(ep.watchedAt) : NaN;
      recordDate(season, time);
      recordDate(series, time);

      if (typeof ep.rating !== "number" || !Number.isFinite(ep.rating)) continue;
      totalRatings++;
      sum += ep.rating;
      const rating = Math.round(ep.rating);
      frequencies.set(rating, (frequencies.get(rating) ?? 0) + 1);
      if (bestEpisodes.length < 5 || ep.rating > (bestEpisodes[4].rating ?? 0)) {
        bestEpisodes.push({ ...ep, showTitle: show.title, showId: show.tmdbId });
        bestEpisodes.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        if (bestEpisodes.length > 5) bestEpisodes.pop();
      }
    }

    if (show.unwatchedCount === 0 && series.count && series.complete) {
      seriesCompletions.push(asCompletion(show, series));
    }
    for (const [seasonNumber, season] of seasons) {
      if (season.count && season.complete) {
        seasonCompletions.push({ ...asCompletion(show, season), seasonNumber });
      }
    }
  }

  const recent = (a: Completion, b: Completion) => b.endDate.getTime() - a.endDate.getTime();
  const mostGivenRating = [...frequencies].sort(([a, ac], [b, bc]) => bc - ac || a - b)[0]?.[0] ?? 0;
  return {
    totalEpisodes, watchedEpisodes, seriesCompleted, totalRatings, mostGivenRating, bestEpisodes,
    topGenres: mostFrequent(genres), topNetworks: mostFrequent(networks),
    averageRating: totalRatings ? sum / totalRatings : 0,
    ratingDistribution: Array.from({ length: 10 }, (_, index) => ({
      rating: (index + 1) + "★", quantidade: frequencies.get(index + 1) ?? 0,
    })),
    seasonCompletions: seasonCompletions.sort(recent).slice(0, 5),
    seriesCompletions: seriesCompletions.sort(recent).slice(0, 5),
  };
}
