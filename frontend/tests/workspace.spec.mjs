import { expect, test } from '@playwright/test';
import { exampleData, mockApp } from './fixtures.mjs';

test('sem sessão, mostra só a entrada e permite revelar a senha', async ({ page }) => {
  await mockApp(page);
  await page.context().clearCookies();
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await page.getByLabel('Senha', { exact: true }).fill('teste');
  await page.getByRole('button', { name: 'Mostrar senha' }).click();
  await expect(page.locator('#login-password')).toHaveAttribute('type', 'text');
});

test('painel salva e restaura ordem, tamanho e visibilidade sem recarregar módulos', async ({ page }) => {
  const calls = await mockApp(page);
  await page.goto('/');
  const edit = page.getByRole('button', { name: 'Personalizar painel' });
  await edit.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Jogos', { exact: true }).uncheck();
  await dialog.getByLabel('Subir Filmes em alta').click();
  await dialog.getByLabel('Ampliar Filmes em alta').click();
  await dialog.getByText('Salvar painel').click();
  await expect(page.locator('.os-cell').first()).toHaveClass(/os-cell-media/);
  await expect(page.locator('.os-cell-games')).toHaveCount(0);
  expect(calls.filter(url => url === '/f1/sessions/next')).toHaveLength(1);
  await page.reload();
  await expect(page.locator('.os-cell').first()).toHaveClass(/os-cell-media/);
  await edit.click();
  await expect(dialog.getByLabel('Ampliar Filmes em alta')).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByText('Restaurar padrão').click();
  await dialog.getByText('Salvar painel').click();
  await expect(page.locator('.os-cell').first()).toHaveClass(/os-cell-race/);
  await expect(page.locator('.os-cell')).toHaveCount(9);
  await edit.click();
  const handles = dialog.locator('.os-handle');
  await handles.first().dragTo(handles.nth(2));
  await expect(dialog.locator('li').first()).toContainText('Filmes em alta');
  await page.keyboard.press('Escape');
  await expect(page.locator('.os-cell').first()).toHaveClass(/os-cell-race/);
});

test('teclado, busca sem acentos, tema e menu recolhido', async ({ page }) => {
  await mockApp(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Recolher menu' }).click();
  await page.getByRole('button', { name: 'Aparência' }).click();
  await page.getByRole('button', { name: 'Claro', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Expandir menu' })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('financas');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/finance$/);
  await expect(page.getByText('Streaming', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Aparência' }).click();
  await page.getByRole('button', { name: 'OLED', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'oled');
});

test('celular carrega o necessário, aceita toque e recupera livro do cache', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const calls = await mockApp(page);
    await page.goto('http://127.0.0.1:4176/');
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(page.getByText('Horizonte de eventos')).toBeVisible();
    expect(calls).not.toContain('/reading/stats/pulse');
    await page.getByRole('button', { name: 'Detalhes do clima' }).tap();
    await expect(page.getByRole('dialog')).toContainText('Chuva moderada');
    await page.getByRole('button', { name: 'Fechar', exact: true }).tap();
    await page.locator('.os-cell-reading').scrollIntoViewIfNeeded();
    await expect(page.getByText('O problema dos três corpos')).toBeVisible();
    await page.getByRole('button', { name: 'Busca rápida' }).tap();
    await page.getByRole('combobox').fill('tres corpos');
    await page.getByRole('option').tap();
    await expect(page).toHaveURL(/\/reading\/1$/);
    await expect(page.getByRole('heading', { name: 'O problema dos três corpos' })).toBeVisible();
    await page.getByRole('button', { name: 'Mais', exact: true }).tap();
    const more = page.getByRole('dialog', { name: 'Mais módulos' });
    await expect(more).toBeVisible();
    await more.getByRole('link', { name: 'Viagens' }).tap();
    await expect(page.getByRole('heading', { name: 'Buenos Aires' })).toBeVisible();
    await expect(page.locator('.os-bottom')).toHaveCount(1);
  } finally { await page.close(); }
});

test('sem sessões de F1 e com erro no clima, os outros cards continuam utilizáveis', async ({ page }) => {
  const data = exampleData();
  data['/f1/sessions/next'] = [];
  await mockApp(page, data);
  await page.route('**/gaming/weather/current', route => route.fulfill({ status: 500, json: {} }));
  await page.goto('/');
  await expect(page.getByText('Entre etapas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar carregar clima' })).toBeVisible();
  await page.getByRole('link', { name: 'Abrir filmes e séries' }).click();
  await expect(page).toHaveURL(/\/media$/);
});

test('hora da F1 converte uma data UTC sem fuso, sem deslocar as com fuso explícito', async ({ page }) => {
  const data = exampleData();
  data['/f1/sessions/next'][0].date = '2030-08-11T17:00:00';
  await mockApp(page, data);
  await page.goto('/');
  await expect(page.locator('.os-race time')).toContainText('14:00');
  data['/f1/sessions/next'][0].date = '2030-08-11T14:00:00-03:00';
  await page.reload();
  await expect(page.locator('.os-race time')).toContainText('14:00');
});
