import { expect, test } from '@playwright/test';
import { exampleData, mockApp } from './fixtures.mjs';

test('sincronização incompleta avisa e permite repetir sem indicar sucesso', async ({ page }) => {
  const data = exampleData();
  data['/gaming/radar/sync'] = { synced: false };
  const calls = await mockApp(page, data);
  await page.goto('/media');
  const sync = page.getByRole('button', { name: 'Sincronizar', exact: true });
  await sync.click();
  await expect(page.getByText(/Sincronização incompleta/)).toBeVisible();
  await expect(page.getByText(/Tudo atualizado/)).toHaveCount(0);
  data['/gaming/radar/sync'] = { synced: true };
  await sync.click();
  await expect(page.getByText(/Tudo atualizado/)).toBeVisible();
  expect(calls.filter(path => path === '/gaming/radar/sync')).toHaveLength(2);
});
