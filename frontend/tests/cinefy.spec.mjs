import { expect, test } from '@playwright/test';
import { mockApp } from './fixtures.mjs';
test('Cinefy no celular', async ({page})=>{
  await page.setViewportSize({width:360,height:800});
  await mockApp(page);
  let enabled=true;
  await page.route('**/cinefy-dvr', route=>{
    const action=route.request().headers()['x-cinefy-action'];
    if(action) enabled=action==='arm';
    return route.fulfill({json:{enabled,state:enabled?'offline':'paused',checked:Date.now(),heartbeat:Date.now()}});
  });
  await page.goto('/gaming?tab=dvr');
  const pause=page.getByRole('button',{name:'Pausar monitor'});
  await pause.click();
  await page.getByRole('button',{name:'Ativar para uma amostra'}).click();
  await expect(pause).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
