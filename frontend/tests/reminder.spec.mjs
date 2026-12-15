import { test, expect } from '@playwright/test';
import { mockApp, exampleData } from './fixtures.mjs';

test.use({ timezoneId: 'Europe/Lisbon', viewport: { width: 320, height: 700 } });

test('F1 usa o dia anterior em Brasília, pede confirmação e evita duplicar', async ({ page }) => {
  const data = exampleData();
  const path = '/notifications/custom';
  data['/f1/sessions/next'][0].date = '2030-08-11T03:05:00Z';
  const calls = await mockApp(page, data);
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Avisar 10 min antes' });
  await expect(trigger).toBeVisible();
  expect(calls).not.toContain(path);
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Lembrete da sessão' });
  const confirm = dialog.getByRole('button', { name: 'Confirmar lembrete' });
  await expect(confirm).toBeVisible();
  await expect(dialog).toContainText('23:55');
  expect(data[path]).toBeUndefined();
  await confirm.click();
  await expect(dialog.getByRole('status')).toContainText('Lembrete ativo');
  expect(data[path]).toHaveLength(1);
  expect(data[path][0]).toMatchObject({
    time: '23:55', specificDate: '2030-08-10', enabled: true, sendTelegram: false, recurrence: 'ONCE',
  });
  await page.keyboard.press('Escape');
  await trigger.click();
  await expect(dialog.getByRole('status')).toContainText('Lembrete ativo');
  await expect(confirm).toHaveCount(0);
  await dialog.getByRole('link', { name: 'Gerenciar lembretes' }).click();
  await expect(page.getByRole('tab', { name: 'Lembretes' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText(data[path][0].title, { exact: true })).toBeVisible();
  expect(calls).not.toContain('/notifications');
  expect(data[path]).toHaveLength(1);
});

test('a sessão iminente ou ao vivo não oferece aviso atrasado', async ({ page }) => {
  const data = exampleData();
  data['/f1/sessions/next'][0].date = new Date(Date.now() + 5 * 60_000).toISOString();
  const calls = await mockApp(page, data);
  await page.goto('/f1');
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Avisar 10 min antes' })).toHaveCount(0);
  data['/f1/sessions/next'][0].status = 'Ao vivo';
  await page.reload();
  await expect(page.getByText('Sessão em andamento')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Avisar 10 min antes' })).toHaveCount(0);
  expect(calls).not.toContain('/notifications/custom');
});

test('uma aba aberta vira o dia e encerra o aviso no minuto do agendamento', async ({ page }) => {
  const data = exampleData();
  await page.clock.install({ time: new Date('2030-12-31T23:59:24Z') });
  data['/f1/sessions/next'][0].date = '2031-01-01T00:10:54Z';
  const calls = await mockApp(page, data);
  await page.goto('/');
  await expect(page.locator('.os-welcome p')).toContainText('31 de dezembro');
  const trigger = page.getByRole('button', { name: 'Avisar 10 min antes' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Lembrete da sessão' });
  await expect(dialog.getByRole('button', { name: 'Confirmar lembrete' })).toBeVisible();
  await page.clock.fastForward(40_000);
  await expect(dialog.getByRole('status')).toContainText('já passou');
  await expect(trigger).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.os-welcome p')).toContainText('1 de janeiro');
  expect(calls.filter(p => p === '/notifications/custom')).toHaveLength(1);
  expect(data['/notifications/custom']).toBeUndefined();
});

test('na hora repetida em Lisboa, o painel aguarda a próxima hora sem consultar o relógio em ciclo', async ({ page }) => {
  // 01:30 local, pela segunda vez no dia da saída do horário de verão.
  await page.clock.setFixedTime(new Date('2026-10-25T01:30:00Z'));
  await page.addInitScript(() => {
    const schedule = window.setTimeout.bind(window);
    window.hourTimers = { next: false, immediate: 0 };
    window.setTimeout = (task, delay, ...args) => {
      if (delay === 30 * 60_000) window.hourTimers.next = true;
      if (delay === 1) window.hourTimers.immediate++;
      return schedule(task, delay, ...args);
    };
  });
  await mockApp(page);
  await page.goto('/');
  await expect(page.locator('.os-welcome p')).toContainText('25 de outubro');
  await page.waitForLoadState('networkidle');
  const timers = await page.evaluate(() => window.hourTimers);
  expect(timers.immediate).toBeLessThan(10);
  expect(timers.next).toBe(true);
});
