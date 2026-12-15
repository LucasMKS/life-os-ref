import { test, expect } from '@playwright/test';
import { readingCalendarPage, summarizeReading } from '../src/components/reading/reading-calendar.ts';
import { exampleData, mockApp } from './fixtures.mjs';

test('ritmo diário agrupa várias sessões e permite editar apenas hoje e ontem', () => {
  const result = summarizeReading({
    status: 'READING', totalPages: 120, readPages: 40, sessions: [
      { sessionDate: '2024-02-28T11:00:00', pagesRead: 5 },
      { sessionDate: '2024-02-28T18:00:00', pagesRead: 10 },
      { sessionDate: '2024-02-29T09:00:00', pagesRead: 25 },
      { sessionDate: 'inválida', pagesRead: 4 },
    ],
  }, '2024-03-01');
  expect(result.activeDays).toBe(2);
  expect(result.estimate).toMatchObject({ avg: 20, days: 4 });
  const page = readingCalendarPage(result, null);
  expect(page.days).toHaveLength(30);
  expect(page.days.filter(Boolean).map(day => [day.dateKey, day.pages, day.isEditable])).toEqual([
    ['2024-02-28', 15, false], ['2024-02-29', 25, true], ['2024-03-01', 0, true],
  ]);
  expect(page.pagePagesTotal).toBe(40);
  expect(readingCalendarPage(summarizeReading({ status: 'WANT_TO_READ' }, '2024-03-01'), 0).notStarted).toBe(true);
});

test('um histórico extenso mantém somente 30 células e abre no período mais recente', () => {
  const sessions = Array.from({ length: 100000 }, () => ({ sessionDate: '2026-01-01', pagesRead: 1 }));
  const result = summarizeReading({ status: 'READING', startedAt: '1990-01-01', sessions }, '2026-01-01');
  const page = readingCalendarPage(result, null);
  expect(page.totalPages).toBeGreaterThan(400);
  expect(page.page).toBe(page.totalPages - 1);
  expect(page.days).toHaveLength(30);
  expect(page.days.filter(Boolean).at(-1)).toMatchObject({ dateKey: '2026-01-01', pages: 100000 });
  expect(readingCalendarPage(result, 0).days[0].dateKey).toBe('1990-01-01');
});

test('detalhes preservam a resenha ao paginar e voltam à estante mesmo por link direto', async ({ page }) => {
  const data = exampleData();
  const date = new Date();
  Object.assign(data['/reading/books/1'], {
    review: 'Gostei do final', startedAt: '2001-01-01', rating: 4,
    notes: Array.from({ length: 500 }, (_, i) => ({
      id: String(i), createdAt: date.toISOString(), note: 'Trecho anotado ' + i, noteType: 'NOTE',
    })),
  });
  await mockApp(page, data);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/reading/1');
  await expect(page.locator('.os-reading-days > *')).toHaveCount(30);
  await expect(page.getByText(/^Trecho anotado /)).toHaveCount(24);
  await page.getByRole('button', { name: /Mostrar mais anotações/ }).click();
  await expect(page.getByText(/^Trecho anotado /)).toHaveCount(48);
  const review = page.getByLabel('Resenha do livro');
  await expect(review).toHaveValue('Gostei do final');
  await review.fill('Continuar a resenha');
  await page.getByLabel('Página anterior').click();
  await expect(page.getByLabel('Próxima página')).toBeEnabled();
  await expect(review).toHaveValue('Continuar a resenha');
  await page.getByRole('button', { name: /Voltar para a estante/i }).click();
  await expect(page).toHaveURL(/\/reading$/);
});
