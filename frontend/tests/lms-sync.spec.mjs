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

test('cancelar revisão aguarda confirmação e restaura apenas episódios do progresso anterior', async ({page}) => {
  const data = exampleData();
  const show = data['/gaming/radar/episodes/to-watch'][0];
  Object.assign(show,{rewatching:true,rewatchCount:1,canRestoreRewatch:true});
  await mockApp(page,data);
  let release;
  const response = new Promise(resolve=>{release=resolve;});
  await page.route('**/gaming/radar/series/cancel-rewatch*', async route=>{
    if (route.request().method()!=='POST') return route.fallback();
    await response;
    Object.assign(show,{rewatching:false,rewatchCount:0,unwatchedCount:2});
    return route.fallback();
  });
  await page.goto('/media');
  const cancel=page.getByRole('button',{name:'Cancelar revisão'});
  const confirm=page.waitForEvent('dialog');
  const click=cancel.click();
  const dialog=await confirm;
  expect(dialog.message()).toContain('restaurar os episódios e as datas anteriores');
  await dialog.accept();
  await click;
  await expect(cancel).toBeDisabled();
  await expect(page.getByText('5 pendentes',{exact:true})).toBeVisible();
  release();
  await expect(page.getByText('2 pendentes',{exact:true})).toBeVisible();
  await expect(cancel).toHaveCount(0);
});
