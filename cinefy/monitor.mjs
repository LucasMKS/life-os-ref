import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync,renameSync,existsSync,readdirSync,unlinkSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';

const config = '/control/config.json', report = '/reports/status.json';
const read = path => existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) : {};
let state = read(report);
function save(change) {
  state = {...state, ...change, heartbeat:Date.now()};
  writeFileSync(report+'.tmp',JSON.stringify(state));
  renameSync(report+'.tmp',report);
}
let child;
function stop() {
  if (child?.pid) { try { process.kill(-child.pid,'SIGKILL'); } catch {} }
}
process.on('SIGTERM',()=>{stop();process.exit(0);});
async function check(id) {
  let result = 'error';
  child = spawn(process.execPath,['capture.mjs','--watch'],{
    detached:true, stdio:['ignore','pipe','ignore'],env:{...process.env,JOB:id}
  });
  const start = Date.now();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data',data=>{
    if (data.includes('EM REPRODUÇÃO')) { result='unsupported'; save({state:'recording'}); }
    if (data.includes('OFFLINE')) result='offline';
    if (data.includes('RESTRITO')) result='restricted';
    if (data.includes('INCOMPATÍVEL') || data.includes('PLAYER PARADO')) result='unsupported';
    if (data.includes('INDETERMINADO')) result='unknown';
  });
  const timer=setInterval(()=>{
    if (read(config).id!==id || Date.now()-start>95000) stop();
  },1000);
  await new Promise(resolve=>child.once('close',resolve));
  clearInterval(timer);
  child=null;
  return result;
}
let next=0;
for (;;) {
  const cfg=read(config);
  if (state.id!==cfg.id) {
    save({id:cfg.id, state:cfg.enabled?'starting':'paused', completed:false});
    next=0;
  }
  if (cfg.enabled && !state.completed && Date.now()>=next) {
    const name='yayah-'+cfg.id+'.webm';
    const path='/out/'+name;
    for (const f of readdirSync('/out')) {
      if (/^yayah-[a-f0-9-]+\.webm\.part$/.test(f)) unlinkSync('/out/'+f);
    }
    save({state:'checking'});
    const result=existsSync(path)?'saved':await check(cfg.id);
    if (existsSync(path)) {
      save({completed:true,state:'saved',name,checked:Date.now()});
      console.log('Amostra validada. Monitor pausado.');
    } else if (read(config).id===cfg.id) {
      save({state:result,checked:Date.now()});
      next=Date.now()+(result==='offline'?120000:300000);
    }
  }
  if (Date.now()-state.heartbeat>=30000) save({});
  await wait(2000);
}
