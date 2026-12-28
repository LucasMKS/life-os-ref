import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';

const owner = process.env.CINEFY_OWNER;
if (!owner || owner === 'unknown') throw Error('Configure CINEFY_OWNER');
function read(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) : {};
}
function status() {
  const cfg = read('/control/config.json');
  const report = read('/reports/status.json');
  const uploaded = read('/drive/last.json');
  const current = cfg.id && cfg.id === report.id;
  const enabled = !!cfg.enabled && !(current && report.completed);
  return {
    enabled, state: current ? report.state : enabled ? 'starting' : 'paused',
    checked: report.checked ?? null,
    lastUpload: uploaded.name ?? null,
    pending: existsSync('/drive/pending') || Boolean(report.name && report.name !== uploaded.name),
    heartbeat: report.heartbeat ?? null
  };
}
createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  const send = (code,body={}) => {res.writeHead(code); res.end(JSON.stringify(body));};
  if (req.url !== '/cinefy-dvr') return send(404);
  if (!['GET','POST'].includes(req.method)) return send(405);
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) return send(401);
  try {
    // Only trust the identity returned by LifeOS, never a user ID from the browser.
    const auth = await fetch('http://backend:8080/api/v1/notifications/settings',{
      headers:{authorization}, redirect:'error',signal:AbortSignal.timeout(5000)
    });
    if (!auth.ok) return send(auth.status === 401 || auth.status === 403 ? auth.status : 503);
    if (String((await auth.json()).userId) !== owner) return send(403);
    if (req.method === 'POST') {
      const action=req.headers['x-cinefy-action'];
      if (!['arm','pause'].includes(action)) return send(400);
      const before = status();
      if ((action === 'arm') !== before.enabled) {
        if (action === 'arm' && before.pending) return send(409);
        writeFileSync('/control/config.tmp',JSON.stringify({enabled:action==='arm',id:randomUUID()}));
        renameSync('/control/config.tmp','/control/config.json');
      }
    }
    send(200,status());
  } catch {send(503);}
}).listen(8099,'0.0.0.0');
