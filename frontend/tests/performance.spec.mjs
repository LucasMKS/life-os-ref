import { expect, test } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { exampleData, mockApp } from './fixtures.mjs';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

function scripts(page) {
  return page.evaluate(() => [...new Set(performance.getEntriesByType('resource')
    .map(r => new URL(r.name).pathname)
    .filter(p => p.startsWith('/assets/') && p.endsWith('.js')))]);
}

test('orçamento inicial do painel no celular com dados de demonstração', async ({ page }) => {
  const calls = await mockApp(page);
  await page.goto('/');
  await expect(page.getByRole('timer')).toBeVisible();
  await page.waitForLoadState('networkidle');
  const files = await scripts(page);
  const assets = await Promise.all(files.map(name => readFile('dist' + name)));
  const raw = assets.reduce((sum, bytes) => sum + bytes.length, 0);
  const gzip = assets.reduce((sum, bytes) => sum + gzipSync(bytes).length, 0);
  expect(raw).toBeLessThan(550_000);
  expect(gzip).toBeLessThan(175_000);
  expect(calls).toContain('/notifications/unread-count');
  expect(calls).not.toContain('/notifications');
  expect(calls).not.toContain('/notifications/custom');
  expect(calls).not.toContain('/reading/library');
  expect(calls.length).toBeLessThanOrEqual(6);
  await page.locator('.os-cell-balance').scrollIntoViewIfNeeded();
  await expect(page.locator('.os-cell-balance figure')).toBeVisible();
  expect(calls.filter(s => s === '/f1/sessions/next')).toHaveLength(1);
});

test('1.000 notas pesquisáveis, Markdown só ao abrir e busca global usa o cache', async ({ page }) => {
  const data = exampleData();
  data['/notes'] = Array.from({ length: 1000 }, (_, i) => ({
    ...data['/notes'][0], id: String(i), title: 'Nota pessoal ' + i, pinned: false,
    content: 'Conferir **horários** do dia ' + i + '. ' + 'Preparativos da próxima viagem. '.repeat(24),
  }));
  const calls = await mockApp(page, data);
  await page.goto('/notes');
  const rows = page.getByRole('button', { name: /^Nota pessoal / });
  await expect(rows).toHaveCount(24);
  expect((await scripts(page)).some(s => s.includes('safe-markdown'))).toBe(false);
  await page.getByRole('button', { name: /Mostrar mais notas/ }).tap();
  await expect(rows).toHaveCount(48);
  const input = page.getByPlaceholder('Buscar por título ou conteúdo...');
  await input.fill('dia 999.');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Nota pessoal 999');
  await input.clear();
  await expect(rows).toHaveCount(24);
  await page.getByRole('button', { name: 'Busca rápida' }).tap();
  await page.getByRole('combobox').fill('nota pessoal 999');
  await page.getByRole('option').tap();
  await expect(page).toHaveURL(/notes\?note=999$/);
  await expect(page.locator('main strong').filter({ hasText: 'horários' })).toBeVisible();
  expect(calls.filter(path => path === '/notes')).toHaveLength(1);
});

test('1.000 livros, a estante filtra fora do lote e não tenta baixar todas as capas', async ({ page }) => {
  const data = exampleData();
  data['/reading/library'] = Array.from({ length: 1000 }, (_, i) => ({
    ...data['/reading/library'][1], id: String(i), title: 'Livro da fila ' + i,
    coverUrl: 'https://books.google.com/books/content?id=' + i + '&zoom=1',
  }));
  await mockApp(page, data);
  const covers = new Set();
  page.on('request', req => {
    if (req.url().includes('books.google.com')) covers.add(new URL(req.url()).searchParams.get('id'));
  });
  await page.goto('/reading');
  const rows = page.getByRole('heading', { name: /^Livro da fila / });
  await expect(rows).toHaveCount(16);
  expect(covers.size).toBeLessThanOrEqual(16);
  const input = page.getByPlaceholder('Filtrar minha estante...');
  const firstRow = await rows.first().elementHandle();
  await input.fill('fila 0');
  await expect(rows).toHaveCount(1);
  expect(await firstRow.evaluate(row => row.isConnected)).toBe(true);
  await input.fill('fila 999');
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveText('Livro da fila 999');
});

test('300 séries, a busca alcança o último item sem montar a coleção inteira', async ({ page }) => {
  const data = exampleData();
  const path = '/gaming/radar/episodes/to-watch';
  data[path] = Array.from({ length: 300 }, (_, i) => ({
    ...data[path][0], title: 'Temporada ' + i, tmdbId: String(i + 1),
    episodes: i === 299 ? Array.from({ length: 450 }, (_, ep) => ({
      ...data[path][0].episodes[0], episodeNumber: ep + 1, name: 'Capítulo ' + (ep + 1),
    })) : [],
  }));
  const calls = await mockApp(page, data);
  await page.goto('/media');
  const rows = page.locator('.card-container');
  await expect(rows).toHaveCount(12);
  await expect(page.locator('.os-media-summary .os-stat-value')).toHaveText(['2', '300', '3']);
  expect(calls.filter(p => p === path)).toHaveLength(1);
  expect(calls).not.toContain('/lms-favorite/watchlist/series');
  await page.getByPlaceholder('Pesquisar série...').fill('inexistente');
  await expect(page.getByText('Nenhuma série encontrada')).toBeVisible();
  await page.getByPlaceholder('Pesquisar série...').fill('temporada 299');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Temporada 299');
  await page.getByRole('button', { name: 'Ver episódios de Temporada 299' }).tap();
  const history = page.getByRole('dialog', { name: /Temporada 299/ });
  await expect(history.getByText(/Mostrar mais episódios/)).toContainText('24 de 450');
  await history.getByText(/Mostrar mais episódios/).tap();
  await expect(history.getByText(/Mostrar mais episódios/)).toContainText('48 de 450');
  await page.keyboard.press('Escape');
  await expect(history).toHaveCount(0);
});

test('uma falha no feed de séries não parece uma fila vazia e permite tentar de novo', async ({ page }) => {
  const data = exampleData();
  const path = '/gaming/radar/episodes/to-watch';
  data[path].push({ ...data[path][0], tmdbId: '2', watchLater: true },
    { ...data[path][0], tmdbId: '3', unwatchedCount: 0 });
  await mockApp(page, data);
  const pattern = '**' + path;
  await page.route(pattern, route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/media');
  await expect(page.getByText('Não foi possível carregar as séries')).toBeVisible();
  await expect(page.getByText('Nenhum episódio pendente')).toHaveCount(0);
  await page.unroute(pattern);
  await page.getByRole('button', { name: 'Tentar novamente' }).tap();
  await expect(page.locator('.card-container')).toHaveCount(1);
  await expect(page.locator('.os-media-summary .os-stat-value')).toHaveText(['2', '1', '3']);
});

test('1.000 avisos, contagem leve e leitura individual ou em lote', async ({ page }) => {
  const data = exampleData();
  data['/notifications'] = Array.from({ length: 1000 }, (_, i) => ({
    ...data['/notifications'][0], id: String(i), message: 'Mensagem ' + i, type: i === 999 ? 'MEDIA' : 'F1',
  }));
  const calls = await mockApp(page, data);
  await page.goto('/');
  await page.getByRole('link', { name: /1000 não lidas/ }).tap();
  await expect(page.getByText(/^Mensagem \d+$/)).toHaveCount(24);
  await page.getByRole('button', { name: /Mostrar mais avisos/ }).tap();
  await expect(page.getByText(/^Mensagem \d+$/)).toHaveCount(48);
  await page.getByLabel('Categoria das notificações').selectOption('MEDIA');
  await expect(page.getByText('Mensagem 999')).toBeVisible();
  await page.getByRole('button', { name: 'Marcar notificação como lida' }).tap();
  await expect(page.getByRole('link', { name: /999 não lidas/ })).toBeVisible();
  await page.getByRole('button', { name: 'Marcar todas como lidas' }).tap();
  await expect(page.locator('.os-unread')).toHaveCount(0);
  expect(calls.filter(s => s === '/notifications/read-all')).toHaveLength(1);
});

test('mapa e biblioteca de mapas só são baixados ao abrir o mapa', async ({ page }) => {
  await mockApp(page);
  await page.goto('/travel/1');
  const map = page.getByRole('button', { name: 'Mapa', exact: true });
  await expect(map).toBeVisible();
  expect((await scripts(page)).some(s => s.includes('TripMapTab'))).toBe(false);
  await map.tap();
  await expect.poll(async () => (await scripts(page)).some(s => s.includes('TripMapTab'))).toBe(true);
});

test('sorteio pesquisa mil livros, monta doze opções e solicita apenas a capa escolhida', async ({ page }) => {
  const data = exampleData();
  data['/reading/library'] = Array.from({ length: 1000 }, (_, index) => ({
    ...data['/reading/library'][1], id: String(index), title: 'Opção ' + index, coverUrl: 'https://covers.invalid/' + index,
  }));
  await mockApp(page, data);
  const requests = new Set();
  page.on('request', req => {
    const url = new URL(req.url());
    if (url.hostname === 'covers.invalid') requests.add(url.pathname);
  });
  await page.goto('/reading');
  const draw = page.getByRole('button', { name: /^Sortear livro/ }).first();
  await expect(draw).toBeEnabled();
  await page.waitForLoadState('networkidle');
  expect((await scripts(page)).some(s => s.includes('next-book-picker'))).toBe(false);
  requests.clear();
  await draw.tap();
  const dialog = page.getByRole('dialog', { name: 'Escolher próxima leitura' });
  await dialog.getByRole('button', { name: 'Selecionar livros' }).tap();
  const options = dialog.getByRole('group', { name: 'Livros da fila' });
  await expect(options.locator('button[aria-pressed]')).toHaveCount(12);
  await dialog.getByLabel('Pesquisar na fila').fill('opção 999');
  await options.getByRole('button', { name: /Opção 999/ }).tap();
  expect(requests.size).toBe(0);
  await dialog.getByRole('button', { name: 'Sortear livro' }).tap();
  await expect(dialog.getByRole('status')).toContainText('Opção 999');
  await expect.poll(() => [...requests]).toEqual(['/999']);
  for (const [width, height] of [[320, 700], [640, 320]]) {
    await page.setViewportSize({ width, height });
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  }
  const changed = page.waitForRequest(req => req.method() === 'PATCH' && req.url().endsWith('/reading/999/status'));
  await dialog.getByRole('button', { name: 'Começar a ler agora' }).tap();
  expect((await changed).postDataJSON()).toEqual({ status: 'READING' });
  await expect(dialog).toHaveCount(0);
  await draw.tap();
  await expect(dialog.getByRole('button', { name: /Toda a fila/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByRole('button', { name: 'Começar a ler agora' })).toHaveCount(0);
});
