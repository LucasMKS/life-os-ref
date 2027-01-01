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
test('retrospectiva da estante separa anos e metas', async ({page}) => {
  await page.clock.setFixedTime(new Date('2027-02-01T12:00:00Z'));
  const {exampleData} = await import('./fixtures.mjs');
  const data = exampleData();
  data['/reading/library'].forEach((book,i) => Object.assign(book,{
    status:'READ', finishedAt:['2026-12-31T23:59:00','2027-01-01T00:00:00',null][i]
  }));
  await mockApp(page,data);
  await page.route('**/reading/goal?*', route => route.fulfill({json:{
    configured:!route.request().url().includes('2025'),targetBooks:1
  }}));
  await page.goto('/reading');
  await page.getByRole('button',{name:'Retrospectiva 2026'}).click();
  await expect(page.getByText('1 livro concluído em 2026')).toBeVisible();
  await expect(page.getByText(/Meta atingida \(100%\)/)).toBeVisible();
  await page.getByRole('button',{name:/← 2025/}).click();
  await expect(page.getByText(/Meta padrão de 1 livro/)).toBeVisible();
  await expect(page.getByText('0 livros concluídos em 2025')).toBeVisible();
});
test('retrospectiva aberta com 16 livros e cinco anotações', async ({page}) => {
  await page.clock.setFixedTime(new Date('2027-02-01T12:00:00Z'));
  const {exampleData} = await import('./fixtures.mjs');
  const data = exampleData();
  data['/reading/library'] = Array.from({length:16}, (_,i)=>({
    ...data['/reading/library'][0], id:String(i+1), title:'Título longo '.repeat(8),
    status:'READ', finishedAt:'2026-12-15T12:00:00'
  }));
  data['/reading/stats/recent-notes'] = Array.from({length:5}, (_,i)=>({
    id:i+1, bookId:1, bookTitle:'Livro', note:'Comentário '.repeat(25), createdAt:'2026-12-15T12:00:00'
  }));
  await page.setViewportSize({width:1600,height:900});
  await mockApp(page,data);
  await page.goto('/reading');
  await page.getByRole('button',{name:'Retrospectiva 2026'}).click();
  await expect(page.getByText(/Meta superada em 4/)).toBeVisible();
  await expect(page.locator('.os-recent-notes a')).toHaveCount(5);
  const heights = await page.locator('.os-reading-summary > section').evaluateAll(nodes=>nodes.map(n=>n.clientHeight));
  expect(heights[0]).toBe(heights[1]);
  expect(await page.locator('.os-recent-notes').evaluate(n=>n.clientHeight>150 && n.clientHeight<n.scrollHeight)).toBe(true);
  for(const width of [1600, 768, 360, 320]){
    await page.setViewportSize({width,height:800});
    expect(await page.locator('.os-recap').evaluate(n=>n.scrollWidth<=n.clientWidth)).toBe(true);
  }
});
