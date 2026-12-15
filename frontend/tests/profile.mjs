// Comparação local do build de produção. Para a mesma máquina e o mesmo conjunto de dados.
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { gzipSync } from 'node:zlib';
import { mkdir, readFile } from 'node:fs/promises';
import { mockApp } from './fixtures.mjs';

const server = await preview({ preview: { host: '127.0.0.1', port: 4176, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const paths = process.argv.slice(2);
  const dir = 'test-results/profile';
  await mkdir(dir, { recursive: true });
  for (const path of paths.length ? paths : ['/']) {
    for (const width of (process.env.WIDTHS || '390,1440').split(',').map(Number)) {
      const page = await browser.newPage({
        viewport: { width, height: Number(process.env.HEIGHT || 880) },
        timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce',
      });
      if (process.env.THEME) await page.addInitScript(theme => localStorage.setItem('lifeos:theme', theme), process.env.THEME);
      const errors = [];
      const calls = await mockApp(page);
      if (process.env.CPU) {
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU) });
      }
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(verbose => {
        window.metrics = { tasks: [], cls: 0, lcp: 0 };
        if (verbose) window.metrics.moves = [];
        for (const type of ['longtask', 'layout-shift', 'largest-contentful-paint']) {
          new PerformanceObserver(entries => {
            for (const entry of entries.getEntries()) {
              if (type === 'longtask') window.metrics.tasks.push(Math.round(entry.duration));
              if (type === 'layout-shift' && !entry.hadRecentInput) {
                window.metrics.cls += entry.value;
                if (verbose) window.metrics.moves.push([Number(entry.value.toFixed(4)),
                  ...entry.sources.slice(0, 2).map(({ node }) => node?.className?.toString().slice(0, 56))]);
              }
              if (type === 'largest-contentful-paint') window.metrics.lcp = Math.round(entry.startTime);
            }
          }).observe({ type, buffered: true });
        }
      }, Boolean(process.env.DETAILS));
      await page.goto('http://127.0.0.1:4176' + path);
      await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(350);
      const metrics = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const scripts = performance.getEntriesByType('resource').map(r => new URL(r.name).pathname).filter(name => name.startsWith('/assets/') && name.endsWith('.js'));
        const overflow = [...document.querySelectorAll('main *')].filter(el => {
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || (rect.right <= w + 1 && rect.left >= -1)) return false;
          for (let p = el.parentElement; p && p.tagName !== 'MAIN'; p = p.parentElement) {
            if (['auto','scroll','hidden','clip'].includes(getComputedStyle(p).overflowX)) return false;
          }
          return true;
        }).map(el => (el.tagName + ' ' + el.textContent.trim().slice(0, 32)));
        return { ...window.metrics, cls: +window.metrics.cls.toFixed(3), scripts: [...new Set(scripts)], dom: document.querySelectorAll('*').length, overflow: overflow.slice(0, 4) };
      });
      const { scripts, ...rest } = metrics;
      let js = 0, gzip = 0;
      for (const script of scripts) {
        const bytes = await readFile('dist' + script);
        js += bytes.length;
        gzip += gzipSync(bytes).length;
      }
      console.log(JSON.stringify({ path, width, js, gzip, calls: calls.length, ...rest, errors: errors.slice(0, 2) }));
      if (process.env.DETAILS) console.log({ scripts, calls });
      if (process.env.FOLD) {
        await page.locator(process.env.FOLD).first().evaluate(el => el.scrollIntoView({ block: 'center' }));
        if (process.env.FOLD === '.os-cell-balance') {
          await page.locator('.os-cell-balance figure').waitFor({ state: 'visible', timeout: 6000 });
        }
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(350);
      }
      const name = path.slice(1).replace(/[^a-zA-Z0-9_-]+/g, '-') || 'home';
      await page.screenshot({ path: dir + '/' + name + '-' + width + '.png', fullPage: process.env.FULL === '1' });
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
