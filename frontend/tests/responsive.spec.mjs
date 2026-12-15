import { expect, test } from '@playwright/test';
import { exampleData, mockApp } from './fixtures.mjs';

const paths = [
  '/', '/login', '/notes', '/reading', '/reading/1', '/finance', '/media',
  '/travel', '/travel/1', '/sports', '/sports/favoritos', '/f1', '/gaming', '/notifications',
  '/notifications?tab=settings', '/notifications?tab=custom'
];

async function layout(page, width, height) {
  await page.setViewportSize({ width, height });
  return page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const root = document.documentElement;
    const w = root.clientWidth;
    const failures = [];
    if (root.scrollWidth > w + 1) failures.push('documento com ' + root.scrollWidth + 'px');
    for (const el of document.querySelectorAll('main button, main a, main input, main select, main textarea, dialog[open] button, main h1, main h2')) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2 || getComputedStyle(el).visibility === 'hidden') continue;
      let outside = rect.left < -2 || rect.right > w + 2;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const overflow = getComputedStyle(p).overflowX;
        if (overflow === 'auto' || overflow === 'scroll') {
          outside = false; // A local carousel can scroll inside its own bounds.
          break;
        }
        if (overflow === 'hidden' || overflow === 'clip') {
          const box = p.getBoundingClientRect();
          if (rect.left < box.left - 2 || rect.right > box.right + 2) {
            outside = true;
            break;
          }
        }
      }
      if (outside) failures.push(el.tagName + ' ' + (el.innerText || el.title || el.placeholder || el.ariaLabel || el.className).trim().slice(0, 45));
    }
    return { failures: [...new Set(failures)], bottom: !!document.querySelector('.os-bottom')?.offsetHeight };
  });
}

for (const path of paths) {
  test('sem corte horizontal ou controle fora da tela em ' + path, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await mockApp(page);
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await page.waitForLoadState('networkidle');
    const problems = {};
    for (const width of [320, 390, 640, 768, 1024, 1280, 1440]) {
      const { failures, bottom } = await layout(page, width, width === 640 ? 360 : 844);
      if (bottom !== (path !== '/login' && width < 768)) failures.push('navegação incorreta');
      if (failures.length) problems[width] = failures;
    }
    expect({ problems, errors }).toEqual({ problems: {}, errors: [] });
  });
}

test('painel ajustável em paisagem e retorno do foco pelo teclado', async ({ page }) => {
  await mockApp(page);
  await page.goto('/');
  await page.setViewportSize({ width: 640, height: 360 });
  const edit = page.getByRole('button', { name: 'Personalizar painel' });
  await edit.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  for (const width of [320, 390, 640, 768, 1440]) {
    const { failures } = await layout(page, width, width === 640 ? 360 : 720);
    expect.soft(failures, 'largura ' + width).toEqual([]);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('combobox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
});

test('ao editar a primeira nota, mudar o filtro não troca o destino do salvamento', async ({ page }) => {
  const data = exampleData();
  data['/notes'].push({ ...data['/notes'][0], id: '2', pinned: false, title: 'Compras', content: 'Leite' });
  await mockApp(page, data);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/notes');
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByPlaceholder('Conteúdo da nota...').fill('Horário atualizado');
  await page.getByLabel('Buscar por título ou conteúdo').fill('Compras');
  await expect(page.getByRole('button', { name: /Agenda do fim de semana/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Compras/ })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByPlaceholder('Conteúdo da nota...')).toHaveValue('Horário atualizado');
  const submitted = page.waitForRequest(req => req.method() === 'PUT' && req.url().includes('/notes/'));
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  const request = await submitted;
  expect(new URL(request.url()).pathname).toMatch(/\/notes\/1$/);
  expect(request.postDataJSON()).toMatchObject({ title: 'Agenda do fim de semana', content: 'Horário atualizado' });
});

test('nomes, títulos e destinos extensos mantêm os controles acessíveis', async ({ page }) => {
  const data = exampleData();
  const long = 'Interlagos'.repeat(14);
  data['/reading/library'][0].title = long;
  data['/reading/library'][0].author = long;
  data['/f1/sessions/next'][0].meetingName = 'Grande Prêmio Internacional de ' + long;
  data['/gaming/radar/episodes/to-watch'][0].title = long;
  data['/gaming/steam/profile'].personaName = long;
  data['/lms-filmes/movies/popular'].results[0].title = long;
  data['/travel/trips'][0].destination = long;
  data['/finance/subscriptions'][0].name = long;
  data['/notifications'][0].message = long;
  data['/notes'][0].title = long;
  data['/notes'][0].content = long + '\n\n# ' + long;
  await mockApp(page, data);
  await page.context().addCookies([{
    url: 'http://127.0.0.1:4176', name: 'user_data', value: encodeURIComponent(JSON.stringify({ nickname: long })),
  }]);
  const problems = {};
  for (const path of ['/', '/notes?note=1', '/media', '/travel', '/travel/1', '/reading', '/finance', '/gaming', '/notifications', '/f1']) {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await page.waitForLoadState('networkidle');
    for (const width of [320, 768, 1280]) {
      const { failures } = await layout(page, width, 760);
      if (failures.length) problems[path + ' ' + width] = failures;
    }
  }
  expect(problems).toEqual({});
});
