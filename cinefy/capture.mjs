import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir, open, rename, stat } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';

const mode = process.argv[2] ?? '--check';
if (!['--check','--watch','--test'].includes(mode)) throw Error('Modo inválido');
const test = mode === '--test';
const url = test ? 'https://fixture.invalid/yayah/live' : 'https://cinefy.gg/yayah/live';
const out = process.env.JOB ? new URL('file:///out/') : new URL('./amostras/', import.meta.url);
const report = msg => console.log(new Date().toISOString(), msg);
const timeout = test ? 4000 : 30000;

async function inspect(page) {
  if (page.url().split(/[?#]/)[0] !== url) return 'REDIRECIONADO';
  return page.evaluate(() => {
    const text = document.body.innerText;
    if (/yayah está offline/i.test(text)) return 'OFFLINE';
    if (/exclusivo para assinantes|inscreva-se para assistir|faça login para assistir/i.test(text)) return 'RESTRITO';
    const videos = [...document.querySelectorAll('video')].filter(v => {
      const box = v.getBoundingClientRect();
      return box.width >= 200 && box.height >= 110 && v.checkVisibility();
    });
    if (!/\byayah\b/i.test(text) || !/ao vivo|\blive\b/i.test(text) || videos.length !== 1) return 'INDETERMINADO';
    const v = videos[0];
    if (v.mediaKeys || !v.captureStream) return 'INCOMPATÍVEL';
    window.pocPlayer = v;
    return v.readyState >= 2 && !v.paused && !v.ended ? 'EM REPRODUÇÃO' : 'PLAYER PARADO';
  });
}

async function record(page) {
  const startTime = Date.now();
  const started = await page.evaluate(duration => {
    const video = window.pocPlayer;
    if (!video || video.mediaKeys || video.paused) return false;
    const stream = video.captureStream();
    const tracks = stream.getTracks();
    if (!stream.getVideoTracks().length || !stream.getAudioTracks().length ||
        tracks.some(t => t.muted || t.readyState !== 'live')) return false;
    const rec = new MediaRecorder(stream, { mimeType:'video/webm;codecs=vp8,opus', videoBitsPerSecond:2500000 });
    const state = window.pocResult = { chunks:[], done:false, error:false };
    const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
    rec.ondataavailable = e => { if (e.data.size) state.chunks.push(e.data); };
    rec.onerror = () => { state.error = true; };
    rec.onstop = () => { state.done = true; tracks.forEach(t => t.stop()); };
    video.addEventListener('ended', stop, {once:true});
    video.addEventListener('encrypted', () => {state.error=true;stop()}, {once:true});
    rec.start(1000);
    setTimeout(stop, duration);
    return true;
  }, timeout);
  if (!started) throw Error('O player não disponibilizou áudio e vídeo para captura.');
  await mkdir(out, {recursive:true});
  const name = (test ? 'sintetico-' : 'yayah-') + (process.env.JOB || Date.now()) + '.webm';
  const partial = new URL(name + '.part', out);
  const file = await open(partial,'wx');
  try {
    const limit = Date.now() + timeout + 12000;
    let size = 0;
    for (;;) {
      await wait(250);
      const result = await page.evaluate(async () => {
        const state = window.pocResult;
        const chunk = state.chunks.shift();
        if (!chunk) return {done:state.done,error:state.error};
        const reader = new FileReader();
        const data = await new Promise((resolve,reject) => {
          reader.onload = () => resolve(reader.result.split(',').at(-1));
          reader.onerror = reject;
          reader.readAsDataURL(chunk);
        });
        return {data};
      });
      if (result.error || Date.now() > limit) throw Error('A captura foi interrompida.');
      if (result.done) break;
      if (result.data) {
        const bytes = Buffer.from(result.data,'base64');
        size += bytes.length;
        if (size > 32000000) throw Error('Amostra excedeu o limite.');
        await file.writeFile(bytes);
      }
    }
  } finally { await file.close(); }
  const {fileURLToPath} = await import('node:url');
  const streams = JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames','-show_entries','stream=codec_type,codec_name,nb_read_frames','-of','json',fileURLToPath(partial)])).streams;
  for (const type of ['audio','video']) assert(streams.some(s => s.codec_type === type && Number(s.nb_read_frames)>0));
  if (!test && Date.now() - startTime < timeout - 500) throw Error('Amostra curta');
  if (!test && streams.some(s => s.codec_type === 'video' && Number(s.nb_read_frames) < 30)) throw Error('Vídeo incompleto');
  await rename(partial, new URL(name,out));
  report({name, bytes:(await stat(new URL(name,out))).size, streams});
}

async function fixture(page) {
  const clip = execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=640x360:rate=24','-f','lavfi','-i','sine=frequency=440','-t','8','-c:v','libvpx','-deadline','realtime','-c:a','libopus','-f','webm','pipe:1'],{maxBuffer:5000000});
  await page.route('**/*', route => route.fulfill({contentType:'text/html; charset=utf-8',body:'<body>yayah está offline</body>'}));
  await page.goto(url);
  assert.equal(await inspect(page),'OFFLINE');
  await page.evaluate(() => document.body.innerText = 'Yayah - exclusivo para assinantes');
  assert.equal(await inspect(page),'RESTRITO');
  await page.evaluate(data => {
    document.body.innerHTML = '<h1>Yayah AO VIVO</h1><video width="640" height="360" muted autoplay playsinline></video>';
    document.querySelector('video').src = URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'video/webm'}));
  },clip.toString('base64'));
  await page.waitForFunction(()=>document.querySelector('video').currentTime > 0.1);
}

const browser = await chromium.launch(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'chrome'});
try {
  const page = await browser.newPage({locale:'pt-BR',permissions:[],acceptDownloads:false});
  {
    if (test) await fixture(page);
    else {
      const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:25000});
      if (!response?.ok()) throw Error('HTTP '+response?.status());
      await wait(5000);
    }
    let state = await inspect(page);
    if (state === 'PLAYER PARADO' && mode === '--watch') {
      await page.evaluate(async()=>{const v=window.pocPlayer;v.muted=true;await v.play().catch(()=>{});});
      await wait(2000);
      state=await inspect(page);
    }
    report(state);
    if (test) assert.equal(state,'EM REPRODUÇÃO');
    if (state === 'EM REPRODUÇÃO' && mode !== '--check') await record(page);

  }
} finally { await browser.close(); }



