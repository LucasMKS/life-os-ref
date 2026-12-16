import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/lib/authStore";
import { radarApi } from "@/lib/api";
import { getLocalDateString } from "@/lib/date-utils";
import { useLocalDate } from "@/lib/hooks/use-clock";
import type { SerieWatchStatusDTO } from "@/lib/types";

// Share a single grouping and the same query between the header and its list.
export function useEpisodeQueue() {
  const userId = useAuthStore(state => state.userId);
  const todayStr = getLocalDateString(useLocalDate());
  const queryKey = ["media-episodes-to-watch", userId];

  const { data: rawShows, isLoading, isError, refetch } = useQuery<SerieWatchStatusDTO[]>({
    queryKey,
    queryFn: radarApi.getEpisodesToWatch,
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  });

  const { upcomingShows, watchLaterShows, toWatchShows, upToDateShows, watchedEpisodes } = useMemo(() => {
    const upcomingShows: SerieWatchStatusDTO[] = [];
    const watchLaterShows: SerieWatchStatusDTO[] = [];
    const toWatchShows: SerieWatchStatusDTO[] = [];
    const upToDateShows: SerieWatchStatusDTO[] = [];
    let watchedEpisodes = 0;
    for (const show of Array.isArray(rawShows) ? rawShows : []) {
      watchedEpisodes += (show.rewatchCount ?? 0) * (show.totalAiredEpisodes ?? 0);
      if (Array.isArray(show.episodes)) {
        for (const episode of show.episodes) if (episode.watched) watchedEpisodes++;
      }
      // An aired episode takes priority over a stale "Planned" status.
      const unreleased = (show.totalAiredEpisodes ?? 0) <= 0 &&
        (!show.firstAirDate || show.firstAirDate > todayStr || show.status === "In Production" || show.status === "Planned");
      if (unreleased) upcomingShows.push(show);
      else if (show.watchLater) watchLaterShows.push(show);
      else if (show.unwatchedCount > 0) toWatchShows.push(show);
      else upToDateShows.push(show);
    }
    return { watchedEpisodes, upcomingShows, watchLaterShows, toWatchShows, upToDateShows };
  }, [rawShows, todayStr]);

  return {
    queryKey, todayStr, watchedEpisodes, upcomingShows, watchLaterShows, toWatchShows, upToDateShows,
    isLoading, unavailable: isError && !rawShows, refetch,
  };
}
