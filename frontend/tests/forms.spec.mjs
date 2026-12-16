import { expect, test } from '@playwright/test';
import { exampleData, mockApp } from './fixtures.mjs';

test.use({ viewport: { width: 320, height: 620 }, hasTouch: true, isMobile: true });

async function checkDialog(page, heading) {
  const dialog = page.getByRole('dialog', { name: heading });
  await expect(dialog).toBeVisible();
  for (const viewport of [
    { width: 320, height: 620 }, { width: 640, height: 320 }, { width: 390, height: 770 },
  ]) {
    await page.setViewportSize(viewport);
    const geometry = await dialog.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return {
        outside: rect.left < -1 || rect.top < -1 ||
          rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1,
        overflow: el.scrollWidth - el.clientWidth,
      };
    });
    expect(geometry).toEqual({ outside: false, overflow: 0 });
  }
  return dialog;
}

test('viagem valida o período sem perder os campos e reabre o destino cadastrado', async ({ page }) => {
  await mockApp(page);
  await page.goto('/travel');
  await page.getByRole('button', { name: 'Nova viagem', exact: true }).first().tap();
  const dialog = await checkDialog(page, 'Nova viagem');
  await dialog.getByLabel(/Destino da viagem/i).fill('Rio de Janeiro');
  await dialog.getByLabel(/Data de ida/i).fill('2030-09-20');
  await dialog.getByLabel(/Data de volta/i).fill('2030-09-19');
  await dialog.getByRole('button', { name: 'Salvar viagem' }).tap();
  await expect(dialog.getByRole('alert')).toContainText('anterior');
  await expect(dialog.getByLabel(/Destino da viagem/i)).toHaveValue('Rio de Janeiro');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Editar viagem' }).tap();
  await expect(page.getByLabel(/Destino da viagem/i)).toHaveValue('Buenos Aires');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).tap();
  await page.getByRole('link', { name: /Abrir planejamento de Buenos Aires/ }).tap();
  await expect(page).toHaveURL(/\/travel\/1$/);
});

test('assinatura processa valor com vírgula e mantém os campos se a API falhar', async ({ page }) => {
  await mockApp(page);
  let body;
  await page.route('**/api/v1/finance/subscriptions', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    body = route.request().postDataJSON();
    return route.fulfill({ status: 400, json: {} });
  });
  await page.goto('/finance');
  await page.getByRole('button', { name: /Nova assinatura/i }).first().tap();
  const dialog = await checkDialog(page, 'Nova assinatura');
  await dialog.getByLabel('Serviço').fill('Exemplo de streaming');
  const price = dialog.getByLabel(/Valor/);
  await price.fill('12,345');
  await dialog.locator('#sub-next-payment').fill('2030-01-01');
  const submit = dialog.getByRole('button', { name: 'Adicionar', exact: true });
  await submit.tap();
  await expect(dialog.getByRole('alert')).toContainText('casas decimais');
  expect(body).toBeUndefined();
  await price.fill('12,34');
  await submit.tap();
  await expect(dialog.getByRole('alert')).toContainText('Não foi possível salvar');
  expect(body.price).toBe(12.34);
  await expect(price).toHaveValue('12,34');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('inclusão de livro espera a digitação e abre sem vazar a busca anterior', async ({ page }) => {
  const data = exampleData();
  data['/reading/search'] = data['/reading/library'];
  const calls = await mockApp(page, data);
  await page.goto('/reading');
  const add = page.getByRole('button', { name: 'Adicionar livro', exact: true }).first();
  await add.tap();
  const dialog = await checkDialog(page, 'Adicionar livro');
  const search = dialog.getByLabel('Pesquisar livro');
  await search.pressSequentially('Projeto Hail Mary', { delay: 8 });
  await expect(dialog.getByText('Projeto Hail Mary')).toBeVisible();
  expect(calls.filter(p => p === '/reading/search')).toHaveLength(1);
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  const submissions = [];
  await page.route('**/reading/library', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const book = route.request().postDataJSON();
    submissions.push(book.status);
    return route.fulfill({ json: book });
  });
  await dialog.getByRole('button', { name: 'Adicionar à fila' }).first().tap();
  await expect(dialog.getByText('Adicionado à fila', { exact: true })).toBeVisible();
  await expect(search).toHaveValue('Projeto Hail Mary');
  await dialog.getByRole('button', { name: 'Começar a ler' }).first().tap();
  await expect(dialog.getByText('Adicionado a Lendo Agora')).toBeVisible();
  expect(submissions).toEqual(['WANT_TO_READ', 'READING']);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).tap();
  await expect(dialog).toHaveCount(0);
  await add.tap();
  await expect(search).toHaveValue('');
  await page.touchscreen.tap(1, 1);
  await expect(dialog).toHaveCount(0);
});

test('editar, visualizar e cancelar uma nota em tela estreita', async ({ page }) => {
  await mockApp(page);
  await page.goto('/notes');
  await page.getByRole('button', { name: 'Nova nota', exact: true }).tap();
  await page.getByPlaceholder('Título (opcional)').fill('Fim de semana');
  await page.getByPlaceholder(/Comece a escrever/).fill('Conferir **treino** e corrida.');
  await page.getByRole('button', { name: 'Visualizar', exact: true }).tap();
  await expect(page.locator('main strong').filter({ hasText: 'treino' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).tap();
  await expect(page.getByText('Agenda do fim de semana').first()).toBeVisible();
});

test('clima do destino só é consultado ao pedir, e dados ausentes não são inventados', async ({ page }) => {
  const data = exampleData();
  data['/search'] = [{ lat: '-34.6', lon: '-58.4' }];
  data['/v1/forecast'] = { current: { temperature_2m: 22.5, wind_speed_10m: 14, weather_code: 3 } };
  const calls = await mockApp(page, data);
  const external = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (['nominatim.openstreetmap.org', 'api.open-meteo.com'].includes(url.hostname)) external.push(request);
  });
  await page.goto('/travel/1');
  await expect(page.getByText('Buenos Aires')).toBeVisible();
  expect(external).toHaveLength(0);
  await page.getByRole('button', { name: 'Ver clima atual' }).tap();
  const climate = page.locator('.os-trip-climate');
  await expect(climate).toContainText('22,5 °C');
  await expect(climate).toContainText('Umidade —');
  await expect(climate).toContainText('Vento 14 km/h');
  expect(calls.filter(p => ['/search','/v1/forecast'].includes(p))).toHaveLength(2);
  expect(new URL(external[1].url()).searchParams.get('current')).toContain('relative_humidity_2m');
  for (const request of external) {
    expect(request.headers()).not.toHaveProperty('authorization');
    expect(request.url()).not.toContain('test.');
  }
  expect(await climate.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  data['/v1/forecast'].current.relative_humidity_2m = 83;
  await page.reload();
  await page.getByRole('button', { name: 'Ver clima atual' }).tap();
  await expect(climate).toContainText('Umidade 83%');
});

test.describe('roteiro fora do fuso de Brasília', () => {
  test.use({ timezoneId: 'Europe/Berlin' });
  test('mantém o dia na troca de horário e não perde a edição se a API falhar', async ({ page }) => {
    const data = exampleData();
    Object.assign(data['/travel/trips/1'], {
      startDate: '2026-10-24', endDate: '2026-10-26',
      itinerary: [{ id: 1, dateTime: '2026-10-24T09:15:00', category: 'FOOD', title: 'Café na praça' }],
    });
    await mockApp(page, data);
    await page.route('**/travel/trips/1/itinerary', route => route.fulfill({ status: 503, json: {} }));
    await page.goto('/travel/1');
    await expect(page.getByText(/24\/10\/2026.*26\/10\/2026.*3 dias/)).toBeVisible();
    await expect(page.getByText('Café na praça')).toBeVisible();
    await page.getByRole('button', { name: /Dia 3.*26\/10/i }).tap();
    const add = page.getByRole('button', { name: /Nova atividade no dia/i });
    await add.tap();
    const dialog = await checkDialog(page, 'Adicionar atividade no roteiro');
    await expect(dialog.locator('input[type=datetime-local]')).toHaveValue('2026-10-26T10:00');
    const title = dialog.getByLabel(/Título da atividade/i);
    await title.fill('Passeio no parque');
    await dialog.getByRole('button', { name: /Salvar atividade/i }).tap();
    await expect(dialog.getByRole('alert')).toContainText('Não foi possível salvar');
    await expect(title).toHaveValue('Passeio no parque');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: /Editar informações da viagem|^Editar$/i }).first().tap();
    await expect(page.getByRole('dialog', { name: 'Editar viagem' }).getByLabel(/destino/i)).toHaveValue('Buenos Aires');
  });
});

test('anotações de viagem preservam o que foi digitado durante o salvamento e ao trocar de aba', async ({ page }) => {
  const data = exampleData();
  await mockApp(page, data);
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  const payloads = [];
  await page.route('**/travel/trips/1/notes', async route => {
    const request = route.request();
    payloads.push([request.method(), request.postDataJSON()]);
    if (payloads.length === 1) await hold;
    if (payloads.length === 2) return route.fulfill({ status: 503, json: {} });
    return route.fulfill({ json: { ...data['/travel/trips/1'], ...request.postDataJSON() } });
  });
  await page.goto('/travel/1');
  const tab = page.getByRole('button', { name: /^Anotações/ });
  await tab.tap();
  const editor = page.getByLabel('Anotações da viagem');
  await editor.fill('Levar passaporte');
  const save = page.getByRole('button', { name: /Salvar anotações/i });
  await save.tap();
  await expect.poll(() => payloads.length).toBe(1);
  await editor.fill('Levar passaporte e carteira');
  await page.getByRole('button', { name: /^Roteiro/ }).tap();
  release();
  await expect.poll(() => payloads.length).toBe(2);
  await tab.tap();
  await expect(editor).toHaveValue('Levar passaporte e carteira');
  await expect(page.getByText(/Falha ao salvar/)).toBeVisible();
  await save.tap();
  await expect(page.getByText('Todas as alterações salvas')).toBeVisible();
  expect(payloads).toEqual([
    ['PATCH', { notes: 'Levar passaporte' }],
    ['PATCH', { notes: 'Levar passaporte e carteira' }],
    ['PATCH', { notes: 'Levar passaporte e carteira' }],
  ]);
});

test('ajustes de notificação recuperam a consulta e preservam edições durante um salvamento', async ({ page }) => {
  const calls = await mockApp(page);
  let offline = true;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const saved = [];
  let settings = { telegramEnabled: true, telegramChatId: '200', mediaEnabled: false };
  await page.route('**/notifications/settings', async route => {
    if (offline) return route.fulfill({ status: 503, json: {} });
    if (route.request().method() === 'PUT') {
      saved.push(route.request().postDataJSON());
      await pending;
      settings = saved.at(-1);
    }
    return route.fulfill({ json: settings });
  });
  await page.goto('/notifications?tab=settings');
  const save = page.getByRole('button', { name: 'Salvar Alterações' });
  await expect(page.getByText('Não foi possível consultar suas preferências.')).toBeVisible();
  await expect(save).toHaveCount(0);
  offline = false;
  await page.getByRole('button', { name: 'Tentar novamente' }).tap();
  const field = page.getByRole('textbox', { name: 'Seu Telegram Chat ID' });
  await expect(field).toHaveValue('200');
  await expect(page.getByRole('switch', { name: 'Fórmula 1' })).toBeChecked();
  await page.getByRole('switch', { name: 'Não perturbe' }).tap();
  await page.getByLabel('Início do Silêncio').fill('22:45');
  await expect(page.getByLabel('Lembrete de Leitura', { exact: true })).toHaveValue('18:30');
  await field.fill('300');
  await save.tap();
  await expect.poll(() => saved.length).toBe(1);
  await field.fill('400');
  release();
  await expect(save).toBeEnabled();
  await expect(field).toHaveValue('400');
  await save.tap();
  await expect.poll(() => saved.length).toBe(2);
  await expect(save).toBeEnabled();
  expect(saved.map(s => [s.telegramChatId, s.mediaEnabled])).toEqual([['300', false], ['400', false]]);
  expect(saved[1]).toMatchObject({ quietHoursEnabled: true, quietHoursStart: '22:45' });
  expect(calls).not.toContain('/notifications/settings/test-telegram');
});
