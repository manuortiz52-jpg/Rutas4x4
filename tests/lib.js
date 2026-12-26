/* Utilidades de prueba: sirve la app, la abre con tamaño de iPhone, y simula GPS, voz, servidor de datos y grupo. */
const {chromium, devices} = require('playwright'); const http=require('http'), fs=require('fs'), path=require('path');
const ROOT=path.join(__dirname,'..'), MT={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/json'};
exports.ROOT=ROOT;
exports.serve=(edit)=>new Promise(r=>{ const s=http.createServer((q,a)=>{ let p=decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p+='index.html';
  const f=path.join(ROOT,p); if (!fs.existsSync(f)){ a.writeHead(404); return a.end(); } let b=fs.readFileSync(f); if (edit) b=edit(p,b); a.writeHead(200,{'content-type':MT[path.extname(f)]||'text/plain'}); a.end(b); }).listen(0,()=>{ s.url='http://localhost:'+s.address().port+'/'; r(s); }); });
let browser; exports.close=()=>browser?.close();
exports.open=async(url,o={})=>{ browser ||= await chromium.launch(); const {defaultBrowserType,...d}=devices['iPhone 14'];
  const x=await browser.newContext({...d,...(o.ctx||{}),serviceWorkers:o.sw?'allow':'block'}); const zone={elements:[],hits:0,queries:[]}, errs=[];
  await x.route(u=>!u.href.startsWith('http://localhost'),r=>{ if (/interpreter/.test(r.request().url())){ zone.hits++; zone.queries.push(decodeURIComponent(r.request().postData()||'')); return r.fulfill({json:{elements:zone.elements}}); }
    if (o.net){ const j=o.net(r.request().url()); if (j) return r.fulfill(j); } return r.abort(); });
  if (o.mqtt) await x.route('**/vendor/mqtt.min.js',r=>r.fulfill({contentType:'text/javascript',body:`window.__pub=[];window.__net=true;window.mqtt={connect:()=>{const h={};const c={get connected(){return __net},on(e,f){h[e]=f;if(e==='connect')setTimeout(()=>__net&&f(),10)},subscribe(){},end(){},publish(t,m,p,cb){__pub.push({t,len:m.length,retain:p.retain});cb&&cb()}};window.__mq=h;return c}}`}));
  await x.addInitScript(S=>{ window.__w=new Map(); let n=0; window.__say=[]; window.__one=null; let off=0; const D=Date.now.bind(Date); Date.now=()=>D()+off; window.__adv=ms=>{off+=ms};
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition(ok,er){__w.set(++n,{ok,er});return n},clearWatch(i){__w.delete(i)},getCurrentPosition(ok,er){ __one?ok({coords:__one}):er&&er({code:3}) }}});
    window.__fix=(la,lo,sp=8,acc=8,hd=null,al=900)=>{ off+=2500; for (const w of [...__w.values()]) w.ok({coords:{latitude:la,longitude:lo,speed:sp,accuracy:acc,heading:hd,altitude:al}}); };
    window.__run=P=>{ for (const q of P) __fix(...q); }; window.__gerr=c=>{ for (const w of __w.values()) w.er({code:c}); };
    if (window.DeviceMotionEvent) DeviceMotionEvent.requestPermission=async()=>window.__motion||'granted';
    speechSynthesis.speak=u=>{ __say.push(u.text); };
    if (S && !localStorage.getItem('r4x4.v1')) localStorage.setItem('r4x4.v1',JSON.stringify(S)); },
    {intro:1,tipScreen:1,view:{c:[40.005,-3],z:13},settings:{voice:true,name:'M'},...(o.state||{})});
  const p=await x.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.goto(url+'#debug'); await p.waitForTimeout(900);
  const ev=(f,a)=>p.evaluate(f,a), click=q=>ev(q=>{ const e=document.querySelector(q); if (!e) throw Error('no existe '+q); e.click(); },q), txt=q=>ev(q=>document.querySelector(q)?.textContent||'',q), wait=ms=>p.waitForTimeout(ms);
  const btn=async t=>{ await wait(60); await ev(t=>{ const b=[...document.querySelectorAll('#mBtns button')].find(b=>b.textContent.trim()===t); if (!b) throw Error('no hay botón '+t); b.click(); },t); await wait(120); };
  const load=async els=>{ zone.elements=els; await ev(()=>R4X4DBG.map.setView([40.005,-3],13)); await click('#fabLoad'); await wait(700); };
  return {x,p,zone,errs,ev,click,txt,wait,btn,load,run:P=>ev(P=>__run(P),P),vis:q=>ev(q=>{const e=document.querySelector(q);return !!e&&!e.closest('[hidden]')&&getComputedStyle(e).display!=='none'},q),end:()=>x.close()}; };
const M=111320; exports.at=(n,e)=>[40+n/M,-3+e/(M*Math.cos(40*Math.PI/180))];
let id=1000; exports.way=(pts,tags,nodes)=>({type:'way',id:++id,nodes:nodes||pts.map(()=>++id),geometry:pts.map(([a,b])=>({lat:a,lon:b})),tags:{highway:'track',...tags}});
exports.reg=c=>({type:'area',id:1,tags:{admin_level:'4','ISO3166-2':c}});
exports.route=(id,g,o={})=>({id,name:id,type:'dia',source:'gpx',wps:[],geom:g,segs:[],created:'2026-01-01',...o});
exports.line=(n0,n1,st=20,e=0)=>{ const o=[]; for (let i=n0;i<=n1;i+=st) o.push(exports.at(i,e)); return o; };
