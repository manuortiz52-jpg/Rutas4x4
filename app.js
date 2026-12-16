/* Rutas 4x4 — app principal */
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LV = [
  {n:'Verde', d:'Fácil', c:'#2f9e44', kmh:25},
  {n:'Naranja', d:'Intermedia', c:'#f08c00', kmh:15},
  {n:'Rojo', d:'Difícil', c:'#e03131', kmh:8},
  {n:'Negro', d:'Muy difícil', c:'#111111', kmh:4}];
const UNK = '#868e96', BAN = '#9c36b5', ASPH = '#5c7cfa';
const today = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fmtKm = m => m >= 10000 ? (m/1000).toFixed(0)+' km' : (m/1000).toFixed(1)+' km';
const fmtH = h => { const m = Math.round(h*60); return m < 60 ? m+' min' : Math.floor(m/60)+' h '+String(m%60).padStart(2,'0'); };
const uid = () => Math.random().toString(36).slice(2,10);

/* ---------- Estado guardado ---------- */
const KEY = 'r4x4.v1';
const MAINT = [
  ['aceite','Aceite de motor y filtro',7500,6],
  ['fgas','Filtro de gasoil (purgar agua)',20000,24],
  ['faire','Filtro de aire (antes si hay mucho polvo)',15000,12],
  ['dist','Correa de distribución y balanceo, tensor y bomba de agua',80000,60],
  ['calent','Calentadores',60000,48],
  ['caja','Aceite de caja de cambios',40000,24],
  ['transfer','Aceite de reductora (transfer)',40000,24],
  ['dif','Aceite de diferenciales (y tras vadeos profundos)',40000,24],
  ['engrase','Engrase de crucetas, cardanes y rótulas',5000,3],
  ['frenos','Líquido de frenos y embrague',0,24],
  ['refrig','Refrigerante',0,24],
  ['pastillas','Pastillas, discos y zapatas',20000,12],
  ['susp','Amortiguadores, silentblocks y barras de torsión',15000,12],
  ['correas','Correas de accesorios',30000,24],
  ['bat','Batería y bornes',0,12],
  ['neum','Neumáticos: presión, desgaste y rueda de repuesto',0,1],
  ['itv','ITV (más de 10 años: anual)',0,12]];
const CHECK = ['Niveles: aceite, refrigerante, frenos','Presión de neumáticos y rueda de repuesto','Gato, base para gato y llave de ruedas','Eslinga o cinta de arrastre y grilletes','Pala y guantes','Compresor y manómetro','Baliza V16 conectada y chaleco','Extintor y botiquín','Linterna y batería externa del móvil','Herramientas, bridas, cinta americana y fusibles','Agua y comida de sobra','Mapas de la zona descargados y ruta guardada','He avisado a alguien de la ruta y la hora de vuelta'];
const DEF = () => ({
  routes:[], pois:[], mates:[], zones:[], active:null,
  settings:{legal:'avisar', maxLv:3, preferTracks:true, base:'topo', poi:{camping:1,libre:1,refugio:1,descanso:1,fuego:1,gaso:1,mirador:1,agua:1}, name:''},
  veh:{model:'Galloper Exceed corto 2.5 TDiC (1999)', km:'', clear:'', tyres:'', notes:'Ruedas más grandes que las de serie: +2/3 cm de altura libre.',
       maint:MAINT.map(([id,n,km,mo])=>({id,n,km,mo,lastKm:'',lastDate:''})), checks:{}, mods:[], log:[]}
});
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || DEF(); } catch { S = DEF(); }
{ const d = DEF(); S = {...d, ...S, settings:{...d.settings, ...(S.settings||{})}, veh:{...d.veh, ...(S.veh||{})}};
  for (const m of d.veh.maint) if (!S.veh.maint.find(x=>x.id===m.id)) S.veh.maint.push(m); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

/* ---------- UI helpers ---------- */
let toastT;
function toast(msg, ms=3200){ const t=$('#toast'); t.textContent=msg; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>t.hidden=true, ms); }
function modal(html, btns){ return new Promise(res=>{ $('#mBody').innerHTML=html; const b=$('#mBtns'); b.innerHTML='';
  btns.forEach(([label,val,cls])=>{ const x=document.createElement('button'); x.className='btn '+(cls||''); x.textContent=label;
    x.onclick=()=>{ const out={}; $('#mBody').querySelectorAll('[id]').forEach(e=>{ if('value' in e) out[e.id]=e.type==='checkbox'?e.checked:e.value; });
      $('#modal').hidden=true; res(val===null?null:{v:val, f:out}); }; b.appendChild(x); });
  $('#modal').hidden=false; setTimeout(()=>$('#mBody').querySelector('input,textarea,select')?.focus(),50); }); }
async function copyText(t){ try { await navigator.clipboard.writeText(t); toast('Copiado al portapapeles'); }
  catch { await modal(`<h3>Copia este texto</h3><textarea id="cp" readonly style="min-height:160px">${esc(t)}</textarea>`, [['Cerrar',null]]); } }
async function shareFile(name, text, mime){
  const blob = new Blob([text], {type:mime});
  try { const f = new File([blob], name, {type:mime});
    if (navigator.canShare && navigator.canShare({files:[f]})) { await navigator.share({files:[f], title:name}); return; } } catch {}
  try { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove(); toast('Descargando '+name); }
  catch {}
  if (isPreview) copyText(text);
}

/* ---------- Geo ---------- */
const R = 6371000, rad = Math.PI/180;
function dist(a, b){ const dLa=(b[0]-a[0])*rad, dLo=(b[1]-a[1])*rad; const x=Math.sin(dLa/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.sqrt(x)); }
function segDist(p, a, b){ const k=Math.cos(p[0]*rad)*R*rad, kl=R*rad;
  const ax=(a[1]-p[1])*k, ay=(a[0]-p[0])*kl, bx=(b[1]-p[1])*k, by=(b[0]-p[0])*kl;
  const dx=bx-ax, dy=by-ay, L=dx*dx+dy*dy; let t=L?-(ax*dx+ay*dy)/L:0; t=Math.max(0,Math.min(1,t));
  return Math.hypot(ax+t*dx, ay+t*dy); }
function cum(g){ const c=[0]; for(let i=1;i<g.length;i++) c.push(c[i-1]+dist(g[i-1],g[i])); return c; }

/* ---------- Datos OSM: red de pistas ---------- */
const NET = {ways:new Map(), nodes:new Map(), adj:new Map(), grid:new Map(), fordNodes:new Set(), fords:[], pois:[], areas:[]};
const CELL = 0.002;
const ck = (la, lo) => Math.floor(la/CELL)+','+Math.floor(lo/CELL);

function legalOf(t){
  let v = null, k0 = null;
  for (const k of ['motor_vehicle','motorcar','vehicle','access']) if (t[k]) { v=t[k]; k0=k; break; }
  const cond = t['motor_vehicle:conditional'] || t['access:conditional'] || t['vehicle:conditional'];
  let s = 'ok', why = '';
  if (v === 'no' || v === 'private') { s='no'; why = v==='no' ? 'Prohibido a vehículos de motor' : 'Camino privado'; }
  else if (['forestry','agricultural','permit','destination','delivery','customers','discouraged','official','permissive_no'].includes(v)) {
    s='restr'; why = ({forestry:'Solo uso forestal',agricultural:'Solo uso agrícola',permit:'Necesita autorización',destination:'Solo acceso a destino',discouraged:'Desaconsejado'})[v] || 'Acceso restringido'; }
  if (cond) { if (s==='ok') s='restr'; why = (why?why+'. ':'')+'Restricción por temporada u horario: '+cond; }
  return {s, why, tag: k0 ? k0+'='+v : ''};
}
function classify(t){
  const hw = t.highway, surf = t.surface || '';
  const pavedS = ['asphalt','paved','concrete','paving_stones','sett','chipseal','concrete:plates','concrete:lanes'];
  const asph = pavedS.includes(surf) || (!surf && !t.tracktype && hw !== 'track' && !t.smoothness);
  let lv = -1;
  const tt = {grade1:0, grade2:0, grade3:1, grade4:1, grade5:2}[t.tracktype];
  const sm = {excellent:0, good:0, intermediate:0, bad:1, very_bad:2, horrible:3, very_horrible:3, impassable:3}[t.smoothness];
  if (tt !== undefined) lv = Math.max(lv, tt);
  if (sm !== undefined) lv = Math.max(lv, sm);
  if (t['4wd_only'] === 'yes') lv = Math.max(lv, 2);
  if (asph) lv = 0;
  const feat = [];
  if (t.ford === 'yes' || t.ford === 'stepping_stones') feat.push('Vadeo');
  if (surf === 'mud') feat.push('Barro');
  else if (['dirt','earth','ground','unpaved'].includes(surf)) feat.push('Tierra: barro si llueve');
  if (surf === 'sand') feat.push('Arena');
  if (['rock','stone','pebblestone','gravel'].includes(surf) && surf !== 'gravel') feat.push('Piedra');
  const inc = parseFloat(String(t.incline||'').replace('%',''));
  if (!isNaN(inc) && Math.abs(inc) >= 15) feat.push('Pendiente fuerte ('+Math.abs(inc)+'%)');
  if (t['4wd_only'] === 'yes') feat.push('Solo 4x4');
  return {lv, asph, feat, legal:legalOf(t), surf, tt:t.tracktype||'', sm:t.smoothness||'', name:t.name||t.ref||''};
}
function ingest(data){
  for (const el of data.elements || []) {
    if (el.type === 'way' && el.geometry && el.tags && el.tags.highway) {
      const g = el.geometry.map(p => [p.lat, p.lon]);
      NET.ways.set(el.id, {id:el.id, t:el.tags, g, n:el.nodes, c:classify(el.tags)});
    } else if (el.type === 'node' && el.tags && el.tags.ford && !el.tags.tourism && !el.tags.amenity) {
      NET.fordNodes.add(el.id); if (!NET.fords.find(f=>f.id===el.id)) NET.fords.push({id:el.id, p:[el.lat, el.lon]});
    } else if (el.type === 'relation' && el.members) {
      if (NET.areas.find(a=>a.id===el.id)) continue;
      const segs = [];
      for (const m of el.members) if (m.type==='way' && m.geometry && (m.role==='outer'||m.role==='inner'||m.role==='')) segs.push(m.geometry.filter(Boolean).map(p=>[p.lat,p.lon]));
      if (!segs.length) continue;
      let bb=[90,180,-90,-180]; for (const s of segs) for (const p of s){ bb[0]=Math.min(bb[0],p[0]); bb[1]=Math.min(bb[1],p[1]); bb[2]=Math.max(bb[2],p[0]); bb[3]=Math.max(bb[3],p[1]); }
      const t = el.tags||{};
      NET.areas.push({id:el.id, name:t.name||'Espacio protegido', kind:t.protection_title||t.designation||(t.boundary==='national_park'?'Parque nacional':'Espacio protegido'), segs, bb});
    }
    const pt = el.tags && poiType(el.tags);
    if (pt) { const la = el.lat ?? el.center?.lat, lo = el.lon ?? el.center?.lon;
      if (la != null && !NET.pois.find(p=>p.id===el.type+el.id)) NET.pois.push({id:el.type+el.id, k:pt, p:[la,lo], t:el.tags}); }
  }
  rebuild();
}
function rebuild(){
  NET.nodes.clear(); NET.adj.clear(); NET.grid.clear();
  for (const w of NET.ways.values()) {
    if (w.n.some(id=>NET.fordNodes.has(id)) && !w.c.feat.includes('Vadeo')) w.c.feat.unshift('Vadeo');
    const oneway = w.t.oneway === 'yes';
    for (let i=0;i<w.g.length;i++){
      const id = w.n[i], p = w.g[i]; NET.nodes.set(id, p);
      const key = ck(p[0],p[1]); if (!NET.grid.has(key)) NET.grid.set(key, []); NET.grid.get(key).push([w.id, i]);
      if (i) { const a=w.n[i-1], d=dist(w.g[i-1], p);
        if (!NET.adj.has(a)) NET.adj.set(a, []); if (!NET.adj.has(id)) NET.adj.set(id, []);
        NET.adj.get(a).push({to:id, w:w.id, d}); if (!oneway) NET.adj.get(id).push({to:a, w:w.id, d}); }
    }
  }
}
function nearby(p, ring=1){ const la=Math.floor(p[0]/CELL), lo=Math.floor(p[1]/CELL), out=[];
  for (let i=-ring;i<=ring;i++) for (let j=-ring;j<=ring;j++){ const c=NET.grid.get((la+i)+','+(lo+j)); if (c) out.push(...c); } return out; }
function snap(p){ for (const ring of [1,3,6]) { let best=null, bd=Infinity;
    for (const [wid,i] of nearby(p, ring)) { const w=NET.ways.get(wid); const d=dist(p, w.g[i]); if (d<bd && wFactor(w)<Infinity){ bd=d; best=w.n[i]; } }
    if (best!=null) return {id:best, d:bd}; } return null; }
function matchWay(p, maxD=30){ let best=null, bd=maxD;
  for (const [wid,i] of nearby(p,1)) { const w=NET.ways.get(wid);
    for (const j of [i-1,i]) if (j>=0 && j+1<w.g.length){ const d=segDist(p,w.g[j],w.g[j+1]); if (d<bd){bd=d;best=w;} } }
  return best; }
function inAreas(p){ const out=[];
  for (const a of NET.areas){ if (p[0]<a.bb[0]||p[0]>a.bb[2]||p[1]<a.bb[1]||p[1]>a.bb[3]) continue;
    let ins=false; for (const s of a.segs) for (let i=1;i<s.length;i++){ const A=s[i-1], B=s[i];
      if ((A[0]>p[0])!==(B[0]>p[0]) && p[1] < (B[1]-A[1])*(p[0]-A[0])/(B[0]-A[0])+A[1]) ins=!ins; }
    if (ins) out.push(a); } return out; }

/* ---------- Enrutado por pistas (funciona sin conexión) ---------- */
function wFactor(w){ const c=w.c, st=S.settings;
  if (c.legal.s==='no' && st.legal==='evitar') return Infinity;
  if (c.lv > st.maxLv) return Infinity;
  let f = c.asph ? (st.preferTracks ? 1.7 : 1) : 1 + (c.lv<0 ? .35 : c.lv*.25);
  if (c.legal.s==='restr') f *= st.legal==='evitar' ? 5 : 1.2;
  if (c.legal.s==='no') f *= 1.5;
  return f; }
function astar(s, t){
  const goal = NET.nodes.get(t); const g=new Map([[s,0]]), prev=new Map(); const open=[[dist(NET.nodes.get(s),goal), s]];
  const push = x => { open.push(x); let i=open.length-1; while(i){ const p=(i-1)>>1; if(open[p][0]<=open[i][0]) break; [open[p],open[i]]=[open[i],open[p]]; i=p; } };
  const pop = () => { const top=open[0], last=open.pop(); if(open.length){ open[0]=last; let i=0; for(;;){ const l=2*i+1, r=l+1; let m=i;
        if(l<open.length&&open[l][0]<open[m][0])m=l; if(r<open.length&&open[r][0]<open[m][0])m=r; if(m===i)break; [open[m],open[i]]=[open[i],open[m]]; i=m; } } return top; };
  let n=0;
  while (open.length && n++ < 400000) {
    const [, u] = pop(); if (u===t) break; const gu=g.get(u);
    for (const e of NET.adj.get(u)||[]) { const f=wFactor(NET.ways.get(e.w)); if (f===Infinity) continue;
      const ng = gu + e.d*f; if (ng < (g.get(e.to) ?? Infinity)) { g.set(e.to, ng); prev.set(e.to, [u, e.w]); push([ng + dist(NET.nodes.get(e.to), goal), e.to]); } }
  }
  if (!prev.has(t) && s!==t) return null;
  const path=[]; let cur=t; while (cur!==s){ const [p,w]=prev.get(cur); path.push([cur,w]); cur=p; } path.reverse();
  return path; }

function buildRoute(r){
  const g=[], ew=[]; r.wpIdx=[];
  const add=(p,w)=>{ if (g.length && dist(g[g.length-1],p)<0.5) { r.wpIdx[r.wpIdx.length-1]===g.length-1; return; } g.push(p); ew.push(w); };
  for (let k=0;k<r.wps.length;k++){
    const wp=[r.wps[k].lat, r.wps[k].lng];
    if (k===0){ add(wp,null); r.wpIdx.push(0); continue; }
    const a=[r.wps[k-1].lat, r.wps[k-1].lng]; const sa=snap(a), sb=snap(wp); let path=null;
    if (sa && sb && sa.d<1500 && sb.d<1500) path = sa.id===sb.id ? [] : astar(sa.id, sb.id);
    if (path) { add(NET.nodes.get(sa.id), 'x'); for (const [nid,w] of path) add(NET.nodes.get(nid), w); add(wp,'x'); }
    else add(wp, null);
    r.wpIdx.push(g.length-1);
  }
  r.geom = g; r.edgeW = ew; analyze(r, false);
}
function analyze(r, matchAll){
  const g=r.geom, segs=[]; r.areas=[]; r.fordPts=[];
  const keyOf = c => c ? [c.lv, c.asph, c.legal.s, c.feat.join('|'), c.name].join('§') : 'none';
  let cur=null;
  for (let i=1;i<g.length;i++){
    let w = null;
    if (!matchAll && r.edgeW && r.edgeW[i] && r.edgeW[i]!=='x') w = NET.ways.get(r.edgeW[i]);
    else if (matchAll || (r.edgeW && r.edgeW[i]==='x')) w = matchWay([(g[i-1][0]+g[i][0])/2,(g[i-1][1]+g[i][1])/2]);
    const c = w ? w.c : null, k = keyOf(c), d = dist(g[i-1], g[i]);
    if (r.edgeW && r.edgeW[i]==='x' && !w && cur) { cur.i1=i; cur.m+=d; continue; }
    if (cur && cur.k===k){ cur.i1=i; cur.m+=d; }
    else { cur={k, i0:i-1, i1:i, m:d, lv:c?c.lv:-2, asph:c?c.asph:false, legal:c?c.legal:{s:'?',why:'',tag:''}, feat:c?c.feat:[], name:c?c.name:'', surf:c?c.surf:'', tt:c?c.tt:'', sm:c?c.sm:'', wid:w?w.id:null}; segs.push(cur); }
  }
  r.segs = segs.map(({k,...s})=>s);
  const seen=new Set();
  for (let i=0;i<g.length;i+=Math.max(1,Math.floor(g.length/250))) for (const a of inAreas(g[i])) if(!seen.has(a.id)){ seen.add(a.id); r.areas.push({name:a.name, kind:a.kind}); }
  for (const f of NET.fords){ for (let i=1;i<g.length;i++) if (segDist(f.p,g[i-1],g[i])<20){ r.fordPts.push(f.p); break; } }
  r.stats = stats(r);
}
function stats(r){ const s={total:0, lv:[0,0,0,0], asph:0, unk:0, none:0, ban:0, restr:0, fords:0, mud:0, h:0};
  for (const x of r.segs){ s.total+=x.m;
    if (x.lv===-2) { s.none+=x.m; s.h+=x.m/1000/15; }
    else if (x.asph) { s.asph+=x.m; s.h+=x.m/1000/50; }
    else if (x.lv<0) { s.unk+=x.m; s.h+=x.m/1000/15; }
    else { s.lv[x.lv]+=x.m; s.h+=x.m/1000/LV[x.lv].kmh; }
    if (x.legal.s==='no') s.ban+=x.m; if (x.legal.s==='restr') s.restr+=x.m;
    if (x.feat.includes('Vadeo')) s.fords++; if (x.feat.some(f=>f.startsWith('Barro'))) s.mud+=x.m; }
  s.fords = Math.max(s.fords, (r.fordPts||[]).length);
  return s; }
const segColor = x => x.lv===-2 ? UNK : x.asph ? ASPH : x.lv<0 ? UNK : LV[x.lv].c;
const segLabel = x => x.lv===-2 ? 'Sin datos de la red' : x.asph ? 'Asfalto' : x.lv<0 ? 'Pista sin clasificar' : LV[x.lv].n+' · '+LV[x.lv].d;

/* ---------- Mapa ---------- */
const IGN = (layer, set, fmt) => `https://www.ign.es/wmts/${set}?service=WMTS&request=GetTile&version=1.0.0&layer=${layer}&style=default&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}&format=${fmt}`;
const BASES = {
  topo:{n:'Topográfico (OpenTopoMap)', u:'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', s:'abc', max:17, a:'© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)', off:true, offMax:15},
  mtn:{n:'Mapa IGN con pistas (España)', u:IGN('MTN','mapa-raster','image/jpeg'), max:17, a:'© Instituto Geográfico Nacional', off:true, offMax:16},
  ignbase:{n:'IGN Base (España)', u:IGN('IGNBaseTodo','ign-base','image/jpeg'), max:17, a:'© Instituto Geográfico Nacional', off:true, offMax:16},
  pnoa:{n:'Ortofoto PNOA (España)', u:IGN('OI.OrthoimageCoverage','pnoa-ma','image/jpeg'), max:19, a:'© IGN · PNOA', off:true, offMax:17},
  osm:{n:'OpenStreetMap', u:'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max:19, a:'© OpenStreetMap', off:false}};
const map = L.map('map', {zoomControl:false, preferCanvas:true}).setView(S.view?.c || [40.2, -3.7], S.view?.z || 6);
L.control.zoom({position:'bottomright'}).addTo(map);
L.control.scale({imperial:false, position:'bottomleft'}).addTo(map);
let baseLayer, tilesOk=0, tilesErr=0, isPreview=false;
function setBase(k){ if (!BASES[k]) k='topo'; if (baseLayer) map.removeLayer(baseLayer); const b=BASES[k];
  baseLayer = L.tileLayer(b.u, {subdomains:b.s||'abc', maxZoom:19, maxNativeZoom:b.max, attribution:b.a, crossOrigin:false}).addTo(map);
  baseLayer.on('tileload', ()=>tilesOk++); baseLayer.on('tileerror', ()=>{ tilesErr++; checkPreview(); });
  S.settings.base=k; save(); }
function checkPreview(){ if (!isPreview && tilesErr>=4 && tilesOk===0){ isPreview=true; if (!sessionStorageGet('pvClosed')) $('#preview').hidden=false; } }
function sessionStorageGet(k){ try { return sessionStorage.getItem(k); } catch { return null; } }
setBase(S.settings.base);
map.on('moveend', ()=>{ S.view={c:[map.getCenter().lat,map.getCenter().lng], z:map.getZoom()}; save(); });

const rNet = L.canvas({padding:.3});
const netLayer = L.layerGroup().addTo(map), areaLayer=L.layerGroup().addTo(map), poiLayer=L.layerGroup().addTo(map), fordLayer=L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map), wpLayer=L.layerGroup().addTo(map), mateLayer=L.layerGroup().addTo(map), meLayer=L.layerGroup().addTo(map);

function wayPopup(w){ const c=w.c;
  return `<b>${esc(c.name||'Pista sin nombre')}</b><br>${c.asph?'Asfalto':c.lv<0?'Dificultad sin datos':esc(LV[c.lv].n+' · '+LV[c.lv].d)}
  ${c.tt?'<br>Tipo de pista: '+esc(c.tt):''}${c.sm?'<br>Estado del firme: '+esc(c.sm):''}${c.surf?'<br>Superficie: '+esc(c.surf):''}
  ${c.feat.length?'<br>'+c.feat.map(esc).join(' · '):''}
  ${c.legal.s!=='ok'?`<div class="warnbox">${esc(c.legal.why)}${c.legal.tag?' <small>('+esc(c.legal.tag)+')</small>':''}</div>`:''}
  <small>Datos OpenStreetMap, vía ${w.id}. Las señales en el terreno mandan.</small>`; }
function drawNet(){
  netLayer.clearLayers(); areaLayer.clearLayers(); fordLayer.clearLayers();
  for (const w of NET.ways.values()){ const c=w.c;
    if (c.asph && w.t.highway!=='track') continue;
    const col = c.lv<0 ? UNK : LV[c.lv].c;
    const pl = L.polyline(w.g, {renderer:rNet, color:col, weight:c.lv===3?5:4, opacity:.85, dashArray:c.lv<0?'6 6':null}).bindPopup(()=>wayPopup(w));
    netLayer.addLayer(pl);
    if (c.legal.s!=='ok') netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:BAN, weight:c.legal.s==='no'?7:5, opacity:c.legal.s==='no'?.9:.55, dashArray:'2 9', lineCap:'round'}).bindPopup(()=>wayPopup(w)));
  }
  for (const a of NET.areas) for (const s of a.segs) areaLayer.addLayer(L.polyline(s, {renderer:rNet, color:'#0b7285', weight:2.5, dashArray:'10 6', opacity:.8, interactive:true}).bindTooltip(esc(a.kind+': '+a.name), {sticky:true}));
  for (const f of NET.fords) fordLayer.addLayer(L.marker(f.p, {icon:L.divIcon({className:'', html:'<div class="ford">≈</div>', iconSize:[20,20]})}).bindPopup('<b>Vadeo</b><br>Comprueba la profundidad a pie antes de cruzar y no pases con corriente fuerte. Tras vadeos profundos revisa el aceite de diferenciales.'));
  drawPois();
}

/* ---------- Puntos de interés ---------- */
const PT = {
  camping:{n:'Camping', c:'#2b8a3e', l:'C'}, libre:{n:'Acampada libre o gratuita', c:'#5c940d', l:'A'}, refugio:{n:'Refugio', c:'#7048e8', l:'R'},
  descanso:{n:'Zona de descanso / área recreativa', c:'#0c8599', l:'D'}, fuego:{n:'Barbacoa o fogón habilitado', c:'#e8590c', l:'F'},
  gaso:{n:'Gasolinera', c:'#1f1a15', l:'G'}, mirador:{n:'Mirador', c:'#c2255c', l:'M'}, agua:{n:'Fuente o agua', c:'#1c7ed6', l:'W'}, mio:{n:'Mi punto', c:'#1f63d6', l:'★'}};
function poiType(t){
  if (t.tourism==='camp_site') return (t.fee==='no' || ['basic','backcountry'].includes(t.camp_site) || t.backcountry==='yes') ? 'libre' : 'camping';
  if (t.tourism==='caravan_site') return 'camping';
  if (t.tourism==='alpine_hut' || t.tourism==='wilderness_hut' || t.amenity==='shelter') return 'refugio';
  if (t.tourism==='picnic_site' || t.leisure==='picnic_table') return 'descanso';
  if (t.amenity==='bbq' || t.leisure==='firepit') return 'fuego';
  if (t.amenity==='fuel') return 'gaso';
  if (t.tourism==='viewpoint') return 'mirador';
  if (t.amenity==='drinking_water' || t.amenity==='water_point' || t.natural==='spring') return 'agua';
  return null; }
const poiIcon = k => L.divIcon({className:'', html:`<div class="poi" style="background:${PT[k].c}">${PT[k].l}</div>`, iconSize:[26,26]});
function poiPopup(p){ const t=p.t||{}, k=p.k; let h=`<b>${esc(t.name||PT[k].n)}</b><br><small>${esc(PT[k].n)}</small>`;
  if (k==='fuego') h += `<div class="firebox">${esc(fireStatus().short)} Usa solo la barbacoa habilitada y comprueba el aviso del día.</div>`;
  if (k==='libre') h += '<br><small>Marcado como gratuito o básico en el mapa. La acampada libre está prohibida o limitada en casi toda España: comprueba la norma del municipio o comunidad.</small>';
  if (k==='agua' && t.potable==='no' || t.drinking_water==='no') h += '<br>Agua no potable';
  if (t.fee) h += '<br>De pago: '+esc(t.fee); if (t.opening_hours) h += '<br>Horario: '+esc(t.opening_hours);
  if (t.phone) h += '<br>Tel.: '+esc(t.phone); if (t.website) h += `<br><a href="${esc(t.website)}" target="_blank" rel="noopener">Web</a>`;
  if (p.note) h += '<br>'+esc(p.note);
  if (k==='mio') h += `<br><button class="btn sm danger" data-delpoi="${esc(p.id)}">Borrar punto</button>`;
  return h; }
function drawPois(){ poiLayer.clearLayers();
  for (const p of [...NET.pois, ...S.pois]) if (p.k==='mio' || S.settings.poi[p.k]) poiLayer.addLayer(L.marker(p.p, {icon:poiIcon(p.k)}).bindPopup(()=>poiPopup(p))); }
document.addEventListener('click', e=>{ const id=e.target.dataset?.delpoi; if (id){ S.pois=S.pois.filter(p=>p.id!==id); save(); map.closePopup(); drawPois(); } });

/* ---------- Carga de zona (Overpass) y caché sin conexión ---------- */
const OVERPASS = ['https://overpass-api.de/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter'];
function zoneQuery(bb){ return `[out:json][timeout:120];
(way["highway"~"^(track|unclassified|tertiary|residential|road)$"](${bb});
 way["highway"="service"]["service"!~"."](${bb});
 way["highway"~"^(path|bridleway)$"]["motor_vehicle"~"^(yes|permissive|designated)$"](${bb});)->.w;
.w out geom;
node["ford"~"^(yes|stepping_stones)$"](${bb});out;
(nwr["tourism"~"^(camp_site|caravan_site|alpine_hut|wilderness_hut|viewpoint|picnic_site)$"](${bb});
 nwr["amenity"~"^(shelter|fuel|drinking_water|water_point|bbq)$"](${bb});
 nwr["leisure"~"^(firepit|picnic_table)$"](${bb});
 node["natural"="spring"](${bb}););out center tags;
(relation["boundary"~"^(protected_area|national_park)$"](${bb});relation["leisure"="nature_reserve"](${bb}););out geom;`; }
async function cacheOpen(n){ try { return await caches.open(n); } catch { return null; } }
async function loadZone(){
  const b = map.getBounds(); const dLa=b.getNorth()-b.getSouth(), dLo=b.getEast()-b.getWest();
  if (dLa*dLo > 0.3) { toast('Acerca un poco el mapa: la zona es demasiado grande (máx. unos 40 × 40 km).', 4500); return; }
  const bb = [b.getSouth(),b.getWest(),b.getNorth(),b.getEast()].map(x=>x.toFixed(4)).join(',');
  const btn=$('#fabLoad'); btn.disabled=true; btn.textContent='Cargando…';
  let data=null, err='';
  for (const u of OVERPASS){ try { const r=await fetch(u, {method:'POST', body:'data='+encodeURIComponent(zoneQuery(bb)), headers:{'Content-Type':'application/x-www-form-urlencoded'}});
      if (!r.ok) { err='servidor '+r.status; continue; } data=await r.json(); break; } catch(e){ err=e.message; } }
  btn.disabled=false; btn.textContent='Cargar zona';
  if (!data){ isPreview = isPreview || !navigator.onLine || /fetch|Load failed|NetworkError/i.test(err);
    const r = await modal(`<h3>No se ha podido cargar la zona</h3><p>${navigator.onLine?'Los servidores de datos no responden o la conexión está bloqueada ('+esc(err)+').':'No hay conexión. Usa una zona que ya hayas descargado.'}</p><p>¿Quieres probar la app con la zona de demostración? Son datos inventados para ver cómo funciona.</p>`, [['Cerrar',null],['Cargar demostración',1,'pri']]);
    if (r) loadDemo(); return; }
  ingest(data); drawNet(); refreshActive();
  const z = {id:uid(), bbox:bb, date:today(), n:data.elements.length, name:'Zona '+(S.zones.length+1)};
  const c = await cacheOpen('r4x4-data');
  if (c) { try { await c.put('https://rutas4x4.local/zona/'+z.id, new Response(JSON.stringify(data), {headers:{'Content-Type':'application/json'}})); S.zones.push(z); save(); } catch {} }
  const nw=data.elements.filter(e=>e.type==='way').length, np=data.elements.filter(e=>e.tags&&poiType(e.tags)).length;
  toast(`Zona cargada: ${nw} pistas y caminos, ${np} puntos de interés${c?'. Guardada para usar sin conexión.':''}`, 5000);
}
async function restoreZones(){ const c=await cacheOpen('r4x4-data'); if (!c) return; let n=0;
  for (const z of S.zones){ try { const r=await c.match('https://rutas4x4.local/zona/'+z.id); if (r){ const d=await r.json(); for (const el of d.elements||[]) if (el.type==='way'&&el.geometry&&el.tags?.highway) NET.ways.set(el.id,{id:el.id,t:el.tags,g:el.geometry.map(p=>[p.lat,p.lon]),n:el.nodes,c:classify(el.tags)}); else ingest({elements:[el]}); n++; } } catch {} }
  if (n){ rebuild(); drawNet(); refreshActive(); } }

/* ---------- Zona de demostración (datos inventados) ---------- */
function loadDemo(){
  const c0=[40.55,-4.05]; let nid=9e9, wid=8e9; const els=[]; const nodeAt={};
  const N=(la,lo)=>{ const k=la.toFixed(5)+','+lo.toFixed(5); if(nodeAt[k]) return nodeAt[k]; nodeAt[k]=++nid; return nid; };
  const way=(pts,tags)=>{ const g=pts.map(([a,b])=>({lat:a,lon:b})); els.push({type:'way', id:++wid, nodes:pts.map(([a,b])=>N(a,b)), geometry:g, tags:{highway:'track',...tags}}); };
  const wig=(a,b,n,amp,seed)=>{ const o=[]; for(let i=0;i<=n;i++){ const t=i/n; o.push([a[0]+(b[0]-a[0])*t+(i&&i<n?Math.sin(i*1.7+seed)*amp:0), a[1]+(b[1]-a[1])*t+(i&&i<n?Math.cos(i*1.3+seed)*amp:0)]); } return o; };
  const P = Array.from({length:5},(_,i)=>Array.from({length:5},(_,j)=>[c0[0]+i*0.025, c0[1]+j*0.035]));
  const tg=[{tracktype:'grade2'},{tracktype:'grade3',surface:'ground'},{tracktype:'grade4',smoothness:'bad'},{tracktype:'grade5',smoothness:'very_bad','4wd_only':'yes',surface:'rock'},{smoothness:'horrible',surface:'mud'},{}];
  let s=0; for (let i=0;i<5;i++) for (let j=0;j<5;j++){ s++;
    if (j<4) way(wig(P[i][j],P[i][j+1],8,0.002,s), {...tg[(i*3+j)%6], name:'Pista '+s});
    if (i<4) way(wig(P[i][j],P[i+1][j],8,0.002,s+7), {...tg[(i+j*2)%6], ...(s%7===3?{motor_vehicle:'no'}:{}), ...(s%5===2?{access:'forestry'}:{}), ...(s%6===1?{ford:'yes'}:{})}); }
  els.push({type:'way', id:++wid, nodes:[N(...P[0][0]),N(...P[0][4])], geometry:[{lat:P[0][0][0],lon:P[0][0][1]},{lat:P[0][4][0],lon:P[0][4][1]}], tags:{highway:'tertiary', surface:'asphalt', name:'Carretera'}});
  const poi=(i,j,tags,dx=0.004)=>els.push({type:'node', id:++nid, lat:P[i][j][0]+dx, lon:P[i][j][1]+dx, tags});
  poi(4,4,{tourism:'camp_site',name:'Camping de ejemplo',fee:'yes'}); poi(2,1,{tourism:'camp_site',name:'Zona de acampada de ejemplo',fee:'no'});
  poi(3,3,{amenity:'shelter',name:'Refugio de ejemplo'}); poi(1,2,{tourism:'picnic_site',name:'Área recreativa de ejemplo'}); poi(1,2,{amenity:'bbq'},0.005);
  poi(0,0,{amenity:'fuel',name:'Gasolinera de ejemplo'},-0.003); poi(4,2,{tourism:'viewpoint',name:'Mirador de ejemplo'}); poi(2,3,{natural:'spring',name:'Fuente de ejemplo'});
  const rg=[[1,1],[1,3],[3,3],[3,1],[1,1]].map(([i,j])=>({lat:P[i][j][0]+0.008,lon:P[i][j][1]+0.01}));
  els.push({type:'relation', id:7e9, tags:{boundary:'protected_area', name:'Espacio protegido de ejemplo', protection_title:'Parque natural'}, members:[{type:'way', role:'outer', geometry:rg}]});
  ingest({elements:els}); drawNet(); map.fitBounds([P[0][0],P[4][4]], {padding:[30,30]});
  $('#preview').hidden=true; toast('Zona de demostración cargada (datos inventados). Ve a Rutas y pulsa Nueva ruta.', 5000);
}

/* ---------- Rutas: dibujo y edición ---------- */
let draft=null;
const TYPES = {dia:'Un día', etapas:'Varios días por etapas', travesia:'Travesía larga'};
function activeRoute(){ return draft || S.routes.find(r=>r.id===S.active) || null; }
function drawRoute(r){ routeLayer.clearLayers(); wpLayer.clearLayers(); if (!r || !r.geom?.length) return;
  const g=r.geom;
  for (const x of r.segs||[]){ const pts=g.slice(x.i0, x.i1+1);
    routeLayer.addLayer(L.polyline(pts, {color:'#fff', weight:11, opacity:.9}));
    routeLayer.addLayer(L.polyline(pts, {color:segColor(x), weight:7, dashArray:x.lv===-2?'8 8':null}).bindPopup(()=>tramoHtml(x)));
    if (x.legal.s!=='ok' && x.legal.s!=='?') routeLayer.addLayer(L.polyline(pts, {color:BAN, weight:12, opacity:.5, dashArray:'2 12', lineCap:'round'})); }
  if (!(r.segs||[]).length && g.length>1) routeLayer.addLayer(L.polyline(g, {color:UNK, weight:6}));
  if (r.source==='plan' || draft===r) r.wps.forEach((w,i)=>{ const st=w.stage || i===r.wps.length-1 && r.type!=='dia' && r.wps.length>1;
    const m=L.marker([w.lat,w.lng], {draggable: draft===r, icon:L.divIcon({className:'', html:`<div class="wp${w.stage?' stage':''}">${i+1}</div>`, iconSize:[26,26]})}).addTo(wpLayer);
    if (draft===r){ m.on('dragend', e=>{ const ll=e.target.getLatLng(); w.lat=ll.lat; w.lng=ll.lng; replan(); });
      m.bindPopup(()=>{ const d=document.createElement('div'); d.innerHTML=`<b>Punto ${i+1}</b><br>`;
        const b1=document.createElement('button'); b1.className='btn sm'; b1.textContent=w.stage?'Quitar fin de etapa':'Marcar fin de etapa'; b1.onclick=()=>{ w.stage=!w.stage; map.closePopup(); replan(); };
        const b2=document.createElement('button'); b2.className='btn sm danger'; b2.textContent='Borrar'; b2.onclick=()=>{ r.wps.splice(i,1); map.closePopup(); replan(); };
        d.append(b1,' ',b2); return d; }); } }); }
function tramoHtml(x){ return `<b>${esc(segLabel(x))}</b>${x.name?'<br>'+esc(x.name):''}<br>${fmtKm(x.m)}${x.surf?' · '+esc(x.surf):''}
  ${x.feat.length?'<br>'+x.feat.map(esc).join(' · '):''}${x.legal.s!=='ok'&&x.legal.s!=='?'?`<div class="warnbox">${esc(x.legal.why)}</div>`:''}`; }
function replan(){ const r=draft; if (!r) return; if (r.wps.length) buildRoute(r); else { r.geom=[]; r.segs=[]; r.stats=stats(r); } drawRoute(r); renderRutas(); }
function refreshActive(){ const r=activeRoute(); if (!r) return; if (r.source==='plan') buildRoute(r); else analyze(r, true); drawRoute(r); renderRutas(); }
map.on('click', e=>{ if (draft && draft.source==='plan'){ draft.wps.push({lat:e.latlng.lat, lng:e.latlng.lng, stage:false}); replan(); } });
map.on('contextmenu', async e=>{ const r=await modal(`<h3>Añadir punto propio</h3><label class="f"><span>Nombre</span><input id="pn"></label><label class="f"><span>Nota (opcional)</span><input id="pd"></label>`, [['Cancelar',null],['Guardar',1,'pri']]);
  if (r){ S.pois.push({id:uid(), k:'mio', p:[e.latlng.lat,e.latlng.lng], t:{name:r.f.pn||'Mi punto'}, note:r.f.pd}); save(); drawPois(); } });

function newRoute(){ draft={id:uid(), name:'', type:'dia', wps:[], geom:[], segs:[], source:'plan', created:today()}; draft.stats=stats(draft); S.active=null; drawRoute(draft); openTab('rutas'); renderRutas();
  toast('Toca el mapa para añadir puntos. Mantén pulsado un punto para moverlo.'); if (!NET.ways.size) setTimeout(()=>toast('Consejo: pulsa “Cargar zona” para que la ruta siga las pistas reales.', 4500), 3300); }

/* ---------- GPX / KML ---------- */
function toGPX(r){ const x=s=>esc(s); const st=r.stats||stats(r);
  const desc = `Total ${fmtKm(st.total)}. Verde ${fmtKm(st.lv[0])}, naranja ${fmtKm(st.lv[1])}, rojo ${fmtKm(st.lv[2])}, negro ${fmtKm(st.lv[3])}. Vadeos: ${st.fords}. Tramos con prohibición: ${fmtKm(st.ban)}.`;
  const wpts = (r.wps||[]).map((w,i)=>`<wpt lat="${w.lat.toFixed(6)}" lon="${w.lng.toFixed(6)}"><name>${w.stage?'Fin etapa ':'Punto '}${i+1}</name></wpt>`).join('\n');
  const fords = (r.fordPts||[]).map(p=>`<wpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"><name>Vadeo</name><sym>Water</sym></wpt>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Rutas 4x4" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${x(r.name||'Ruta 4x4')}</name><desc>${x(desc)}</desc></metadata>\n${wpts}\n${fords}\n<trk><name>${x(r.name||'Ruta 4x4')}</name><desc>${x(desc)}</desc><trkseg>\n${r.geom.map(p=>`<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"/>`).join('\n')}\n</trkseg></trk>\n</gpx>`; }
function toKML(r){ const col={0:'ff449e2f',1:'ff008cf0',2:'ff3131e0',3:'ff111111',a:'fffa7c5c',u:'ff968e86'};
  const pm = (r.segs||[]).map(s=>{ const c=s.asph?'a':s.lv<0?'u':s.lv; return `<Placemark><name>${esc(segLabel(s))} · ${fmtKm(s.m)}</name><description>${esc([s.name,s.surf,...s.feat,s.legal.why].filter(Boolean).join(' · '))}</description><Style><LineStyle><color>${col[c]}</color><width>5</width></LineStyle></Style><LineString><tessellate>1</tessellate><coordinates>${r.geom.slice(s.i0,s.i1+1).map(p=>p[1].toFixed(6)+','+p[0].toFixed(6)).join(' ')}</coordinates></LineString></Placemark>`; }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(r.name||'Ruta 4x4')}</name>\n${pm}\n</Document></kml>`; }
function parseTrack(text){ const doc=new DOMParser().parseFromString(text,'application/xml'); const out={name:'', g:[], w:[]};
  const q = s => [...doc.getElementsByTagName(s)];
  out.name = (q('name')[0]?.textContent||'').trim();
  for (const t of ['trkpt','rtept']) for (const p of q(t)) out.g.push([+p.getAttribute('lat'), +p.getAttribute('lon')]);
  for (const p of q('wpt')) out.w.push({lat:+p.getAttribute('lat'), lng:+p.getAttribute('lon'), name:p.getElementsByTagName('name')[0]?.textContent||''});
  if (!out.g.length) for (const ls of q('LineString')) { const c=ls.getElementsByTagName('coordinates')[0]?.textContent||''; for (const s of c.trim().split(/\s+/)){ const [lo,la]=s.split(',').map(Number); if(!isNaN(la)) out.g.push([la,lo]); } }
  if (!out.g.length) for (const t of q('gx:coord')) { const [lo,la]=t.textContent.trim().split(/\s+/).map(Number); out.g.push([la,lo]); }
  out.g = out.g.filter(p=>isFinite(p[0])&&isFinite(p[1]));
  return out; }
function importText(text, fname){
  if (text.trim().startsWith('R4X4:')) return importCode(text.trim());
  const t=parseTrack(text); if (t.g.length<2){ toast('No he encontrado ningún track en el archivo'); return; }
  const r={id:uid(), name:t.name||fname.replace(/\.\w+$/,''), type:'dia', wps:[{lat:t.g[0][0],lng:t.g[0][1]},{lat:t.g.at(-1)[0],lng:t.g.at(-1)[1]}], geom:t.g, source:'gpx', created:today()};
  analyze(r, true); S.routes.unshift(r); S.active=r.id; save(); drawRoute(r); map.fitBounds(L.latLngBounds(r.geom), {padding:[30,30]}); renderRutas();
  toast(NET.ways.size ? 'Ruta importada y analizada con los datos cargados' : 'Ruta importada. Carga la zona para colorear los tramos y ver la normativa.', 4500); }

/* ---------- Compartir ruta como código ---------- */
function encPoly(g){ let o='', pa=0, pb=0; const e=v=>{ v=v<0?~(v<<1):(v<<1); let s=''; while(v>=0x20){ s+=String.fromCharCode((0x20|(v&0x1f))+63); v>>=5; } return s+String.fromCharCode(v+63); };
  for (const [a,b] of g){ const A=Math.round(a*1e5), B=Math.round(b*1e5); o+=e(A-pa)+e(B-pb); pa=A; pb=B; } return o; }
function decPoly(s){ const o=[]; let i=0, a=0, b=0; const d=()=>{ let r=0, sh=0, c; do { c=s.charCodeAt(i++)-63; r|=(c&0x1f)<<sh; sh+=5; } while(c>=0x20); return r&1?~(r>>1):r>>1; };
  while(i<s.length){ a+=d(); b+=d(); o.push([a/1e5,b/1e5]); } return o; }
function routeCode(r){ const o={n:r.name, t:r.type, s:r.source, g:encPoly(r.geom), w:r.wps.map(w=>[+w.lat.toFixed(5),+w.lng.toFixed(5),w.stage?1:0])};
  return 'R4X4:'+btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
function importCode(code){ try { const o=JSON.parse(decodeURIComponent(escape(atob(code.replace(/^R4X4:/,'').trim()))));
    const r={id:uid(), name:o.n||'Ruta compartida', type:o.t||'dia', source:o.s==='plan'?'plan':'gpx', geom:decPoly(o.g), wps:o.w.map(([lat,lng,st])=>({lat,lng,stage:!!st})), created:today()};
    analyze(r, true); S.routes.unshift(r); S.active=r.id; save(); drawRoute(r); if (r.geom.length) map.fitBounds(L.latLngBounds(r.geom),{padding:[30,30]}); renderRutas(); openTab('rutas'); toast('Ruta añadida: '+r.name);
  } catch { toast('El código no es válido'); } }

/* ---------- Panel Rutas ---------- */
function statsHtml(r){ const s=r.stats||stats(r); const T=s.total||1;
  const parts=[[s.lv[0],LV[0].c],[s.lv[1],LV[1].c],[s.lv[2],LV[2].c],[s.lv[3],LV[3].c],[s.asph,ASPH],[s.unk+s.none,UNK]];
  let h = `<div class="stats"><div><b>${fmtKm(s.total)}</b><small>Distancia</small></div><div><b>${fmtH(s.h)}</b><small>Tiempo estimado</small></div><div><b>${s.fords}</b><small>Vadeos</small></div><div><b>${fmtKm(s.mud)}</b><small>Con barro</small></div></div>
  <div class="bar">${parts.map(([m,c])=>m?`<i style="width:${(m/T*100).toFixed(1)}%;background:${c}"></i>`:'').join('')}</div>
  <div class="row" style="font-size:14px;gap:4px 12px">${LV.map((l,i)=>s.lv[i]?`<span><b style="color:${l.c===LV[3].c?'inherit':l.c}">${l.n}</b> ${fmtKm(s.lv[i])}</span>`:'').join('')}${s.asph?`<span>Asfalto ${fmtKm(s.asph)}</span>`:''}${s.unk+s.none?`<span>Sin datos ${fmtKm(s.unk+s.none)}</span>`:''}</div>`;
  if (s.ban) h += `<div class="warnbox"><b>${fmtKm(s.ban)} con prohibición de circular.</b> ${S.settings.legal==='evitar'?'No se ha encontrado alternativa legal para esos tramos: cambia los puntos de paso.':'Activa “Evitar” en Ajustes o mueve los puntos para buscar alternativa.'}</div>`;
  if (s.restr) h += `<div class="warnbox">${fmtKm(s.restr)} con acceso restringido (forestal, agrícola, con permiso o por temporada). Comprueba la señalización.</div>`;
  if (r.areas?.length) h += `<div class="warnbox">Atraviesa ${r.areas.map(a=>'<b>'+esc(a.kind+': '+a.name)+'</b>').join(', ')}. En espacios protegidos muchas pistas están cerradas o necesitan autorización.</div>`;
  if (s.none) h += `<div class="warnbox" style="border-color:${UNK}">Hay ${fmtKm(s.none)} en línea recta sin datos de pistas. Carga la zona para que la ruta siga los caminos.</div>`;
  if (!s.ban && !s.restr && !r.areas?.length && s.total && !s.none) h += `<div class="okbox">Sin prohibiciones conocidas en los datos del mapa. Respeta siempre las señales en el terreno.</div>`;
  return h; }
function stagesHtml(r){ if (r.type==='dia' || !r.wpIdx) return '';
  const c=cum(r.geom), cut=[0]; r.wps.forEach((w,i)=>{ if (w.stage && r.wpIdx[i]!=null) cut.push(r.wpIdx[i]); }); cut.push(r.geom.length-1);
  let h='<h3>Etapas</h3>'; if (cut.length<3) h+='<p><small>Toca un punto de la ruta y elige “Marcar fin de etapa” para dividirla en días.</small></p>';
  for (let k=1;k<cut.length;k++){ const end=r.geom[cut[k]]; const m=c[cut[k]]-c[cut[k-1]];
    const near=[...NET.pois, ...S.pois].filter(p=>['camping','libre','refugio'].includes(p.k)).map(p=>({p, d:dist(p.p,end)})).filter(x=>x.d<8000).sort((a,b)=>a.d-b.d).slice(0,3);
    h+=`<div class="card"><b>Etapa ${k}</b> · ${fmtKm(m)}<br><small>Para dormir cerca del final:</small> ${near.length?near.map(x=>esc((x.p.t?.name||PT[x.p.k].n)+' ('+PT[x.p.k].n.toLowerCase()+', '+fmtKm(x.d)+')')).join(' · '):'<small>no hay campings ni refugios cargados a menos de 8 km</small>'}</div>`; }
  return h; }
function tramosHtml(r){ if (!r.segs?.length) return '';
  return '<h3>Tramos</h3>'+r.segs.map((x,i)=>`<div class="tramo"><div class="sw ${x.lv===3&&!x.asph?'k':''}" style="background:${segColor(x)}"></div><div><b>${esc(segLabel(x))}</b>${x.name?' · '+esc(x.name):''}
   <div class="tags">${x.feat.map(f=>`<span class="tag ${f==='Vadeo'?'water':f.startsWith('Barro')||f.startsWith('Tierra')?'mud':''}">${esc(f)}</span>`).join('')}${x.legal.s!=='ok'&&x.legal.s!=='?'?`<span class="tag w">${esc(x.legal.why)}</span>`:''}</div></div>
   <button class="btn sm" data-zoomseg="${i}">${fmtKm(x.m)}</button></div>`).join(''); }
function renderRutas(){
  const p=document.querySelector('.pane[data-p=rutas]'); const r=activeRoute(); let h='';
  if (draft){ h += `<h2>${draft.source==='plan'?'Planificar ruta':'Editar ruta'}</h2>
    <label class="f"><span>Nombre</span><input id="rName" value="${esc(draft.name)}" placeholder="Por ejemplo: Pistas de la sierra"></label>
    <div class="seg" id="rType">${Object.entries(TYPES).map(([k,v])=>`<button data-k="${k}" class="${draft.type===k?'on':''}">${v}</button>`).join('')}</div>
    <p><small>Toca el mapa para añadir puntos de paso. Arrastra un punto para moverlo y tócalo para borrarlo o marcar fin de etapa. ${NET.ways.size?'La ruta sigue las pistas cargadas.':'<b>Sin zona cargada: se unen en línea recta.</b>'}</small></p>
    <div class="row"><button class="btn" id="rUndo">Deshacer</button><button class="btn" id="rRev">Invertir</button><button class="btn" id="rLoop">Cerrar circular</button><button class="btn pri grow" id="rSave">Guardar</button><button class="btn" id="rCancel">Cancelar</button></div>
    ${statsHtml(draft)}${stagesHtml(draft)}${tramosHtml(draft)}`; }
  else if (r){ h += `<div class="row"><button class="btn sm" id="rBack">← Mis rutas</button></div><h2>${esc(r.name)}</h2><small>${esc(TYPES[r.type]||'')} · ${r.source==='gpx'?'Importada':r.source==='track'?'Grabada con GPS':'Planificada'} · ${esc(r.created)}</small>
    <div class="row" style="margin-top:8px"><button class="btn pri" id="rNav">Navegar</button>${r.source==='plan'?'<button class="btn" id="rEdit">Editar</button>':''}<button class="btn" id="rGpx">GPX</button><button class="btn" id="rKml">KML</button><button class="btn" id="rShare">Compartir</button><button class="btn danger" id="rDel">Borrar</button></div>
    ${statsHtml(r)}${stagesHtml(r)}${tramosHtml(r)}`; }
  else { h += `<h2>Rutas</h2><div class="row"><button class="btn pri" id="rNew">Nueva ruta</button><label class="btn" style="display:grid;place-items:center">Importar GPX o KML<input type="file" id="rFile" accept=".gpx,.kml,.xml,application/gpx+xml,application/vnd.google-earth.kml+xml" hidden></label><button class="btn" id="rPaste">Pegar código</button></div>
    <div class="list card">${S.routes.length?S.routes.map(x=>{ const s=x.stats||{total:0,lv:[0,0,0,0]}; const T=s.total||1;
      return `<div class="it"><div class="grow"><b>${esc(x.name)}</b><br><small>${esc(TYPES[x.type]||'')} · ${fmtKm(s.total)}</small><div class="bar" style="height:7px">${LV.map((l,i)=>s.lv[i]?`<i style="width:${s.lv[i]/T*100}%;background:${l.c}"></i>`:'').join('')}</div></div><button class="btn sm" data-open="${esc(x.id)}">Abrir</button></div>`; }).join('')
      :'<p>Aún no tienes rutas. Carga una zona en el mapa y crea una nueva, o importa un GPX de Wikiloc, OsmAnd o tu Garmin.</p>'}</div>`; }
  p.innerHTML = h;
}
document.querySelector('.pane[data-p=rutas]').addEventListener('click', async e=>{
  const t=e.target.closest('button'); if (!t) return; const id=t.id; const r=activeRoute();
  if (t.dataset.open){ S.active=t.dataset.open; save(); const x=activeRoute(); drawRoute(x); if (x.geom.length) map.fitBounds(L.latLngBounds(x.geom),{padding:[30,30]}); renderRutas(); return; }
  if (t.dataset.zoomseg!=null){ const x=r.segs[+t.dataset.zoomseg]; map.fitBounds(L.latLngBounds(r.geom.slice(x.i0,x.i1+1)),{padding:[60,60], maxZoom:16}); if (innerWidth<1000) setSheet('closed'); return; }
  if (t.dataset.k){ draft.type=t.dataset.k; renderRutas(); drawRoute(draft); return; }
  if (id==='rNew') newRoute();
  if (id==='rUndo'){ draft.wps.pop(); replan(); }
  if (id==='rRev'){ draft.wps.reverse(); replan(); }
  if (id==='rLoop' && draft.wps.length>1){ draft.wps.push({...draft.wps[0], stage:false}); replan(); }
  if (id==='rCancel'){ draft=null; drawRoute(activeRoute()); renderRutas(); }
  if (id==='rSave'){ if (draft.geom.length<2) return toast('Añade al menos dos puntos');
    draft.name = $('#rName').value.trim() || 'Ruta '+(S.routes.length+1);
    const i=S.routes.findIndex(x=>x.id===draft.id); const clean={...draft}; if (i>=0) S.routes[i]=clean; else S.routes.unshift(clean);
    S.active=draft.id; draft=null; save(); drawRoute(activeRoute()); renderRutas(); toast('Ruta guardada'); }
  if (id==='rBack'){ S.active=null; save(); drawRoute(null); renderRutas(); }
  if (id==='rEdit'){ draft=JSON.parse(JSON.stringify(r)); replan(); }
  if (id==='rDel'){ const ok=await modal(`<p>¿Borrar la ruta <b>${esc(r.name)}</b>?</p>`, [['Cancelar',null],['Borrar',1,'pri']]); if (ok){ S.routes=S.routes.filter(x=>x.id!==r.id); S.active=null; save(); drawRoute(null); renderRutas(); } }
  if (id==='rGpx') shareFile((r.name||'ruta')+'.gpx', toGPX(r), 'application/gpx+xml');
  if (id==='rKml') shareFile((r.name||'ruta')+'.kml', toKML(r), 'application/vnd.google-earth.kml+xml');
  if (id==='rShare') copyText(routeCode(r));
  if (id==='rPaste'){ const x=await modal('<h3>Pegar código de ruta</h3><textarea id="code" placeholder="R4X4:…"></textarea>', [['Cancelar',null],['Añadir',1,'pri']]); if (x) importCode(x.f.code); }
  if (id==='rNav') startNav(r);
});
document.querySelector('.pane[data-p=rutas]').addEventListener('input', e=>{ if (e.target.id==='rName' && draft) draft.name=e.target.value; });
document.querySelector('.pane[data-p=rutas]').addEventListener('change', async e=>{ if (e.target.id==='rFile'){ for (const f of e.target.files) importText(await f.text(), f.name); e.target.value=''; } });
document.addEventListener('dragover', e=>e.preventDefault());
document.addEventListener('drop', async e=>{ e.preventDefault(); for (const f of e.dataTransfer.files) importText(await f.text(), f.name); });

/* ---------- GPS y navegación ---------- */
const NV = {on:false, watch:null, route:null, c:null, idx:0, track:[], done:0, follow:true, sim:null, last:null, lastAlert:'', lock:null, mk:null, acc:null};
async function startNav(r){
  NV.route=r||null; NV.c=r?cum(r.geom):null; NV.idx=0; NV.track=[]; NV.done=0; NV.lastAlert=''; NV.on=true;
  document.body.classList.add('nav'); $('#hud').hidden=false; setSheet('closed'); $('#fabGps').classList.add('on');
  if (r){ drawRoute(r); map.fitBounds(L.latLngBounds(r.geom),{padding:[40,40]}); }
  try { NV.lock = await navigator.wakeLock?.request('screen'); } catch {}
  if (!navigator.geolocation){ gpsFail(); return; }
  NV.watch = navigator.geolocation.watchPosition(onPos, err=>{ if (err.code===1) gpsFail(); else hudAlert('Buscando señal GPS…','b'); }, {enableHighAccuracy:true, maximumAge:2000, timeout:25000});
  hudSeg('Buscando señal GPS…'); }
function gpsFail(){ hudSeg(isPreview || window.self!==window.top ? 'El GPS está bloqueado en la vista previa. Pulsa “Simular” para probar o instala la app.' : 'Permite el acceso a la ubicación en el navegador para usar el GPS.'); }
function stopNav(){ if (NV.watch!=null) navigator.geolocation.clearWatch(NV.watch); clearInterval(NV.sim); NV.sim=null; NV.watch=null; NV.on=false;
  try { NV.lock?.release(); } catch {} document.body.classList.remove('nav'); $('#hud').hidden=true; $('#fabGps').classList.remove('on'); $('#hSim').classList.remove('on');
  if (NV.track.length>10){ modal(`<h3>Guardar el recorrido</h3><p>Has grabado ${fmtKm(NV.done)}.</p><label class="f"><span>Nombre</span><input id="tn" value="Recorrido ${today()}"></label>`, [['Descartar',null],['Guardar',1,'pri']]).then(x=>{
    if (!x) return; const r={id:uid(), name:x.f.tn, type:'dia', source:'track', geom:NV.track.slice(), wps:[{lat:NV.track[0][0],lng:NV.track[0][1]},{lat:NV.track.at(-1)[0],lng:NV.track.at(-1)[1]}], created:today()};
    analyze(r,true); S.routes.unshift(r); save(); renderRutas(); toast('Recorrido guardado en Rutas'); }); } }
function hudSeg(t){ $('#hSeg').innerHTML=t; }
function hudAlert(t, cls=''){ const a=$('#hAlert'); if (!t){ a.hidden=true; NV.lastAlert=''; return; } a.hidden=false; a.className='hudalert '+cls; a.textContent=t;
  if (t!==NV.lastAlert){ NV.lastAlert=t; try { navigator.vibrate?.([200,100,200]); } catch {} } }
function onPos(pos){
  const p=[pos.coords.latitude, pos.coords.longitude];
  if (!NV.mk){ NV.mk=L.marker(p,{icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[22,22]}), zIndexOffset:1000}).addTo(meLayer); NV.acc=L.circle(p,{radius:pos.coords.accuracy||20, weight:1, color:'#1f63d6', fillOpacity:.1, interactive:false}).addTo(meLayer); }
  NV.mk.setLatLng(p); NV.acc.setLatLng(p).setRadius(pos.coords.accuracy||20);
  if (NV.follow) map.setView(p, Math.max(map.getZoom(), 15), {animate:true});
  if (NV.last){ const d=dist(NV.last,p); if (d>4){ NV.done+=d; NV.track.push(p); NV.last=p; } } else { NV.last=p; NV.track.push(p); }
  $('#hSpd').textContent = pos.coords.speed!=null ? Math.round(pos.coords.speed*3.6)+' km/h' : '–';
  $('#hAlt').textContent = pos.coords.altitude!=null ? Math.round(pos.coords.altitude)+' m' : '–';
  $('#hDone').textContent = fmtKm(NV.done);
  S.lastPos={p, t:Date.now()};
  const r=NV.route; if (!r){ hudSeg('Grabando recorrido. Sin ruta cargada.'); return; }
  let bi=NV.idx, bd=Infinity; const lo=Math.max(1,NV.idx-50), hi=Math.min(r.geom.length-1, NV.idx+300);
  const scan=(a,b)=>{ for (let i=a;i<=b;i++){ const d=segDist(p,r.geom[i-1],r.geom[i]); if (d<bd){ bd=d; bi=i; } } };
  scan(lo,hi); if (bd>80) scan(1, r.geom.length-1); NV.idx=bi;
  const pos_m = NV.c[bi-1]+dist(r.geom[bi-1], p);
  $('#hLeft').textContent = fmtKm(Math.max(0, NV.c.at(-1)-pos_m));
  const seg = r.segs.find(s=>bi-1>=s.i0 && bi-1<s.i1) || r.segs.at(-1);
  if (seg) hudSeg(`<b style="color:${seg.lv===3?'#fff':segColor(seg)}">●</b> ${esc(segLabel(seg))}${seg.name?' · '+esc(seg.name):''}${seg.feat.length?' · '+seg.feat.map(esc).join(', '):''}`);
  if (bd>60) { hudAlert(`Fuera de ruta: estás a ${Math.round(bd)} m del track`, 'r'); return; }
  let warn='', cls='';
  for (const s of r.segs){ if (s.i0 < bi) continue; const ahead=NV.c[s.i0]-pos_m; if (ahead>1500) break;
    if (s.legal.s==='no'){ warn=`A ${Math.round(ahead)} m: tramo con prohibición de circular`; break; }
    if (s.feat.includes('Vadeo')){ warn=`A ${Math.round(ahead)} m: vadeo`; cls='b'; break; }
    if (s.lv>=2 && !s.asph && seg && s.lv>seg.lv){ warn=`A ${Math.round(ahead)} m: empieza tramo ${LV[s.lv].n.toLowerCase()} (${LV[s.lv].d.toLowerCase()})`; cls='r'; break; } }
  if (!warn && seg?.legal.s==='no') warn='Estás en un tramo con prohibición de circular';
  hudAlert(warn, cls);
}
function simulate(){ const r=NV.route; if (!r){ toast('Abre una ruta y pulsa Navegar para simular'); return; }
  if (NV.sim){ clearInterval(NV.sim); NV.sim=null; $('#hSim').classList.remove('on'); return; }
  if (NV.watch!=null){ navigator.geolocation.clearWatch(NV.watch); NV.watch=null; }
  $('#hSim').classList.add('on'); const c=cum(r.geom); let m=0;
  NV.sim=setInterval(()=>{ m+=60; if (m>c.at(-1)){ clearInterval(NV.sim); NV.sim=null; return; } let i=1; while (c[i]<m) i++;
    const t=(m-c[i-1])/(c[i]-c[i-1]||1), a=r.geom[i-1], b=r.geom[i];
    onPos({coords:{latitude:a[0]+(b[0]-a[0])*t, longitude:a[1]+(b[1]-a[1])*t, speed:30/3.6, altitude:900+Math.round(Math.sin(m/900)*120), accuracy:8}}); }, 700); }
$('#hStop').onclick=stopNav; $('#hSim').onclick=simulate;
$('#hFollow').onclick=()=>{ NV.follow=!NV.follow; $('#hFollow').classList.toggle('on', NV.follow); };
map.on('dragstart', ()=>{ if (NV.on && NV.follow){ NV.follow=false; $('#hFollow').classList.remove('on'); } });
$('#fabGps').onclick=()=>{ if (NV.on) { NV.follow=true; $('#hFollow').classList.add('on'); if (NV.last) map.setView(NV.last, 16); } else startNav(activeRoute()); };

/* ---------- Avisos: fuego, caza, normativa, tiempo ---------- */
function fireStatus(d=new Date()){ const m=d.getMonth()+1, day=d.getDate(); const md=m*100+day;
  if (md>=601 && md<=1015) return {lvl:'alto', short:'Época de peligro alto de incendios: prohibido hacer fuego en el monte, incluidas barbacoas en casi todas las comunidades.'};
  if ((md>=301 && md<=531) || (md>=1016 && md<=1031)) return {lvl:'medio', short:'Época de peligro medio en varias comunidades: fuego solo en barbacoas habilitadas y si no hay alerta del día.'};
  return {lvl:'bajo', short:'Fuera de la época de peligro alto: fuego solo en barbacoas o fogones habilitados, nunca en el monte, y sin viento ni alerta del día.'}; }
function huntStatus(d=new Date()){ const m=d.getMonth()+1;
  if (m>=10 || m<=2) return 'Temporada general de caza abierta (caza mayor y menor, aprox. de octubre a febrero). Hay batidas y monterías sobre todo jueves, fines de semana y festivos.';
  if (m>=8 && m<=9) return 'Media veda (codorniz, tórtola, paloma) en agosto y septiembre en muchas comunidades.';
  return 'Fuera de la temporada general. Puede haber controles de población y caza de corzo o jabalí en espera.'; }
async function weather(){ const box=$('#wx'); if (!box) return; const c=map.getCenter();
  box.innerHTML='<small>Consultando el tiempo…</small>';
  try { const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(3)}&longitude=${c.lng.toFixed(3)}&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,wind_speed_10m_max&past_days=3&forecast_days=3&timezone=auto`);
    const j=await r.json(); const d=j.daily; const rain3=d.precipitation_sum.slice(0,3).reduce((a,b)=>a+(b||0),0);
    box.innerHTML = `<div class="${rain3>10?'warnbox':'okbox'}">${rain3>10?`<b>Han caído ${rain3.toFixed(0)} mm en los últimos 3 días:</b> espera barro en pistas de tierra y vadeos más profundos.`:`Lluvia de los últimos 3 días: ${rain3.toFixed(1)} mm.`}</div>
      <div class="list">${d.time.slice(3).map((t,i)=>`<div class="it"><b class="grow">${new Date(t+'T12:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric'})}</b><span>${Math.round(d.temperature_2m_min[i+3])}–${Math.round(d.temperature_2m_max[i+3])} °C · ${(d.precipitation_sum[i+3]||0).toFixed(1)} mm · viento ${Math.round(d.wind_speed_10m_max[i+3])} km/h</span></div>`).join('')}</div><small>Datos de Open-Meteo para el centro del mapa.</small>`;
  } catch { box.innerHTML='<small>No se puede consultar el tiempo ahora (sin conexión o bloqueado en la vista previa).</small>'; } }
function renderAvisos(){ const f=fireStatus();
  document.querySelector('.pane[data-p=avisos]').innerHTML = `<h2>Avisos</h2>
  <h3>Fuego</h3><div class="firebox"><b>${f.lvl==='alto'?'PROHIBIDO HACER FUEGO':'Fuego: solo en zonas habilitadas'}</b><br>${esc(f.short)}</div>
  <p>Hacer fuego en terreno forestal está prohibido casi siempre. En el mapa solo verás barbacoas y fogones habilitados (letra F). Aun así, cada comunidad publica cada día el nivel de riesgo y puede prohibirlo.</p>
  <div class="row"><a class="btn" style="display:grid;place-items:center" href="https://www.aemet.es/es/eltiempo/prediccion/incendios" target="_blank" rel="noopener">Riesgo de incendio (AEMET)</a><a class="btn" style="display:grid;place-items:center" href="https://www.ipma.pt/pt/riscoincendio/rcm.pt/" target="_blank" rel="noopener">Portugal (IPMA)</a></div>
  <small>Fechas orientativas: la época de peligro alto suele ir de junio a mediados de octubre y cada comunidad fija la suya.</small>
  <h3>Caza</h3><div class="warnbox">${esc(huntStatus())}</div>
  <p>Si ves carteles de “batida” o “montería en curso”, no entres en esa pista. Ve despacio, con luces encendidas, y respeta las indicaciones de los puestos.</p>
  <h3>Tiempo en la zona</h3><div id="wx"></div><button class="btn sm" id="wxBtn">Actualizar con el centro del mapa</button>
  <h3>Normativa de circulación</h3>
  <div class="card"><p>En España la circulación por pistas forestales la regula la Ley de Montes (art. 54 bis) y cada comunidad autónoma, con reglas distintas para parques naturales, épocas de incendio y grupos de vehículos. En Portugal hay limitaciones parecidas en áreas protegidas y en épocas de riesgo.</p>
  <p>La app marca en morado los caminos que en OpenStreetMap tienen prohibición o acceso restringido, y en azul verdoso discontinuo los límites de espacios protegidos. <b>Si un camino no tiene datos no significa que esté permitido</b>: manda siempre la señal del terreno (cadena, barrera o señal de prohibido vehículos de motor).</p>
  <p>Modo actual: <b>${S.settings.legal==='evitar'?'Evitar caminos prohibidos al planificar':'Avisar de los caminos prohibidos'}</b>. Se cambia en Ajustes.</p></div>`;
  $('#wxBtn').onclick=weather; weather(); }

/* ---------- Vehículo ---------- */
function maintStatus(m){ const v=S.veh, km=+v.km||0; let st='na', txt='Sin registro', r=0;
  if (m.lastDate || m.lastKm!==''){ st='ok'; const parts=[];
    if (m.km && m.lastKm!==''){ const left=+m.lastKm+m.km-km; r=Math.max(r,1-left/m.km); parts.push(left<0?`pasado ${(-left).toLocaleString('es-ES')} km`:`faltan ${left.toLocaleString('es-ES')} km`); }
    if (m.mo && m.lastDate){ const due=new Date(m.lastDate); due.setMonth(due.getMonth()+m.mo); const days=Math.round((due-new Date())/864e5); r=Math.max(r,1-days/(m.mo*30)); parts.push(days<0?`vencido hace ${-days} días`:days<45?`en ${days} días`:'hasta '+due.toLocaleDateString('es-ES',{month:'short',year:'numeric'})); }
    txt=parts.join(' · ')||'Hecho'; st = r>=1?'due':r>=.85?'soon':'ok'; }
  return {st, txt}; }
function renderVeh(){ const v=S.veh;
  document.querySelector('.pane[data-p=vehiculo]').innerHTML = `<h2>${esc(v.model)}</h2>
  <div class="row"><label class="f grow"><span>Kilómetros actuales</span><input id="vKm" inputmode="numeric" value="${esc(v.km)}" placeholder="Ej. 245000"></label><label class="f grow"><span>Altura libre (cm)</span><input id="vClear" inputmode="decimal" value="${esc(v.clear)}"></label><label class="f grow"><span>Neumáticos</span><input id="vTyres" value="${esc(v.tyres)}" placeholder="Ej. 235/85 R16"></label></div>
  <label class="f"><span>Notas</span><input id="vNotes" value="${esc(v.notes)}"></label>
  <h3>Revisiones</h3><small>Intervalos orientativos para el motor 2.5 TDiC; ajústalos a tu manual o a lo que te diga tu taller. En uso 4x4 con barro y polvo conviene acortarlos.</small>
  <div class="list card">${v.maint.map((m,i)=>{ const s=maintStatus(m); return `<div class="it"><div class="grow"><b>${esc(m.n)}</b><br><small>Cada ${m.km?m.km.toLocaleString('es-ES')+' km':''}${m.km&&m.mo?' o ':''}${m.mo?m.mo+' meses':''}${m.lastDate?' · última: '+esc(m.lastDate)+(m.lastKm!==''?' a '+(+m.lastKm).toLocaleString('es-ES')+' km':''):''}</small></div><span class="st ${s.st}">${esc(s.txt)}</span><button class="btn sm" data-done="${i}">Hecho</button><button class="btn sm" data-edit="${i}" aria-label="Editar">…</button></div>`; }).join('')}</div>
  <button class="btn sm" id="vAddM">Añadir revisión</button>
  <h3>Revisión antes de salir</h3>
  <div class="card">${CHECK.map((c,i)=>`<label class="chk"><input type="checkbox" data-chk="${i}" ${v.checks[i]?'checked':''}>${esc(c)}</label>`).join('')}<div class="row" style="margin-top:8px"><button class="btn sm" id="vChkReset">Desmarcar todo</button><small>${Object.values(v.checks).filter(Boolean).length} de ${CHECK.length}</small></div></div>
  <h3>Modificaciones</h3>
  <div class="list card">${v.mods.length?v.mods.map((m,i)=>`<div class="it"><div class="grow"><b>${esc(m.text)}</b><br><small>${esc(m.date)}${m.km?' · '+esc(m.km)+' km':''}${m.cost?' · '+esc(m.cost)+' €':''}</small></div><button class="btn sm danger" data-delmod="${i}">Borrar</button></div>`).join(''):'<p><small>Ninguna todavía. Ejemplo: ruedas más grandes (+2/3 cm de altura libre).</small></p>'}</div>
  <button class="btn sm" id="vAddMod">Añadir modificación</button>
  <h3>Historial</h3><div class="list card">${v.log.length?v.log.slice(0,30).map(l=>`<div class="it"><span class="grow">${esc(l.n)}</span><small>${esc(l.date)}${l.km?' · '+esc(l.km)+' km':''}</small></div>`).join(''):'<p><small>Cada revisión marcada como hecha queda apuntada aquí.</small></p>'}</div>`; }
const vp = document.querySelector('.pane[data-p=vehiculo]');
vp.addEventListener('change', e=>{ const t=e.target, v=S.veh;
  if (t.id==='vKm') v.km=t.value.replace(/\D/g,''); if (t.id==='vClear') v.clear=t.value; if (t.id==='vTyres') v.tyres=t.value; if (t.id==='vNotes') v.notes=t.value;
  if (t.dataset.chk!=null) v.checks[t.dataset.chk]=t.checked;
  save(); renderVeh(); });
vp.addEventListener('click', async e=>{ const t=e.target.closest('button'); if (!t) return; const v=S.veh;
  if (t.dataset.done!=null){ const m=v.maint[+t.dataset.done];
    const x=await modal(`<h3>${esc(m.n)}</h3><label class="f"><span>Fecha</span><input type="date" id="d" value="${today()}"></label><label class="f"><span>Kilómetros</span><input id="k" inputmode="numeric" value="${esc(v.km)}"></label><label class="f"><span>Nota</span><input id="n" placeholder="Aceite usado, taller…"></label>`, [['Cancelar',null],['Guardar',1,'pri']]);
    if (x){ m.lastDate=x.f.d; m.lastKm=x.f.k.replace(/\D/g,''); if (+m.lastKm>(+v.km||0)) v.km=m.lastKm; v.log.unshift({n:m.n+(x.f.n?' — '+x.f.n:''), date:x.f.d, km:m.lastKm}); save(); renderVeh(); } }
  if (t.dataset.edit!=null){ const m=v.maint[+t.dataset.edit];
    const x=await modal(`<h3>Editar revisión</h3><label class="f"><span>Nombre</span><input id="n" value="${esc(m.n)}"></label><div class="row"><label class="f grow"><span>Cada (km, 0 = no aplica)</span><input id="k" inputmode="numeric" value="${m.km}"></label><label class="f grow"><span>Cada (meses)</span><input id="mo" inputmode="numeric" value="${m.mo}"></label></div>`, [['Borrar','del','danger'],['Cancelar',null],['Guardar',1,'pri']]);
    if (x?.v==='del'){ v.maint.splice(+t.dataset.edit,1); } else if (x){ m.n=x.f.n; m.km=+x.f.k||0; m.mo=+x.f.mo||0; } save(); renderVeh(); }
  if (t.id==='vAddM'){ const x=await modal(`<h3>Nueva revisión</h3><label class="f"><span>Nombre</span><input id="n"></label><div class="row"><label class="f grow"><span>Cada (km)</span><input id="k" inputmode="numeric"></label><label class="f grow"><span>Cada (meses)</span><input id="mo" inputmode="numeric"></label></div>`, [['Cancelar',null],['Añadir',1,'pri']]);
    if (x && x.f.n){ v.maint.push({id:uid(), n:x.f.n, km:+x.f.k||0, mo:+x.f.mo||0, lastKm:'', lastDate:''}); save(); renderVeh(); } }
  if (t.id==='vChkReset'){ v.checks={}; save(); renderVeh(); }
  if (t.id==='vAddMod'){ const x=await modal(`<h3>Nueva modificación</h3><label class="f"><span>Qué has cambiado</span><input id="t" placeholder="Ej. Suspensión +5 cm, snorkel, defensa…"></label><div class="row"><label class="f grow"><span>Fecha</span><input type="date" id="d" value="${today()}"></label><label class="f grow"><span>Km</span><input id="k" inputmode="numeric" value="${esc(v.km)}"></label><label class="f grow"><span>Coste (€)</span><input id="c" inputmode="decimal"></label></div>`, [['Cancelar',null],['Añadir',1,'pri']]);
    if (x && x.f.t){ v.mods.unshift({text:x.f.t, date:x.f.d, km:x.f.k, cost:x.f.c}); save(); renderVeh(); } }
  if (t.dataset.delmod!=null){ v.mods.splice(+t.dataset.delmod,1); save(); renderVeh(); } });

/* ---------- Grupo ---------- */
function drawMates(){ mateLayer.clearLayers(); for (const m of S.mates) mateLayer.addLayer(L.marker(m.p,{icon:L.divIcon({className:'',html:`<div class="mate">${esc(m.name)}</div>`,iconSize:null, iconAnchor:[0,10]})}).bindPopup(`<b>${esc(m.name)}</b><br>Posición de ${esc(new Date(m.t).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}))}`)); }
function renderGrupo(){ document.querySelector('.pane[data-p=grupo]').innerHTML = `<h2>Grupo</h2>
  <label class="f"><span>Tu nombre en el grupo</span><input id="gName" value="${esc(S.settings.name)}" placeholder="Ej. Manu"></label>
  <h3>Compartir ruta</h3><p>Abre una ruta y pulsa <b>Compartir</b> para copiar su código, o expórtala en GPX. Tus compañeros la añaden con <b>Pegar código</b> o importando el GPX.</p>
  <h3>Posiciones</h3><p>Manda tu posición por WhatsApp o Telegram cuando tengas cobertura. Quien la pegue aquí te verá en su mapa.</p>
  <div class="row"><button class="btn pri" id="gSend">Enviar mi posición</button><button class="btn" id="gAdd">Pegar posición de un compañero</button></div>
  <div class="list card">${S.mates.length?S.mates.map((m,i)=>`<div class="it"><div class="grow"><b>${esc(m.name)}</b><br><small>${esc(new Date(m.t).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}))}</small></div><button class="btn sm" data-go="${i}">Ver</button><button class="btn sm danger" data-rm="${i}">Quitar</button></div>`).join(''):'<p><small>Aún no hay posiciones de compañeros.</small></p>'}</div>
  <div class="card"><b>Próximo paso:</b> ver a todo el grupo moverse en directo en el mapa. Necesita un pequeño servidor para repartir las posiciones; lo añadimos en la siguiente versión.</div>`; }
const gp=document.querySelector('.pane[data-p=grupo]');
gp.addEventListener('change', e=>{ if (e.target.id==='gName'){ S.settings.name=e.target.value.trim(); save(); } });
gp.addEventListener('click', async e=>{ const t=e.target.closest('button'); if (!t) return;
  if (t.id==='gSend'){ const p = NV.last || S.lastPos?.p || [map.getCenter().lat, map.getCenter().lng]; const src = NV.last||S.lastPos ? 'GPS' : 'centro del mapa';
    const name=S.settings.name||'Yo'; const code=`R4X4POS:${name};${p[0].toFixed(5)};${p[1].toFixed(5)};${Date.now()}`;
    const txt=`${name} está aquí (${src}): https://www.openstreetmap.org/?mlat=${p[0].toFixed(5)}&mlon=${p[1].toFixed(5)}#map=15/${p[0].toFixed(5)}/${p[1].toFixed(5)}\n${code}`;
    try { if (navigator.share){ await navigator.share({text:txt}); return; } } catch {} copyText(txt); }
  if (t.id==='gAdd'){ const x=await modal('<h3>Pegar posición</h3><p><small>Pega el mensaje que te han mandado, o unas coordenadas como 40.41234, -3.70123.</small></p><textarea id="pp"></textarea><label class="f"><span>Nombre (si no viene en el mensaje)</span><input id="pn"></label>', [['Cancelar',null],['Añadir',1,'pri']]);
    if (!x) return; let m=x.f.pp.match(/R4X4POS:([^;]*);(-?[\d.]+);(-?[\d.]+);(\d+)/), mate;
    if (m) mate={name:m[1], p:[+m[2],+m[3]], t:+m[4]}; else { m=x.f.pp.match(/(-?\d{1,2}\.\d+)[,;\s]+(-?\d{1,3}\.\d+)/); if (m) mate={name:x.f.pn||'Compañero', p:[+m[1],+m[2]], t:Date.now()}; }
    if (!mate) return toast('No encuentro coordenadas en el texto');
    S.mates=S.mates.filter(o=>o.name!==mate.name); S.mates.push(mate); save(); drawMates(); renderGrupo(); map.setView(mate.p, 14); }
  if (t.dataset.go!=null){ map.setView(S.mates[+t.dataset.go].p, 15); if (innerWidth<1000) setSheet('closed'); }
  if (t.dataset.rm!=null){ S.mates.splice(+t.dataset.rm,1); save(); drawMates(); renderGrupo(); } });

/* ---------- Ajustes y mapas sin conexión ---------- */
function tileList(b, z0, z1){ const out=[]; for (let z=z0; z<=z1; z++){ const n=2**z;
  const x0=Math.floor((b.getWest()+180)/360*n), x1=Math.floor((b.getEast()+180)/360*n);
  const y=la=>Math.floor((1-Math.log(Math.tan(la*rad)+1/Math.cos(la*rad))/Math.PI)/2*n);
  for (let x=x0;x<=x1;x++) for (let yy=y(b.getNorth()); yy<=y(b.getSouth()); yy++) out.push([z,x,yy]); } return out; }
function tileUrl(k,[z,x,y]){ const b=BASES[k]; const s=(b.s||'abc'); return b.u.replace('{s}', s[Math.abs(x+y)%s.length]).replace('{z}',z).replace('{x}',x).replace('{y}',y); }
let dlStop=false;
async function downloadTiles(){ const k=$('#oLayer').value, z1=+$('#oZoom').value, b=BASES[k]; const z0=Math.max(8, Math.min(map.getZoom(), z1)-4);
  const list=tileList(map.getBounds(), z0, Math.min(z1, b.offMax));
  if (list.length>6000) return toast(`Son ${list.length} teselas: acerca el mapa o baja el detalle (máx. 6000 por descarga).`, 5000);
  const c=await cacheOpen('r4x4-tiles'); if (!c) return toast('Este navegador no permite guardar mapas aquí. Usa la app instalada.', 5000);
  dlStop=false; const pr=$('#oProg i'), lab=$('#oLab'); let done=0, fail=0;
  const work=async()=>{ while(list.length && !dlStop){ const t=list.shift(), u=tileUrl(k,t);
      try { if (!(await c.match(u))){ const r=await fetch(u,{mode:'no-cors'}); await c.put(u,r); } } catch { fail++; }
      done++; pr.style.width=(done/(done+list.length)*100)+'%'; lab.textContent=`${done} teselas${fail?' · '+fail+' fallidas':''}`; } };
  await Promise.all([work(),work(),work(),work()]);
  S.offlineTiles=(S.offlineTiles||0)+done-fail; save(); toast(dlStop?'Descarga detenida':'Mapa guardado para usar sin conexión'); renderAjustes(); }
function renderAjustes(){ setTimeout(swStatus,0); const st=S.settings;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  document.querySelector('.pane[data-p=ajustes]').innerHTML = `<h2>Ajustes</h2>
  <h3>Caminos con prohibición</h3><div class="seg" id="sLegal"><button data-v="avisar" class="${st.legal==='avisar'?'on':''}">Avisar</button><button data-v="evitar" class="${st.legal==='evitar'?'on':''}">Evitar al planificar</button></div>
  <h3>Dificultad máxima para planificar</h3><div class="seg" id="sMax">${LV.map((l,i)=>`<button data-v="${i}" class="${st.maxLv===i?'on':''}">${l.n}</button>`).join('')}</div>
  <label class="chk"><input type="checkbox" id="sTracks" ${st.preferTracks?'checked':''}>Preferir pistas antes que asfalto</label>
  <h3>Puntos de interés en el mapa</h3><div class="card">${Object.entries(PT).filter(([k])=>k!=='mio').map(([k,p])=>`<label class="chk"><input type="checkbox" data-poi="${k}" ${st.poi[k]?'checked':''}><span class="poi" style="background:${p.c};display:inline-block">${p.l}</span>${esc(p.n)}</label>`).join('')}<small>Mantén pulsado el mapa (o clic derecho) para añadir un punto propio.</small></div>
  <h3>Mapas sin conexión</h3>
  <p id="swSt"><small>Comprobando el modo sin conexión…</small></p>
  <p>Encuadra la zona en el mapa y descárgala. Las pistas, la normativa y los puntos de cada zona que cargas también se guardan.</p>
  <label class="f"><span>Mapa a descargar</span><select id="oLayer">${Object.entries(BASES).filter(([,b])=>b.off).map(([k,b])=>`<option value="${k}" ${k==='mtn'?'selected':''}>${esc(b.n)}</option>`).join('')}</select></label>
  <label class="f"><span>Detalle máximo</span><select id="oZoom"><option value="14">Medio (zoom 14)</option><option value="15" selected>Alto (zoom 15)</option><option value="16">Muy alto (zoom 16)</option></select></label>
  <div class="row"><button class="btn pri" id="oGo">Descargar zona visible</button><button class="btn" id="oStop">Parar</button><button class="btn danger" id="oClear">Borrar mapas guardados</button></div>
  <div class="prog" id="oProg"><i></i></div><small id="oLab">${S.offlineTiles?S.offlineTiles+' teselas guardadas':'Nada descargado todavía'} · ${S.zones.length} zonas de datos guardadas</small>
  <p><small>OpenStreetMap no permite descargas masivas de su mapa estándar, por eso no aparece aquí.</small></p>
  <h3>Instalar la app en el móvil</h3>
  <div class="card">${standalone?'<b>La app está instalada.</b> Funciona sin conexión con lo que hayas descargado.':`${isPreview?'<p><b>Ahora estás en la vista previa de Claude</b>, donde el GPS, el mapa de fondo y las descargas están bloqueados.</p>':''}<p>Abre la dirección donde esté publicada la app en Chrome (Android) o Safari (iPhone) y elige <b>Añadir a pantalla de inicio</b>. Desde ahí funciona como una app, con GPS y sin conexión.</p>`}</div>
  <h3>Copia de seguridad</h3><p><small>Rutas, vehículo y puntos se guardan en este dispositivo. Haz copia de vez en cuando.</small></p>
  <div class="row"><button class="btn" id="bkOut">Copiar copia de seguridad</button><button class="btn" id="bkIn">Restaurar copia</button></div>
  <p><small>Datos de pistas, normativa y puntos: © colaboradores de OpenStreetMap (ODbL). Pueden estar incompletos o desactualizados.</small></p>`; }
async function swStatus(){ const e=document.getElementById('swSt'); if(!e) return; let ok=false; try { ok=!!(await navigator.serviceWorker?.getRegistration())?.active; } catch {}
  e.innerHTML = ok ? '<span class="st ok">Modo sin conexión activo</span> La app abre aunque no tengas cobertura.' : '<span class="st soon">Modo sin conexión no activo</span> <small>Abre la app instalada desde la pantalla de inicio con conexión una vez para activarlo.</small>'; }
const ap=document.querySelector('.pane[data-p=ajustes]');
ap.addEventListener('click', async e=>{ const t=e.target.closest('button'); if (!t) return; const st=S.settings;
  if (t.parentElement.id==='sLegal'){ st.legal=t.dataset.v; save(); renderAjustes(); updChips(); refreshActive(); }
  if (t.parentElement.id==='sMax'){ st.maxLv=+t.dataset.v; save(); renderAjustes(); refreshActive(); }
  if (t.id==='oGo') downloadTiles(); if (t.id==='oStop') dlStop=true;
  if (t.id==='oClear'){ try { await caches.delete('r4x4-tiles'); } catch {} S.offlineTiles=0; save(); renderAjustes(); toast('Mapas borrados'); }
  if (t.id==='bkOut') copyText('R4X4BK:'+btoa(unescape(encodeURIComponent(JSON.stringify({...S, routes:S.routes.map(r=>({...r}))})))));
  if (t.id==='bkIn'){ const x=await modal('<h3>Restaurar copia</h3><p><small>Sustituye todo lo guardado en este dispositivo.</small></p><textarea id="bk"></textarea>', [['Cancelar',null],['Restaurar',1,'pri']]);
    if (x) try { S=JSON.parse(decodeURIComponent(escape(atob(x.f.bk.trim().replace(/^R4X4BK:/,''))))); save(); location.reload(); } catch { toast('La copia no es válida'); } } });
ap.addEventListener('change', e=>{ const t=e.target, st=S.settings;
  if (t.id==='sTracks'){ st.preferTracks=t.checked; save(); refreshActive(); }
  if (t.dataset.poi){ st.poi[t.dataset.poi]=t.checked?1:0; save(); drawPois(); } });

/* ---------- Capas ---------- */
$('#fabLayers').onclick=async()=>{ const x=await modal(`<h3>Mapa de fondo</h3><div class="layers">${Object.entries(BASES).map(([k,b])=>`<label><input type="radio" name="bl" id="bl_${k}" ${S.settings.base===k?'checked':''}>${esc(b.n)}</label>`).join('')}</div>
  <h3>Mostrar</h3><div class="layers"><label><input type="checkbox" id="lyNet" ${map.hasLayer(netLayer)?'checked':''}>Pistas cargadas por dificultad</label><label><input type="checkbox" id="lyArea" ${map.hasLayer(areaLayer)?'checked':''}>Espacios protegidos</label><label><input type="checkbox" id="lyPoi" ${map.hasLayer(poiLayer)?'checked':''}>Puntos de interés</label></div>`, [['Cerrar',1,'pri']]);
  if (!x) return; for (const k in BASES) if (x.f['bl_'+k]) setBase(k);
  [[netLayer,'lyNet'],[areaLayer,'lyArea'],[poiLayer,'lyPoi'],[fordLayer,'lyNet']].forEach(([l,id])=>{ if (x.f[id]) l.addTo(map); else map.removeLayer(l); }); };
$('#fabLoad').onclick=loadZone;

/* ---------- Pestañas y hoja ---------- */
const renders={rutas:renderRutas, vehiculo:renderVeh, avisos:renderAvisos, grupo:renderGrupo, ajustes:renderAjustes};
function setSheet(s){ const sh=$('#sheet'); sh.classList.remove('closed','tall'); if (s) sh.classList.add(s); document.body.classList.toggle('sheet', s!=='closed'); setTimeout(()=>map.invalidateSize(), 300); }
function openTab(t){ document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on', b.dataset.t===t));
  if (t==='mapa'){ setSheet('closed'); return; }
  document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on', p.dataset.p===t)); renders[t](); setSheet(''); $('#panes').scrollTop=0; }
$('#tabs').onclick=e=>{ const b=e.target.closest('button'); if (b) openTab(b.dataset.t); };
$('#grip').onclick=()=>$('#sheet').classList.toggle('tall');
$('#pvClose').onclick=()=>{ $('#preview').hidden=true; try { sessionStorage.setItem('pvClosed','1'); } catch {} };
$('#pvDemo').onclick=loadDemo;
function updChips(){ $('#legalChip').textContent = S.settings.legal==='evitar'?'Evitar prohibidos':'Avisar prohibidos'; $('#legalChip').className='chip'+(S.settings.legal==='evitar'?'':' warn');
  $('#netChip').textContent = navigator.onLine?'En línea':'Sin conexión'; $('#netChip').classList.toggle('off', !navigator.onLine); }
addEventListener('online', updChips); addEventListener('offline', updChips); updChips();

/* ---------- Arranque ---------- */
drawMates(); drawPois();
if (S.active){ const r=activeRoute(); if (r) drawRoute(r); }
restoreZones();
if ('serviceWorker' in navigator && location.protocol==='https:'){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
setTimeout(()=>{ if (tilesOk===0 && tilesErr===0 && window.self!==window.top) { isPreview=true; if (!sessionStorageGet('pvClosed')) $('#preview').hidden=false; } }, 6000);
}
