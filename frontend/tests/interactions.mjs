// A local stress test of the production build. These samples are diagnostic,
// not field measurements of users' devices or network quality.
import { chromium } from '@playwright/test';
import { exampleData, mockApp } from './fixtures.mjs';
import setup from './server.mjs';

const close = await setup();
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const rate = Number(process.env.CPU || 4);
  const data = exampleData();
  data['/notes'] = Array.from({ length: 1000 }, (_, n) => ({
    ...data['/notes'][0], id: String(n), title: 'Anotação ' + n,
    content: 'Registro de viagem. '.repeat(40) + ' Barraca ' + n, pinned: false,
  }));
  data['/reading/library'] = Array.from({ length: 1000 }, (_, n) => ({
    ...data['/reading/library'][1], id: String(n), title: 'Título ' + n,
  }));
  const scenarios = [
    { path: '/', ready: '.os-countdown' },
    { path: '/notes', ready: '.os-show-more', input: 'Buscar por título ou conteúdo', term: 'barraca 999' },
    { path: '/reading', ready: '.os-show-more', input: 'Filtrar minha estante', term: 'título 999' },
  ];
  for (const { path, ready, input, term } of scenarios) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await mockApp(page, data);
    await page.goto('http://127.0.0.1:4176' + path);
    await page.locator(ready).first().waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      window.samples = { tasks: [], inputs: [], frames: [] };
      new PerformanceObserver(list => {
        window.samples.tasks.push(...list.getEntries().map(item => Math.round(item.duration)));
      }).observe({ type: 'longtask' });
      document.addEventListener('input', () => {
        const start = performance.now();
        requestAnimationFrame(() => setTimeout(() => {
          window.samples.inputs.push(Math.round(performance.now() - start));
        }, 0));
      }, true);
    });
    if (input) {
      await page.getByLabel(input).pressSequentially(term, { delay: 90 });
      await page.getByText(path === '/notes' ? 'Anotação 999' : 'Título 999', { exact: true }).first().waitFor();
    } else {
      await page.evaluate(async () => {
        let before, rendered;
        const started = performance.now();
        for (let i = 0; ; i++) {
          const now = await new Promise(requestAnimationFrame);
          if (before) window.samples.frames.push(Math.round(now - before));
          before = now;
          if (i < 120) window.scrollBy(0, 25);
          // Observe the actual widgets, not just the end of the scroll command.
          if (!rendered && document.querySelector('.os-cell-balance figure') &&
              !document.querySelector('.os-cell .os-placeholder')) {
            rendered = now;
            window.samples.ready = Math.round(now - started);
          }
          if (i >= 119 && rendered && now - rendered > 250) break;
          if (now - started > 10000) throw new Error('Cartões não carregaram em 10 s');
        }
      });
    }
    await page.waitForTimeout(250);
    const samples = await page.evaluate(() => window.samples);
    const sorted = (input ? samples.inputs : samples.frames).sort((a,b) => a-b);
    console.log(JSON.stringify({
      path, cpu: rate, scenario: input ? 'input to next frame + timer' : 'gap between scroll frames',
      samples: sorted.length, lastCardMs: samples.ready, medianMs: sorted[Math.floor(sorted.length / 2)],
      p95Ms: sorted[Math.ceil(0.95 * sorted.length) - 1], maxMs: sorted.at(-1), longTasksMs: samples.tasks,
    }));
    await page.close();
  }
} finally {
  await browser?.close();
  await close();
}
