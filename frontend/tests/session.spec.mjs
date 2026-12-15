import { test, expect } from '@playwright/test';
import { exampleData, mockApp } from './fixtures.mjs';

const baseURL = 'http://127.0.0.1:4176';
const fixtureToken = claims => 'test.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.fixture';

test('sessão expirada e restauração pelo histórico não montam dados pessoais', async ({ page }) => {
  const calls = await mockApp(page);
  await page.context().addCookies([{
    name: 'auth_token', value: fixtureToken({ id: 'demo', exp: 1 }), url: baseURL,
  }]);
  await page.addInitScript(() => localStorage.setItem('lifeos-auth', 'legado'));
  await page.goto('/notes');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('.os-rail')).toHaveCount(0);
  expect(calls).toHaveLength(0);
  expect(await page.evaluate(() => localStorage.getItem('lifeos-auth'))).toBeNull();
});

test('voltar à aba troca o cache de conta e encerra a interface ao sair', async ({ page }) => {
  const data = exampleData();
  const calls = await mockApp(page, data);
  await page.goto('/notes');
  await expect(page.getByText('Agenda do fim de semana').first()).toBeVisible();
  data['/notes'] = [{ ...data['/notes'][0], title: 'Nota da outra conta' }];
  await page.context().addCookies([{
    name: 'auth_token', value: fixtureToken({ id: 'outra' }), url: baseURL,
  }]);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('Nota da outra conta').first()).toBeVisible();
  await expect(page.getByText('Agenda do fim de semana')).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('Agenda do fim de semana');
  await expect(page.getByRole('option')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.context().clearCookies();
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Nota da outra conta')).toHaveCount(0);
  expect(calls.filter(path => path === '/notes')).toHaveLength(2);
});

test('retorno do login preserva acentos e remove parâmetros antes de exibir o painel', async ({ page }) => {
  await mockApp(page);
  await page.context().clearCookies();
  const params = new URLSearchParams({ token: fixtureToken({ id: 'demo', nickname: 'João' }), next: '/' });
  await page.goto('/auth/callback?' + params);
  await expect(page).toHaveURL(baseURL + '/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('João');
  expect(await page.evaluate(() => localStorage.getItem('lifeos-auth'))).toBeNull();
});

test('módulo que falha ao baixar não interrompe a navegação', async ({ page }) => {
  await mockApp(page);
  await page.route('**/assets/FinancePage-*.js', route => route.abort('failed'));
  await page.goto('/finance');
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar esta página');
  await page.getByRole('link', { name: 'Leitura', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Minha estante' })).toBeVisible();
});

test('uma permissão negada em um módulo mantém a sessão que continua válida', async ({ page }) => {
  await mockApp(page);
  await page.route('**/api/v1/gaming/weather/current', route => route.fulfill({ status: 403, json: {} }));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Tentar carregar clima' })).toBeVisible();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page).toHaveURL(baseURL + '/');
});
