import { test, expect } from '@playwright/test';
import { summarizeShows } from '../src/components/media/media-summary.ts';

const ep = (n, rating, watchedAt) => ({
  seasonNumber: 1, episodeNumber: n, watched: true, rating, watchedAt, name: 'Episódio ' + n
});
const show = {
  tmdbId: '1', title: 'Série', totalAiredEpisodes: 3, unwatchedCount: 0,
  genres: ['Drama'], networks: ['Canal 1'],
  episodes: [ep(1, 9, '2026-02-03'), ep(2, 8, '2026-02-01'), ep(3, 10, '2026-02-04')],
};

test('estatísticas mantêm médias, datas e empates sem reordenar os dados', () => {
  const result = summarizeShows([show]);
  expect(result.averageRating).toBe(9);
  expect(result.mostGivenRating).toBe(8);
  expect(result.seasonCompletions[0]).toMatchObject({ days: 3, seasonNumber: 1, episodesCount: 3 });
  expect(result.seriesCompletions[0]).toMatchObject({ days: 3 });
  expect(result.bestEpisodes.map(item => item.episodeNumber)).toEqual([3, 1, 2]);
  expect(show.episodes[0].episodeNumber).toBe(1);
  expect(summarizeShows([]).averageRating).toBe(0);
});

test('datas incompletas e episódios não vistos não geram uma conclusão', () => {
  const result = summarizeShows([
    { ...show, episodes: [ep(1, 8, null)] },
    { ...show, episodes: [{ ...ep(1, 9, '2026-01-01'), watched: false }], unwatchedCount: 1 }
  ]);
  expect(result.totalRatings).toBe(1);
  expect(result.seasonCompletions).toHaveLength(0);
  expect(result.seriesCompletions).toHaveLength(0);
});

test('histórico com 100 mil episódios mantém só os cinco destaques por lista', () => {
  const list = Array.from({ length: 200 }, (_, i) => ({
    ...show, tmdbId: String(i), totalAiredEpisodes: 500,
    episodes: Array.from({ length: 500 }, (_, n) => ep(n, n % 10 + 1, '2026-02-03')),
  }));
  const result = summarizeShows(list);
  expect(result.watchedEpisodes).toBe(100_000);
  expect(result.averageRating).toBe(5.5);
  expect(result.bestEpisodes.map(item => item.rating)).toEqual([10, 10, 10, 10, 10]);
  expect(result.seasonCompletions).toHaveLength(5);
  expect(result.seriesCompletions).toHaveLength(5);
});
