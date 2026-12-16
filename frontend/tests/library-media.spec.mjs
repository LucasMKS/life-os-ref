import { expect, test } from '@playwright/test';
import { exampleData, mockApp } from './fixtures.mjs';

test('Mídia mantém cartões compactos, seleção quadrada e Radar em linha própria', async ({ page }) => {
  const data = exampleData();
  data['/gaming/radar/recent-watchlist'] = Array.from({ length: 6 }, (_, id) =>
    ({ id, mediaType: 'MOVIE', title: 'Filme ' + id, addedAt: new Date().toISOString() }));
  const show = data['/gaming/radar/episodes/to-watch'][0];
  show.episodes.push({ ...show.episodes[0], episodeNumber: 3, watched: true });
  await mockApp(page, data);
  await page.goto('/media');
  await expect(page.locator('.os-media-summary .os-stat-value')).toHaveText(['1', '0', '2']);
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const card = page.locator('.os-episode-card').first();
    expect((await card.boundingBox()).width).toBeLessThanOrEqual(405);
    await card.getByRole('button', { name: /Ver episódios/ }).click();
    const boxes = page.getByRole('dialog').getByRole('checkbox');
    await expect(boxes).toHaveCount(2);
    await expect(boxes.last()).toBeChecked();
    for (const box of await boxes.all()) {
      const mark = await box.locator('span').boundingBox();
      expect(mark.height).toBe(mark.width);
      expect((await box.boundingBox()).height).toBeGreaterThanOrEqual(40);
    }
    await page.keyboard.press('Escape');
    await page.locator('.os-media-page > .os-sections').getByText('Radar').click();
    await expect(page.locator('.os-recent-posters')).toBeVisible();
    const radar = await page.locator('.os-releases').boundingBox();
    expect(radar.width).toBeCloseTo((await page.locator('.os-media-page').boundingBox()).width, 0);
    expect((await page.locator('.os-recent-posters').boundingBox()).y).toBeGreaterThan(radar.y + radar.height);
    await page.getByText('Visão geral', { exact: true }).click();
  }
});

test('Finalizados mostra quatro linhas e acompanha a Fila de Leitura', async ({ page }) => {
  const data = exampleData();
  data['/reading/library'] = Array.from({ length: 56 }, (_, i) => ({
    ...data['/reading/library'][0], id: String(i + 1), title: 'Livro ' + i,
    status: i < 32 ? 'READ' : 'WANT_TO_READ',
  }));
  await mockApp(page, data);
  await page.goto('/reading');
  const grid = page.locator('.os-finished-grid');
  await expect(grid).toBeVisible();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const sizes = await grid.evaluate(el => {
      el.scrollTop = 0;
      const top = el.getBoundingClientRect().top;
      const rows = Array.from(el.querySelectorAll('article'), a => a.getBoundingClientRect())
        .filter(r => r.top < top + el.clientHeight - 1);
      const queue = document.querySelector('.os-book-queue-list');
      return [new Set(rows.map(r => r.top)).size, el.scrollHeight > el.clientHeight,
        queue.scrollHeight > queue.clientHeight,
        Math.round(queue.closest('.os-panel').offsetHeight - el.closest('.os-panel').offsetHeight)];
    });
    expect(sizes.slice(0, 3), String(width)).toEqual([4, true, true]);
    if (width >= 1024) expect(sizes[3]).toBe(0);
  }
  await grid.getByText(/Mostrar mais livros/).click();
  await expect(grid.locator('article')).toHaveCount(32);
});

test('a estante mantém o livro se a exclusão falhar e envia apenas o ID na nova tentativa', async ({ page }) => {
  const data = exampleData();
  const title = 'Marvel Must Have. Secret Wars. Guerras secretas';
  data['/reading/library'] = [{ ...data['/reading/library'][0], id: 'hq-1', title, status: 'READ' }];
  await mockApp(page, data);
  let attempts = 0;
  await page.route('**/reading/hq-1', route => {
    if (route.request().method() !== 'DELETE') return route.fallback();
    if (++attempts === 1) return route.fulfill({ status: 500, json: {} });
    data['/reading/library'] = [];
    return route.fulfill({ status: 204 });
  });
  page.on('dialog', dialog => dialog.accept());
  await page.goto('/reading');
  const remove = page.getByRole('button', { name: 'Remover ' + title });
  await remove.click();
  await expect(page.getByText('Erro ao remover livro.', { exact: true })).toBeVisible();
  await expect(remove).toHaveCount(1);
  await remove.click();
  await expect(page.getByText('Livro removido da estante.')).toBeVisible();
  await expect(remove).toHaveCount(0);
  expect(attempts).toBe(2);
});
