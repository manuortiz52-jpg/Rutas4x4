/* Prueba la versión privada completa, con el modo sin conexión activo: node tests/acceso.js [carpeta para capturas] */
const assert=require('assert'), fs=require('fs'), os=require('os'), path=require('path'), http=require('http'), {execFileSync}=require('child_process'); const {chromium,devices}=require('playwright');
const ROOT=path.join(__dirname,'..'), T=fs.mkdtempSync(path.join(os.tmpdir(),'r4x4-')), CF=path.join(T,'codigos.json'), TOOL=path.join(ROOT,'tools/cerrar.js'), node=(...a)=>execFileSync('node',[TOOL,...a]);
const MT={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webmanifest':'application/json'};
(async()=>{ let dir, bump=x=>x; // «bump» simula publicar una versión posterior
  const s=http.createServer((q,a)=>{ const [u]=q.url.split('?'), f=path.join(dir,u==='/'?'index.html':u); if (!fs.existsSync(f)||fs.statSync(f).isDirectory()){ a.writeHead(404); return a.end(); } let b=fs.readFileSync(f); if (/(index\.html|sw\.js)$/.test(f)) b=bump(b.toString()); a.writeHead(200,{'content-type':MT[path.extname(f)]||'text/plain'}); a.end(b); }); await new Promise(r=>s.listen(0,r));
  const url='http://localhost:'+s.address().port+'/'; const ok=n=>console.log('✓',n);
  // sitio abierto, tal como está hoy
  const old=path.join(T,'v0'); fs.cpSync(ROOT,old,{recursive:true,filter:f=>!/(\.git|node_modules|tests|tools)$/.test(f)}); dir=old;
  node('--nuevos','3',CF); const J=JSON.parse(fs.readFileSync(CF)), [A,B]=J.codes.map(c=>c.code); const ver=fs.readFileSync(path.join(ROOT,'app.js'),'utf8').match(/const VERSION='(\d+)'/)[1];
  const v1=path.join(T,'v1'); node(CF,v1); J.codes.splice(0,1); fs.writeFileSync(CF,JSON.stringify(J)); const v2=path.join(T,'v2'); node(CF,v2);
  assert.ok(!fs.existsSync(path.join(v1,'app.js'))); const all=['index.html','app.enc.json','sw.js','acceso.js'].map(f=>fs.readFileSync(path.join(v1,f),'utf8')).join(''); assert.ok(!/const MAINT|r4x4\.v1/.test(all)); assert.ok(![A,B].some(c=>all.includes(c))); ok('Lo publicado no contiene ni la app en claro ni los códigos');
  const b=await chromium.launch(), {defaultBrowserType,...d}=devices['iPhone 14'], x=await b.newContext({...d,geolocation:{latitude:40,longitude:-3},permissions:['geolocation']}); await x.route(u=>!u.href.startsWith('http://localhost'),r=>r.abort());
  const p=await x.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message)); const gate=()=>p.isVisible('#acForm'), opened=()=>p.waitForFunction(()=>!document.getElementById('acceso')&&document.querySelector('.leaflet-container')), route=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('r4x4.v1')).routes?.[0]?.name);
  const enter=async c=>{ await p.fill('#acCode',c); await p.click('#acBtn'); }, shot=async n=>{ if (process.argv[2]) await p.screenshot({path:path.join(process.argv[2],n)}); }, swReady=n=>p.waitForFunction(async n=>{ const c=await caches.open('r4x4-shell-v'+n); return (await c.keys()).length>10; },n);
  await p.addInitScript(()=>{ if (!localStorage.getItem('r4x4.v1')) localStorage.setItem('r4x4.v1',JSON.stringify({intro:1,routes:[{id:'a',name:'Mi ruta',type:'dia',source:'gpx',wps:[],gp:'',segs:[],created:'2026-01-01'}]})); }); await p.goto(url); await swReady(ver); assert.equal(await route(),'Mi ruta');
  const v=n=>s=>s.replaceAll(`?v=${ver}`,`?v=${n}`).replaceAll(`data-v="${ver}"`,`data-v="${n}"`).replace(`VER = '${ver}'`,`VER = '${n}'`);
  dir=v1; bump=v(901); await p.goto(url); await p.waitForSelector('#acForm:not([hidden])'); await shot('codigo.png'); ok('Quien ya tenía la app instalada ve la pantalla de código');
  await enter('AAAA-BBBB-CCCC'); await p.waitForFunction(()=>/no es válido/.test(document.getElementById('acMsg').textContent)); assert.ok(await gate()); await shot('rechazado.png'); ok('Un código inventado no entra');
  await enter(A.toLowerCase().replace(/-/g,' ')); await opened(); assert.equal(await route(),'Mi ruta'); assert.ok(await p.isVisible('#tabs')); ok('Con el código entra (también en minúsculas y sin guiones) y conserva sus rutas');
  await p.reload(); await opened(); ok('No vuelve a pedir el código');
  await swReady(901); await x.setOffline(true); await p.reload(); await opened(); assert.equal(await route(),'Mi ruta'); await shot('abierta.png'); ok('Sin cobertura abre igual'); await x.setOffline(false);
  dir=v2; bump=v(902); await p.goto(url); await p.waitForFunction(()=>/ya no es válido/.test(document.getElementById('acMsg')?.textContent)); assert.equal(await route(),'Mi ruta'); ok('Al anular su código deja de entrar, sin borrar sus rutas');
  await enter(B); await opened(); assert.equal(await route(),'Mi ruta'); ok('Con otro código válido vuelve a entrar con sus rutas');
  assert.deepEqual(errs,[]); await b.close(); s.close(); fs.rmSync(T,{recursive:true}); console.log('Todo correcto'); })().catch(e=>{ console.error('✗',e); process.exit(1); });
