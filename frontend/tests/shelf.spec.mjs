import { test, expect } from '@playwright/test';
import { mockApp } from './fixtures.mjs';

test('ordenação da estante por teclado e toque', async ({page}) => {
  await mockApp(page);
  await page.goto('/reading');
  const trigger = page.getByRole('button', {name:/Ordenar estante/});
  await trigger.click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAccessibleName(/Maior nota/);
  await page.setViewportSize({width:360,height:800});
  await trigger.click();
  await expect(page.getByRole('menuitemradio',{checked:true})).toHaveText('Maior nota');
  await page.getByRole('menuitemradio',{name:/Título/}).click();
  await expect(trigger).toHaveAccessibleName(/Título/);
  await trigger.click();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
test('edição da meta na estante não cobre a barra de progresso', async ({page}) => {
  await mockApp(page);
  await page.goto('/reading');
  await page.getByRole('button',{name:'Ajustar meta'}).click();
  for (const width of [1440, 900, 360, 320]) {
    await page.setViewportSize({width,height:800});
    await expect(page.getByLabel('Meta anual de livros')).toBeVisible();
    const overlap = await page.locator('.os-goal').evaluate(goal => {
      const bar = goal.lastElementChild.getBoundingClientRect();
      return [...goal.querySelectorAll('input, button')].some(el => {
        const r = el.getBoundingClientRect();
        return r.right > innerWidth || (r.left < bar.right && r.right > bar.left && r.top < bar.bottom && r.bottom > bar.top);
      });
    });
    expect(overlap).toBe(false);
  }
});
