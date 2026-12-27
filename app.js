/* Rutas 4x4 — app principal */
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LV = [
  {n:'Verde', d:'Fácil', c:'#2f9e44', kmh:25},
  {n:'Naranja', d:'Intermedia', c:'#f08c00', kmh:15},
  {n:'Rojo', d:'Difícil', c:'#e03131', kmh:8},
  {n:'Negro', d:'Muy difícil', c:'#111111', kmh:4}];
const UNK = '#868e96', BAN = '#9c36b5', DUD = '#f2c200', ASPH = '#5c7cfa';
const today = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fmtKm = m => m >= 10000 ? (m/1000).toFixed(0)+' km' : (m/1000).toFixed(1)+' km';
const fmtH = h => { const m = Math.round(h*60); return m < 60 ? m+' min' : Math.floor(m/60)+' h '+String(m%60).padStart(2,'0'); };
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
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
  settings:{headUp:true, legal:'evitar', maxLv:3, preferTracks:true, base:'topo', poi:{camping:1,libre:1,refugio:1,descanso:1,fuego:1,gaso:1,mirador:1,agua:1}, name:''},
  veh:{model:'Galloper Exceed corto 2.5 TDiC (1999)', km:'', clear:'', tyres:'', notes:'Ruedas más grandes que las de serie: +2/3 cm de altura libre.',
       maint:MAINT.map(([id,n,km,mo])=>({id,n,km,mo,lastKm:'',lastDate:''})), checks:{}, mods:[], log:[]}
});
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || DEF(); } catch { S = DEF(); }
for (const r of S.routes||[]) if (r.gp!=null){ r.geom=decPoly(r.gp); delete r.gp; }
{ const d = DEF(); S = {...d, ...S, settings:{...d.settings, ...(S.settings||{})}, veh:{...d.veh, ...(S.veh||{})}};
  for (const m of d.veh.maint) if (!S.veh.maint.find(x=>x.id===m.id)) S.veh.maint.push(m); }
// El trazado de las rutas se guarda comprimido. Devuelve false si el móvil no deja guardar (memoria llena).
let saveWarned=false;
const packS = () => JSON.stringify({...S, routes:S.routes.map(({geom, ...r})=>({...r, gp:encPoly(geom||[])}))});
const saveNow = () => { clearTimeout(saveT); saveT=null;
  try { localStorage.setItem(KEY, packS()); saveWarned=false; return true; }
  catch { if (!saveWarned){ saveWarned=true; toast('No queda memoria para guardar los cambios. Haz una copia en Ajustes y borra rutas antiguas.', 8000, true); } return false; } };
let saveT=null; const save = () => { clearTimeout(saveT); saveT=setTimeout(saveNow, 400); };
addEventListener('pagehide', saveNow); document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='hidden') saveNow(); });

/* ---------- UI helpers ---------- */
let toastT;
function toast(msg, ms=3200, force){ if (typeof draft!=='undefined' && draft && !force) return; const t=$('#toast'); t.textContent=msg; t.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>t.hidden=true, ms); }
// Las ventanas hacen cola: una nueva nunca sustituye a la que está abierta (por ejemplo, la de guardar la salida)
let modalQ=Promise.resolve();
function modal(html, btns){ const r=modalQ.then(()=>showModal(html, btns)); modalQ=r.catch(()=>{}); return r; }
function showModal(html, btns){ return new Promise(res=>{ $('#mBody').innerHTML=html; const b=$('#mBtns'); b.innerHTML='';
  btns.forEach(([label,val,cls])=>{ const x=document.createElement('button'); x.className='btn '+(cls||''); x.textContent=label;
    x.onclick=()=>{ const out={}; $('#mBody').querySelectorAll('[id]').forEach(e=>{ if('value' in e) out[e.id]=e.type==='checkbox'?e.checked:e.value; });
      $('#modal').hidden=true; setTimeout(updApply,1500); res(val===null?null:{v:val, f:out}); }; b.appendChild(x); });
  $('#modal').hidden=false; setTimeout(()=>$('#mBody').querySelector('input,textarea,select')?.focus(),50); }); }
async function copyText(t){ try { await navigator.clipboard.writeText(t); toast('Copiado al portapapeles'); }
  catch { await modal(`<h3>Copia este texto</h3><textarea id="cp" readonly style="min-height:160px">${esc(t)}</textarea>`, [['Cerrar',null]]); } }
async function shareFile(name, text, mime){
  const blob = new Blob([text], {type:mime});
  try { const f = new File([blob], name, {type:mime});
    if (navigator.canShare && navigator.canShare({files:[f]})) { await navigator.share({files:[f], title:name}); return; } } catch (e) { if (e?.name==='AbortError') return; }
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
const NET = {barriers:new Map(), ways:new Map(), nodes:new Map(), adj:new Map(), grid:new Map(), sgrid:new Map(), fordNodes:new Set(), fords:[], pois:[], areas:[]};
const CELL = 0.002;
const ck = (la, lo) => Math.floor(la/CELL)+','+Math.floor(lo/CELL);

/* Valor de acceso que se aplica a un coche: manda la etiqueta más concreta. «unknown» no dice nada, así que se ignora.
   Con varios valores («agricultural;forestry») vale el más permisivo. */
const ACC_KEYS=['motorcar','motor_vehicle','vehicle','access'];
const ACC_OK=['yes','permissive','designated','public'], ACC_NO=['no','private','military','residents','emergency','psv','bus'];
const ACC_WHY={no:'Prohibido a vehículos de motor', private:'Camino privado', military:'Zona militar', residents:'Solo residentes', emergency:'Solo emergencias', psv:'Solo transporte público', bus:'Solo transporte público',
  forestry:'Solo uso forestal', agricultural:'Solo uso agrícola', permit:'Necesita autorización', destination:'Solo acceso a destino', delivery:'Solo reparto', customers:'Solo clientes', discouraged:'Desaconsejado'};
function accessOf(t){ for (const k of ACC_KEYS){ const vs=String(t[k]||'').toLowerCase().split(/[;,]/).map(x=>x.trim()).filter(x=>x && x!=='unknown'); if (!vs.length) continue;
    const s = vs.some(v=>ACC_OK.includes(v)) ? 'ok' : vs.every(v=>ACC_NO.includes(v)) ? 'no' : 'restr';
    return {k, vs, s}; }
  return null; }
function legalOf(t){
  const a=accessOf(t); let s=a?a.s:'ok', why='';
  if (a && s!=='ok') why=[...new Set(a.vs.map(v=>ACC_WHY[v]||'Acceso con condiciones («'+v+'»)'))].join(' o ');
  const cond = t['motorcar:conditional'] || t['motor_vehicle:conditional'] || t['vehicle:conditional'] || t['access:conditional'];
  if (cond) { if (s==='ok') s='restr'; why = (why?why+'. ':'')+'Restricción por temporada u horario: '+cond; }
  return {s, why, tag: a ? a.k+'='+a.vs.join(';') : ''};
}
/* Normativa por comunidad (revisada dic. 2026).
   d = regla por defecto para pistas sin señal en el mapa. Nunca pasa de 'restr' (amarillo, «a revisar»):
   una regla general no prueba que una pista concreta esté cerrada. v:1 = contrastada con el texto oficial.
   okW = ancho (m) a partir del cual la regla general no se aplica. note = aviso que no cambia el color. */
const CCAA={
 'ES-AN':{n:'Andalucía', v:1, d:'restr', law:'Decreto 208/1997, Reglamento Forestal de Andalucía', why:'Solo si la pista está en un monte público y no está habilitada para vehículos: mira la señal', note:[601,1015,'Época de peligro de incendios (1 de junio a 15 de octubre): prohibido salir de los caminos y pueden cerrarse pistas concretas (Decreto 247/2001, art. 11.2)']},
 'ES-AR':{n:'Aragón', d:'ok', law:'Decreto Legislativo 1/2017, Ley de Montes de Aragón', why:'Se puede circular por las pistas abiertas al tráfico general; las demás necesitan autorización'},
 'ES-AS':{n:'Asturias', d:'restr', law:'Normativa forestal del Principado', why:'Muchas pistas forestales están cerradas salvo autorización: mira la señal'},
 'ES-IB':{n:'Illes Balears', d:'restr', law:'Normativa forestal de las Illes Balears', why:'Muchas pistas de terreno forestal necesitan autorización: mira la señal'},
 'ES-CN':{n:'Canarias', d:'restr', law:'Normativa de espacios naturales de Canarias', why:'Muchas pistas en espacios protegidos necesitan autorización'},
 'ES-CB':{n:'Cantabria', d:'restr', law:'Ley 4/2006 de Conservación de la Naturaleza y normativa de montes', why:'Muchas pistas forestales están cerradas y otras necesitan permiso previo'},
 'ES-CM':{n:'Castilla-La Mancha', v:1, d:'restr', okW:2, law:'Ley 3/2008 de Montes y Decreto 63/2006', why:'Solo restringidas las pistas forestales fuera de la red pública de caminos; los caminos rurales de más de 2 m están permitidos'},
 'ES-CL':{n:'Castilla y León', d:'ok', law:'Ley 3/2009 de Montes de Castilla y León', why:'Se puede circular por pistas salvo que haya señal de prohibición'},
 'ES-CT':{n:'Cataluña', v:1, d:'ok', minW:4, law:'Ley 9/1995 de acceso motorizado al medio natural', why:'Abiertas las pistas asfaltadas o de 4 m o más; las más estrechas solo si están señalizadas como abiertas', group:'En zonas de especial protección, máximo 4 vehículos juntos; fuera de ellas, máximo 15 (art. 16)'},
 'ES-VC':{n:'Comunitat Valenciana', d:'ok', law:'Decreto 91/2023, Reglamento de la Ley Forestal', why:'Se puede circular por pistas abiertas al tráfico general salvo señal'},
 'ES-EX':{n:'Extremadura', d:'restr', law:'Ley 12/2001 de Caminos Públicos', why:'Los caminos públicos sí; las pistas forestales o privadas dependen del titular y la señal'},
 'ES-GA':{n:'Galicia', d:'restr', law:'Ley 7/2012 de Montes de Galicia, art. 98', why:'Las pistas forestales no públicas son solo para servidumbres, gestión y vigilancia'},
 'ES-MD':{n:'Comunidad de Madrid', v:1, d:'restr', law:'Decreto 110/1988', why:'Prohibido solo en los montes a cargo de la Comunidad de Madrid salvo autorización: mira la señal'},
 'ES-MC':{n:'Región de Murcia', d:'restr', law:'Normativa forestal de Murcia', why:'Solo por pistas abiertas o autorizadas: mira la señal'},
 'ES-NC':{n:'Navarra', d:'ok', minW:2, law:'Ley Foral 13/1990 y Orden Foral 222/2016', why:'Permitido salvo prohibición expresa; limitado en pistas de menos de 2 m y con riesgo de incendio extremo'},
 'ES-RI':{n:'La Rioja', d:'ok', minW:2, law:'Decreto 29/1994', why:'Permitido salvo pistas restringidas; limitado en sendas de 2 m o menos'},
 'ES-PV':{n:'País Vasco', d:'restr', law:'Normas forales de montes de Álava, Bizkaia y Gipuzkoa', why:'Muchas pistas solo están abiertas con autorización: mira la señal'},
 'PT':{n:'Portugal', d:'ok', law:'Decreto-Lei 82/2021', why:'Caminos rurales abiertos salvo señal; prohibido en playas, dunas, acantilados y reservas integrales', fireR:[701,930,'En el periodo crítico de incendios (normalmente del 1 de julio al 30 de septiembre), con riesgo muy elevado o máximo, se prohíbe circular por caminos forestales']}};
const BARR_NO=['chain','bollard','block','jersey_barrier','log','kissing_gate','cycle_barrier'], BARR_R=['gate','lift_gate','swing_gate'];
const RANK={ok:0, restr:1, no:2}; const NODEUSE=new Map();
/* Morado ('no') solo con prueba concreta: señal en OSM, barrera en el propio camino, cortafuegos señalado, parque nacional o vía pecuaria del mapa oficial.
   Amarillo ('restr') = a revisar: reglas generales, nombres, cancelas. Las notas informan sin cambiar el color. */
function legalFull(w){ const t=w.t, c=w.c0, hw=t.highway; const base=legalOf(t); const reasons=[], notes=[]; let s='ok';
  const add=(lv,why,src,gen)=>{ reasons.push({lv,why,src,gen:!!gen}); if (RANK[lv]>RANK[s]) s=lv; };
  const acc = accessOf(t), explicit = !!acc, yes = acc?.s==='ok';
  if (base.s!=='ok' || base.why) add(base.s, base.why, 'Señalizado en OpenStreetMap ('+base.tag+')');
  for (let i=0;i<w.n.length;i++){ const id=w.n[i], b=NET.barriers.get(id); if (!b) continue; const bt=b.t.barrier; const ba=accessOf(b.t)?.s;
    if (ba==='ok') continue;
    const junction = (i===0 || i===w.n.length-1) && (NODEUSE.get(id)||0) > 1;
    if (BARR_NO.includes(bt) || ba==='no') { if (junction) add('restr', 'Barrera ('+bt+') en el cruce donde empieza o acaba: puede cerrar otro camino', 'Barrera en un cruce'); else { add('no', 'Barrera que impide el paso ('+bt+')', 'Barrera en el camino'); break; } }
    else if (BARR_R.includes(bt)) add('restr', 'Cancela o barrera: puede estar cerrada', 'Barrera en el camino'); }
  const unpaved = !c.asph;
  if (unpaved && w.vp){ const v=w.vp, nm=vpName(v), all=v.share>=.6, law=vpLaw(w.reg);
    const inv='Mapa oficial de vías pecuarias'+(v.e>=2?', '+VPE[v.e].toLowerCase():', sin clasificar')+' · '+law;
    if (all && v.e>=2 && v.t!==4 && !yes) add('no', 'Va por la vía pecuaria «'+nm+'»: coches y motos solo con autorización', inv);
    else add('restr', (all?'Va':'Un tramo de unos '+Math.round(v.m/10)*10+' m va')+' por la vía pecuaria «'+nm+'»: ahí, coches y motos solo con autorización'+(yes?'. En OpenStreetMap consta como abierta: mira la señal':''), inv); }
  else if (unpaved && /\b(ca[ñn]ada|cordel|vereda|colada|v[ií]a pecuaria|descansadero|abrevadero|realenga|azagador|cabañera|camí ramader|carrerada)\b/i.test((t.name||'')+' '+(t.official_name||'')))
    add('restr', 'El nombre indica que puede ser vía pecuaria: si lo es, solo vehículos agrícolas o con autorización. '+(w.vp===0?'No coincide con ninguna del mapa oficial, que puede estar incompleto':'Muchas pistas conservan el nombre sin serlo'), 'Ley 3/1995 de Vías Pecuarias, art. 16');
  if (unpaved && w.reg!=='PT'){ const p=w.g[0];
    if (w.vp===undefined) notes.push('Vías pecuarias sin comprobar todavía en esta pista: falta descargar los datos oficiales');
    else if (!w.vp && VPNO[w.reg]) notes.push('El mapa oficial no trae vías pecuarias de '+VPNO[w.reg]+': que no salga ninguna no demuestra que no la haya');
    else if (!w.vp && w.reg==='ES-CL' && p[0]>41.1 && p[0]<42.25 && p[1]<-5.25) notes.push('El mapa oficial casi no trae vías pecuarias de Zamora: que no salga ninguna no demuestra que no la haya'); }
  if (t.man_made==='firebreak') add('no','Cortafuegos: prohibido circular','Ley 43/2003 de Montes, art. 54 bis');
  else if (/cortafuegos|tallafocs|firebreak/i.test(t.name||'')) add('restr','El nombre indica que puede ser un cortafuegos, donde no se puede circular','Ley 43/2003 de Montes, art. 54 bis');
  if (unpaved && (hw==='track' || hw==='path' || hw==='bridleway')){
    if (w.paN!==NET.areas.length){ w.pa=inAreas(w.g[w.g.length>>1]); w.paN=NET.areas.length; }
    for (const a of w.pa){ if (a.nat){ if (!yes) add('no', 'Dentro del '+a.kind+' '+a.name+': solo pistas autorizadas', 'Ley 30/2014 de Parques Nacionales y su plan de uso'); }
      else notes.push('Dentro de '+a.kind+' '+a.name+': algunos espacios regulan el paso en su plan de gestión. Mira la señal'); }
    const R=CCAA[w.reg];
    if (!R) notes.push(w.reg===undefined||w.reg===''?'Vuelve a cargar esta zona para aplicar la normativa de su comunidad':'');
    else {
      const wd=parseFloat(t.width||t.est_width);
      if (!yes && !explicit && R.d!=='ok' && !(R.okW && wd>=R.okW)) add('restr', R.why, R.law+' ('+R.n+')'+(R.v?'':' · regla sin contrastar con el boletín oficial'), true);
      if (R.minW && !yes){ if (wd && wd<R.minW) add('restr', 'Pista de '+wd+' m: en '+R.n+' las de menos de '+R.minW+' m solo si están señalizadas como abiertas', R.law);
        else if (!wd && R.minW>=4) add('restr', 'En '+R.n+' las pistas de menos de 4 m solo están abiertas si lo señalizan; esta no tiene el ancho en el mapa', R.law, true); }
      if (R.group) notes.push(R.group);
      const md=(new Date().getMonth()+1)*100+new Date().getDate();
      if (R.note && md>=R.note[0] && md<=R.note[1]) notes.push(R.note[2]);
      if (R.fireR && md>=R.fireR[0] && md<=R.fireR[1]) add('restr', R.fireR[2], R.law, true);
    }
    if (w.regB) notes.push('Cerca del límite con '+w.regB+': la comunidad puede ser otra');
  }
  const top = reasons.filter(r=>r.lv===s), main = top.find(r=>!r.gen) || top[0];  // manda el indicio concreto sobre la regla general
  return {s, gen: s==='restr' && top.every(r=>r.gen), why: main ? main.why : '', tag: base.tag, reasons, notes:notes.filter(Boolean), reg:w.reg||''};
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
  const wd = parseFloat(t.width || t.est_width);
  if (!asph && wd && wd < 2.6) { feat.push('Estrecha ('+wd+' m)'); if (lv>=0 && wd<2.2) lv = Math.max(lv,1); }
  return {lv, asph, feat, legal:legalOf(t), surf, fordTag:t.ford==='yes'||t.ford==='stepping_stones', tt:t.tracktype||'', sm:t.smoothness||'', name:t.name||t.ref||''};
}
/* Comunidad de cada pista: la consulta pregunta en el centro y cerca de las cuatro esquinas de la zona.
   Si no coinciden, cada pista toma la del punto más cercano y se avisa de que está cerca del límite. */
function regionsOf(data){ const pts=[]; let cur={p:null, reg:'', es:'', pt:false};
  for (const el of data.elements || []){
    if (el.type==='rp'){ cur={p:[+el.tags.lat, +el.tags.lon], reg:'', es:'', pt:false}; pts.push(cur); continue; }
    if (el.type==='area' && el.tags){ const t=el.tags;
      if (!pts.length){ pts.push(cur); }
      if (t.admin_level==='4' && /^ES-/.test(t['ISO3166-2']||'')) cur.es=t['ISO3166-2'].replace(/^ES-(..).*/,'ES-$1');
      if (t.admin_level==='2' && t['ISO3166-1']==='PT') cur.pt=true;
      cur.reg = cur.es || (cur.pt?'PT':''); } }
  return pts.filter(x=>x.reg); }
function ingest(data){
  const rps=regionsOf(data); const regs=[...new Set(rps.map(x=>x.reg))];
  const regFor = g => { if (regs.length<2) return [regs[0]||'', '']; const m=g[g.length>>1]; let best=null, bd=Infinity;
    for (const x of rps) if (x.p){ const d=dist(m,x.p); if (d<bd){ bd=d; best=x; } }
    const r = best ? best.reg : rps[0].reg; let d2=Infinity, other='';
    for (const x of rps) if (x.p && x.reg!==r){ const d=dist(m,x.p); if (d<d2){ d2=d; other=x.reg; } }
    return [r, d2 < bd*1.6 ? (CCAA[other]?.n||other) : '']; };
  for (const el of data.elements || []) {
    if (el.type==='node' && el.tags && el.tags.barrier) NET.barriers.set(el.id, {p:[el.lat,el.lon], t:el.tags});
    if (el.type === 'way' && el.geometry && el.tags && el.tags.highway) {
      const g = el.geometry.map(p => [p.lat, p.lon]);
      const [reg, regB] = regFor(g);
      NET.ways.set(el.id, {id:el.id, t:el.tags, g, n:el.nodes, reg, regB, c:classify(el.tags)});
    } else if (el.type === 'node' && el.tags && el.tags.ford && !el.tags.tourism && !el.tags.amenity) {
      NET.fordNodes.add(el.id); if (!NET.fords.find(f=>f.id===el.id)) NET.fords.push({id:el.id, p:[el.lat, el.lon]});
    } else if (el.type === 'relation' && el.members) {
      if (NET.areas.find(a=>a.id===el.id)) continue;
      const segs = [];
      for (const m of el.members) if (m.type==='way' && m.geometry && (m.role==='outer'||m.role==='inner'||m.role==='')) segs.push(m.geometry.filter(Boolean).map(p=>[p.lat,p.lon]));
      if (!segs.length) continue;
      let bb=[90,180,-90,-180]; for (const s of segs) for (const p of s){ bb[0]=Math.min(bb[0],p[0]); bb[1]=Math.min(bb[1],p[1]); bb[2]=Math.max(bb[2],p[0]); bb[3]=Math.max(bb[3],p[1]); }
      const t = el.tags||{};
      NET.areas.push({id:el.id, nat:t.boundary==='national_park'||t.protect_class==='2', name:t.name||'Espacio protegido', kind:t.protection_title||t.designation||(t.boundary==='national_park'?'Parque nacional':'Espacio protegido'), segs, bb});
    }
    const pt = el.tags && poiType(el.tags);
    if (pt) { const la = el.lat ?? el.center?.lat, lo = el.lon ?? el.center?.lon;
      if (la != null && !NET.pois.find(p=>p.id===el.type+el.id)) NET.pois.push({id:el.type+el.id, k:pt, p:[la,lo], t:el.tags}); }
  }
  rebuild();
}
function rebuild(){
  NET.ver=(NET.ver||0)+1;
  NET.nodes.clear(); NET.adj.clear(); NET.grid.clear(); NET.sgrid.clear(); NODEUSE.clear();
  for (const w of NET.ways.values()) for (const id of w.n) NODEUSE.set(id, (NODEUSE.get(id)||0)+1);
  for (const w of NET.ways.values()) {
    if (!w.c0) w.c0 = w.c;
    if (w.n.some(id=>NET.fordNodes.has(id)) && !w.c0.feat.includes('Vadeo')) w.c0.feat.unshift('Vadeo');
    w.c0.legal = legalFull(w);
    w.c = withOvr(w);
    const oneway = w.t.oneway === 'yes';
    for (let i=0;i<w.g.length;i++){
      const id = w.n[i], p = w.g[i]; NET.nodes.set(id, p);
      const key = ck(p[0],p[1]); if (!NET.grid.has(key)) NET.grid.set(key, []); NET.grid.get(key).push([w.id, i]);
      if (i) { const a=w.n[i-1], d=dist(w.g[i-1], p);
        // cada segmento se apunta en todas las celdas que cruza: así se reconocen también las rectas largas con pocos nodos
        const q=w.g[i-1], k=Math.max(1,Math.ceil(d/100)); let lk='';
        for (let j=0;j<=k;j++){ const c=ck(q[0]+(p[0]-q[0])*j/k, q[1]+(p[1]-q[1])*j/k); if (c===lk) continue; lk=c; if (!NET.sgrid.has(c)) NET.sgrid.set(c, []); NET.sgrid.get(c).push([w.id, i]); }
        if (!NET.adj.has(a)) NET.adj.set(a, []); if (!NET.adj.has(id)) NET.adj.set(id, []);
        NET.adj.get(a).push({to:id, w:w.id, d}); if (!oneway) NET.adj.get(id).push({to:a, w:w.id, d}); }
    }
  }
}
function nearby(p, ring=1, grid=NET.grid){ const la=Math.floor(p[0]/CELL), lo=Math.floor(p[1]/CELL), out=[];
  for (let i=-ring;i<=ring;i++) for (let j=-ring;j<=ring;j++){ const c=grid.get((la+i)+','+(lo+j)); if (c) out.push(...c); } return out; }
function snap(p){ for (const ring of [1,3,6]) { let best=null, bd=Infinity;
    for (const [wid,i] of nearby(p, ring)) { const w=NET.ways.get(wid); const d=dist(p, w.g[i]); if (d<bd && wFactor(w)<Infinity){ bd=d; best=w.n[i]; } }
    if (best!=null) return {id:best, d:bd}; } return null; }
function matchWay(p, maxD=30){ let best=null, bd=maxD;
  for (const [wid,i] of nearby(p,1,NET.sgrid)) { const w=NET.ways.get(wid); const d=segDist(p,w.g[i-1],w.g[i]); if (d<bd){bd=d;best=w;} }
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
  if (c.legal.s==='restr') f *= st.legal==='evitar' && !c.legal.gen ? 1.3 : 1.1;
  if (c.legal.s==='no') f *= 1.5;
  return f; }
// Con isGoal busca el destino más cercano que cumpla la condición (por ejemplo, cualquier carretera)
function astar(s, t, isGoal){
  const goal = NET.nodes.get(t), est = isGoal ? ()=>0 : id=>dist(NET.nodes.get(id), goal); const g=new Map([[s,0]]), prev=new Map(); const open=[[est(s), s]];
  const push = x => { open.push(x); let i=open.length-1; while(i){ const p=(i-1)>>1; if(open[p][0]<=open[i][0]) break; [open[p],open[i]]=[open[i],open[p]]; i=p; } };
  const pop = () => { const top=open[0], last=open.pop(); if(open.length){ open[0]=last; let i=0; for(;;){ const l=2*i+1, r=l+1; let m=i;
        if(l<open.length&&open[l][0]<open[m][0])m=l; if(r<open.length&&open[r][0]<open[m][0])m=r; if(m===i)break; [open[m],open[i]]=[open[i],open[m]]; i=m; } } return top; };
  let n=0;
  while (open.length && n++ < 400000) {
    const [, u] = pop(); if (isGoal ? isGoal(u) : u===t){ t=u; break; } const gu=g.get(u);
    for (const e of NET.adj.get(u)||[]) { const f=wFactor(NET.ways.get(e.w)); if (f===Infinity) continue;
      const ng = gu + e.d*f; if (ng < (g.get(e.to) ?? Infinity)) { g.set(e.to, ng); prev.set(e.to, [u, e.w]); push([ng + est(e.to), e.to]); } }
  }
  if (t==null || (!prev.has(t) && s!==t)) return null;
  const path=[]; let cur=t; while (cur!==s){ const [p,w]=prev.get(cur); path.push([cur,w]); cur=p; } path.reverse();
  return path; }

const legally = fn => { const k=S.settings.legal; S.settings.legal='evitar'; try { return fn(); } finally { S.settings.legal=k; } };
const pathLen = g => { let m=0; for (let i=1;i<g.length;i++) m+=dist(g[i-1],g[i]); return m; };
// Desde dónde empezar a buscar: los dos extremos del tramo de pista en el que estás (así no te hace retroceder), o el nodo más cercano
function startNodes(p, max){ let b=null, bd=40; for (const [wid,i] of nearby(p,1,NET.sgrid)){ const w=NET.ways.get(wid); if (wFactor(w)===Infinity) continue; const d=segDist(p,w.g[i-1],w.g[i]); if (d<bd){ bd=d; b={w,i}; } }
  if (b) return [b.w.n[b.i-1], b.w.n[b.i]].filter(id=>NET.nodes.has(id)); const s=snap(p); return s && s.d<=max ? [s.id] : []; }
// Camino permitido entre dos puntos por las pistas cargadas (coordenadas), o null
function legalPath(a, b, maxSnap=80){ return legally(()=>{ const sa=snap(a), sb=snap(b); if (!sa || !sb || sa.d>maxSnap || sb.d>maxSnap) return null; if (sa.id===sb.id) return [NET.nodes.get(sa.id)];
  const q=astar(sa.id, sb.id); return q && [NET.nodes.get(sa.id), ...q.map(([n])=>NET.nodes.get(n))]; }); }
const LEGS=new Map();
function buildRoute(r){
  const g=[], ew=[]; r.wpIdx=[];
  const add=(p,w)=>{ if (g.length && dist(g[g.length-1],p)<0.5) return; g.push(p); ew.push(w); };
  const st=S.settings, sk=[NET.ver, st.legal, st.maxLv, st.preferTracks, Object.keys(S.ovr||{}).length].join(',');
  for (let k=0;k<r.wps.length;k++){
    const wp=[r.wps[k].lat, r.wps[k].lng];
    if (k===0){ add(wp,null); r.wpIdx.push(0); continue; }
    const a=[r.wps[k-1].lat, r.wps[k-1].lng]; const key=a.join()+'|'+wp.join()+'|'+sk;
    let leg=LEGS.get(key);
    if (!leg){ const sa=snap(a), sb=snap(wp); let path=null;
      if (sa && sb && sa.d<1500 && sb.d<1500) path = sa.id===sb.id ? [] : astar(sa.id, sb.id);
      leg={sa, path}; if (LEGS.size>400) LEGS.clear(); LEGS.set(key, leg); }
    const {sa, path}=leg;
    if (path) { add(NET.nodes.get(sa.id), 'x'); for (const [nid,w] of path) add(NET.nodes.get(nid), w); add(wp,'x'); }
    else add(wp, null);
    r.wpIdx.push(g.length-1);
  }
  r.geom = g; r.edgeW = ew; analyze(r, false);
}
function analyze(r, matchAll){
  const g=r.geom, segs=[], brk=new Set(r.brk||[]); r.areas=[]; r.fordPts=[];
  const keyOf = c => c ? [c.lv, c.asph, c.legal.s, c.feat.join('|'), c.name].join('§') : 'none';
  let cur=null;
  for (let i=1;i<g.length;i++){
    if (brk.has(i)){ cur={k:'gap', i0:i-1, i1:i, m:0, gap:true, lv:-2, asph:false, legal:{s:'?',why:'',tag:''}, feat:[], name:'', surf:'', tt:'', sm:'', wid:null}; segs.push(cur); continue; } // hueco de grabación: no cuenta km
    let w = null;
    if (!matchAll && r.edgeW && r.edgeW[i] && r.edgeW[i]!=='x') w = NET.ways.get(r.edgeW[i]) || matchWay([(g[i-1][0]+g[i][0])/2,(g[i-1][1]+g[i][1])/2]);
    else if (matchAll || (r.edgeW && r.edgeW[i]==='x')) w = matchWay([(g[i-1][0]+g[i][0])/2,(g[i-1][1]+g[i][1])/2]);
    const c = w ? w.c : null, k = keyOf(c), d = dist(g[i-1], g[i]);
    if (r.edgeW && r.edgeW[i]==='x' && !w && cur) { cur.i1=i; cur.m+=d; continue; }
    if (cur && cur.k===k){ cur.i1=i; cur.m+=d; }
    else { cur={k, i0:i-1, i1:i, m:d, lv:c?c.lv:-2, asph:c?c.asph:false, legal:c?c.legal:{s:'?',why:'',tag:''}, feat:c?c.feat:[], fordTag:!!c?.fordTag, name:c?c.name:'', surf:c?c.surf:'', tt:c?c.tt:'', sm:c?c.sm:'', wid:w?w.id:null}; segs.push(cur); }
  }
  r.segs = segs.map(({k,...s})=>s);
  const seen=new Set();
  for (let i=0;i<g.length;i+=Math.max(1,Math.floor(g.length/250))) for (const a of inAreas(g[i])) if(!seen.has(a.id)){ seen.add(a.id); r.areas.push({name:a.name, kind:a.kind}); }
  if (g.length>1 && NET.fords.length){ let bb=[90,180,-90,-180]; for (const p of g){ if(p[0]<bb[0])bb[0]=p[0]; if(p[1]<bb[1])bb[1]=p[1]; if(p[0]>bb[2])bb[2]=p[0]; if(p[1]>bb[3])bb[3]=p[1]; }
    const m=0.0005; for (const f of NET.fords){ if (f.p[0]<bb[0]-m||f.p[0]>bb[2]+m||f.p[1]<bb[1]-m||f.p[1]>bb[3]+m) continue;
      for (let i=1;i<g.length;i++) if (segDist(f.p,g[i-1],g[i])<20){ r.fordPts.push(f.p); break; } } }
  applySlope(r);
  r.stats = stats(r);
}
function stats(r){ const s={total:0, lv:[0,0,0,0], asph:0, unk:0, none:0, ban:0, restr:0, gen:0, fords:0, mud:0, h:0};
  for (const x of r.segs){ s.total+=x.m;
    if (x.lv===-2) { s.none+=x.m; s.h+=x.m/1000/15; }
    else if (x.asph) { s.asph+=x.m; s.h+=x.m/1000/50; }
    else if (x.lv<0) { s.unk+=x.m; s.h+=x.m/1000/15; }
    else { s.lv[x.lv]+=x.m; s.h+=x.m/1000/LV[x.lv].kmh; }
    if (x.legal.s==='no') s.ban+=x.m; if (x.legal.s==='restr'){ s.restr+=x.m; if (x.legal.gen) s.gen+=x.m; }
    if (x.fordTag) s.fords++; if (x.feat.some(f=>f.startsWith('Barro'))) s.mud+=x.m; }
  s.fords = Math.max(s.fords, (r.fordPts||[]).length);
  return s; }
const segColor = x => x.lv===-2 ? UNK : x.asph ? ASPH : x.lv<0 ? UNK : LV[x.lv].c;
const segLabel = x => x.gap ? 'Hueco en la grabación' : x.lv===-2 ? 'Sin datos de la red' : x.asph ? 'Asfalto' : x.lv<0 ? 'Pista sin clasificar' : LV[x.lv].n+' · '+LV[x.lv].d;

const VERSION='20';
const VPC='#a0522d'; // vías pecuarias
/* ---------- Mapa ---------- */
const IGN = (layer, set, fmt) => `https://www.ign.es/wmts/${set}?service=WMTS&request=GetTile&version=1.0.0&layer=${layer}&style=default&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}&format=${fmt}`;
const BASES = {
  topo:{n:'Topográfico (OpenTopoMap)', u:'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', s:'abc', max:17, a:'© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)', off:false},
  mtn:{n:'Mapa IGN con pistas (España)', u:IGN('MTN','mapa-raster','image/jpeg'), max:17, a:'© Instituto Geográfico Nacional', off:true, offMax:16},
  ignbase:{n:'IGN Base (España)', u:IGN('IGNBaseTodo','ign-base','image/jpeg'), max:17, a:'© Instituto Geográfico Nacional', off:true, offMax:16},
  pnoa:{n:'Ortofoto PNOA (España)', u:IGN('OI.OrthoimageCoverage','pnoa-ma','image/jpeg'), max:19, a:'© IGN · PNOA', off:true, offMax:17},
  osm:{n:'OpenStreetMap', u:'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max:19, a:'© OpenStreetMap', off:false},
  sat:{n:'Satélite (mundial)', u:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', max:19, a:'Imágenes © Esri, Maxar, Earthstar Geographics', off:false}};
const BASEUI = [['sat','Satélite','Terreno real, en todo el mundo','#3b5323'],['pnoa','Ortofoto PNOA','Foto aérea de España, la más nítida','#4f5d2f'],['topo','Topográfico','Curvas de nivel y relieve','#c9b98f'],['mtn','Mapa IGN','Mapa oficial con pistas (España)','#e6d9b8'],['ignbase','IGN Base','Mapa sencillo y claro (España)','#efe9dc'],['osm','Callejero','OpenStreetMap','#f2efe9']];
const map = L.map('map', {zoomControl:false, preferCanvas:true, rotate:!!L.Map.prototype.setBearing, rotateControl:false, touchRotate:false, shiftKeyRotate:false}).setView(S.view?.c || [40.2, -3.7], S.view?.z || 6);
L.control.zoom({position:'bottomright'}).addTo(map);
L.control.scale({imperial:false, position:'bottomleft'}).addTo(map);
let baseLayer, tilesOk=0, tilesErr=0, isPreview=false;
function setBase(k){ if (!BASES[k]) k='topo'; if (baseLayer) map.removeLayer(baseLayer); const b=BASES[k];
  const offZ = !navigator.onLine && (S.offAreas||[]).filter(a=>a.layer===k).reduce((m,a)=>Math.max(m,a.z),0);
  baseLayer = L.tileLayer(b.u, {subdomains:b.s||'abc', maxZoom:19, maxNativeZoom:offZ?Math.min(b.max,offZ):b.max, attribution:b.a, crossOrigin:false}).addTo(map);
  baseLayer.on('tileload', ()=>tilesOk++); baseLayer.on('tileerror', ()=>{ tilesErr++; checkPreview(); });
  S.settings.base=k; save(); map.fire('basechange'); }
let tileWarned=false;
function checkPreview(){ if (window.self===window.top){ if (!tileWarned && tilesErr>=8 && tilesOk===0){ tileWarned=true; toast(navigator.onLine?'El mapa de fondo no carga: la conexión es mala. Prueba otra capa o un mapa descargado.':'Sin conexión: solo se ve el mapa que hayas descargado.', 5000); } return; }
  if (!isPreview && tilesErr>=4 && tilesOk===0){ isPreview=true; if (!sessionStorageGet('pvClosed')) $('#preview').hidden=false; } }
function sessionStorageGet(k){ try { return sessionStorage.getItem(k); } catch { return null; } }
setBase(S.settings.base);
map.on('moveend', ()=>{ S.view={c:[map.getCenter().lat,map.getCenter().lng], z:map.getZoom()}; save(); });

const rNet = L.canvas({padding:.3});
const vpLayer = L.layerGroup().addTo(map), netLayer = L.layerGroup().addTo(map), areaLayer=L.layerGroup().addTo(map), poiLayer=L.layerGroup().addTo(map), fordLayer=L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map), wpLayer=L.layerGroup().addTo(map), mateLayer=L.layerGroup().addTo(map), meLayer=L.layerGroup().addTo(map);

function wayPopup(w){ const c=w.c;
  return `<b>${esc(c.name||'Pista sin nombre')}</b><br>${c.asph?'Asfalto':c.lv<0?'Dificultad sin datos':esc(LV[c.lv].n+' · '+LV[c.lv].d)}
  ${c.tt?'<br>Tipo de pista: '+esc(c.tt):''}${c.sm?'<br>Estado del firme: '+esc(c.sm):''}${c.surf?'<br>Superficie: '+esc(c.surf):''}
  ${c.feat.length?'<br>'+c.feat.map(esc).join(' · '):''}
  ${c.legal.s!=='ok'?`<div class="warnbox${c.legal.s==='restr'?' dud':''}"><b>${c.legal.s==='no'?'Prohibido':'A revisar: comprueba la señal al llegar'}</b>${(c.legal.reasons||[{why:c.legal.why,src:c.legal.tag}]).filter(r=>r.lv!=='ok').map(r=>`<br>${esc(r.why)} <small>(${esc(r.src)})</small>`).join('')}</div>`:c.legal.checked?`<div class="okbox">${esc(c.legal.checked)}</div>`:`<div class="okbox">Sin restricciones conocidas${CCAA[w.reg]?' en '+esc(CCAA[w.reg].n):''}. Manda la señal del terreno.</div>`}
  ${(c.legal.notes||[]).length?'<div class="notebox">'+c.legal.notes.map(esc).join('<br>')+'</div>':''}
  ${c.legal.s!=='ok'&&!S.ovr[w.id]?`<button class="btn sm pri" data-open="${w.id}">La he pasado: está abierta</button> `:''}
  ${c.note?'<br><i>'+esc(c.note)+'</i>':''}<br><button class="btn sm" data-ovr="${w.id}">Corregir esta pista</button><br><small>Datos OpenStreetMap, vía ${w.id}. Las señales en el terreno mandan.</small>`; }
const netW = () => { const z=map.getZoom(); return z<11?2.5 : z<13?4 : z<15?5.5 : 7; };
map.on('zoomend', ()=>{ if (NET.ways.size && NET.wz!==netW()) drawNet(); });
function drawNet(){ drawVp();
  netLayer.clearLayers(); areaLayer.clearLayers(); fordLayer.clearLayers();
  const W = netW(); NET.wz = W;
  const quiet = NV.on ? S.settings.navNet||'fino' : '';   // al conducir, los caminos no tapan el terreno
  if (quiet==='nada') return drawPois();
  if (quiet==='fino'){ for (const w of NET.ways.values()){ if (w.c.asph && w.t.highway!=='track') continue; const c=w.c, ban=c.legal.s==='no';
      netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:ban?BAN:c.lv<0?'#fff':LV[c.lv].c, weight:ban?3:2, opacity:ban?.85:.55, dashArray:ban?'6 6':null, interactive:false})); }
    for (const f of NET.fords) fordLayer.addLayer(L.circleMarker(f.p, {renderer:rNet, radius:5, color:'#fff', weight:2, fillColor:'#1c7ed6', fillOpacity:.9, interactive:false}));
    return drawPois(); }
  const ways=[...NET.ways.values()].filter(w=>!(w.c.asph && w.t.highway!=='track'));
  // borde blanco debajo de todo: los caminos se ven igual sobre mapa, satélite u ortofoto
  for (const w of ways) netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:'#fff', weight:W+(w.c.legal.s==='ok'||w.c.legal.s==='?'?3:6), opacity:.9, interactive:false}));
  for (const w of ways){ const c=w.c; const col = c.lv<0 ? UNK : LV[c.lv].c;
    netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:col, weight:c.lv===3?W+1:W, opacity:1, dashArray:c.lv<0?(W*1.5)+' '+(W*1.5):null}).bindPopup(()=>wayPopup(w)));
    if (c.legal.s==='no') netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:BAN, weight:W+3, opacity:1, dashArray:'2 '+(W*2.2), lineCap:'round'}).bindPopup(()=>wayPopup(w)));
    else if (c.legal.gen) netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:DUD, weight:Math.max(2,W*.45), opacity:.9, dashArray:'1 '+(W*2.4), lineCap:'round', interactive:false})); // solo la regla general: puntos pequeños que dejan ver la dificultad
    else if (c.legal.s==='restr'){ netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:'#1f1a15', weight:W+4, opacity:.85, dashArray:'2 '+(W*2.4), lineCap:'round', interactive:false}));
      netLayer.addLayer(L.polyline(w.g, {renderer:rNet, color:DUD, weight:W+1, opacity:1, dashArray:'2 '+(W*2.4), lineCap:'round'}).bindPopup(()=>wayPopup(w))); }
  }
  for (const a of NET.areas) for (const s of a.segs) areaLayer.addLayer(L.polyline(s, {renderer:rNet, color:'#0b7285', weight:2.5, dashArray:'10 6', opacity:.8, interactive:true}).bindTooltip(esc(a.kind+': '+a.name), {sticky:true}));
  for (const f of NET.fords) fordLayer.addLayer(L.circleMarker(f.p, {renderer:rNet, radius:6, color:'#fff', weight:2, fillColor:'#1c7ed6', fillOpacity:1}).bindPopup('<b>Vadeo</b><br>Comprueba la profundidad a pie antes de cruzar y no pases con corriente fuerte. Tras vadeos profundos revisa el aceite de diferenciales.'));
  drawPois();
}

/* ---------- Vías pecuarias oficiales ----------
   Hojas de 1° × 1° en vp/ (MITECO 2024, Junta de Castilla y León y Castilla-La Mancha; se generan con tools/vias_pecuarias.py).
   Se guardan enteras en el móvil. Cada pista se compara con el trazado oficial: solo cuenta si va por la vía, no si la cruza. */
const VPT=[['Cañada',40],['Cordel',25],['Vereda',20],['Colada',18],['Lugar asociado',15],['Vía pecuaria',18]]; // tipo y margen (m) a cada lado del eje
const VPE=['Estado sin confirmar','Sin clasificar','Clasificada','Deslindada','Amojonada'];
const VPLAW={'ES-MD':'Ley 8/1998 de Vías Pecuarias de Madrid, arts. 36 y 43', 'ES-AN':'Decreto 155/1998, Reglamento de Vías Pecuarias de Andalucía, art. 55', 'ES-AR':'Ley 10/2005 de Vías Pecuarias de Aragón, arts. 35 y 39',
  'ES-NC':'Ley Foral 19/1997 de Vías Pecuarias de Navarra, art. 15', 'ES-VC':'Ley 3/2014 de Vías Pecuarias de la Comunitat Valenciana, arts. 30 y 35', 'ES-EX':'Decreto 65/2022 de Extremadura, arts. 19 a 23', 'ES-CM':'Ley 3/1995, art. 16, y Ley 9/2003 de Castilla-La Mancha, art. 31'};
const vpLaw = reg => VPLAW[reg] || 'Ley 3/1995 de Vías Pecuarias, art. 16';
const VPNO={'ES-GA':'Galicia','ES-AS':'Asturias','ES-CB':'Cantabria','ES-PV':'País Vasco','ES-IB':'Illes Balears','ES-CN':'Canarias'}; // sin trazados en el mapa oficial
const VP={idx:null, idxP:null, tiles:new Map(), all:0, busy:false};
const vpKey = p => Math.floor(p[0])+'_'+Math.floor(p[1]);
function vpIndex(){ if (VP.idx) return Promise.resolve(VP.idx);
  return VP.idxP ||= fetch('vp/index.json?v='+VERSION).then(r=>{ if (!r.ok) throw 0; return r.json(); }).then(j=>VP.idx=j).catch(()=>null).finally(()=>{ VP.idxP=null; }); }
const vpUrl = k => new URL('vp/'+k+'.json?d='+VP.idx.v, location.href).href;
async function vpFetch(k, keep){ const c=await cacheOpen('r4x4-vp'), u=vpUrl(k); let r=null; try { r=await c?.match(u); } catch {}
  if (r) return keep ? true : r.json();
  r=await fetch(u); if (!r.ok) throw new Error(r.status); try { await c?.put(u, r.clone()); } catch {} return keep ? true : r.json(); }
// Devuelve la hoja lista para buscar, {w:[]} si ahí no hay vías, o null si no se ha podido leer
async function vpTile(k){ const had=VP.tiles.get(k); if (had){ VP.tiles.delete(k); VP.tiles.set(k, had); return had; }
  if (!await vpIndex()) return null; if (!VP.idx.t[k]) return {w:[], grid:new Map()};
  const p=(async()=>{ const j=await vpFetch(k); return {w:j.w.map(([n,t,e,g])=>{ const G=decPoly(g); let bb=[90,180,-90,-180]; for (const q of G){ if(q[0]<bb[0])bb[0]=q[0]; if(q[1]<bb[1])bb[1]=q[1]; if(q[0]>bb[2])bb[2]=q[0]; if(q[1]>bb[3])bb[3]=q[1]; } return {n:j.n[n], t, e, g:G, bb}; }), grid:null}; })().catch(()=>null);
  VP.tiles.set(k, p); while (VP.tiles.size>6) VP.tiles.delete(VP.tiles.keys().next().value);
  const r=await p; if (!r) VP.tiles.delete(k); return r; }
function vpGrid(T){ if (T.grid) return T.grid; const G=T.grid=new Map();
  T.w.forEach(v=>{ for (let i=1;i<v.g.length;i++){ const a=v.g[i-1], b=v.g[i], k=Math.max(1,Math.ceil(dist(a,b)/100)); let lk='';
    for (let j=0;j<=k;j++){ const c=ck(a[0]+(b[0]-a[0])*j/k, a[1]+(b[1]-a[1])*j/k); if (c===lk) continue; lk=c; if (!G.has(c)) G.set(c, []); G.get(c).push([v,i]); } } }); return G; }
const bearing180 = (a,b)=>{ const d=Math.atan2((b[1]-a[1])*Math.cos(a[0]*rad), b[0]-a[0])/rad; return (d+360)%180; };
/* ¿Por qué vía pecuaria va esta pista y cuántos metros? Cada 25 m mira si hay un eje oficial dentro del margen y con la misma dirección. */
function vpMatch(w, tileOf){ let tot=0; const on=new Map();
  for (let i=1;i<w.g.length;i++){ const a=w.g[i-1], b=w.g[i], d=dist(a,b); if (!d) continue; tot+=d; const n=Math.max(1,Math.ceil(d/25)), dir=bearing180(a,b);
    for (let j=0;j<n;j++){ const f=(j+.5)/n, p=[a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f], T=tileOf(vpKey(p)); if (!T) continue; let best=null, bd=1;
      for (const [v,k] of nearby(p,1,vpGrid(T))){ const q=segDist(p,v.g[k-1],v.g[k])/VPT[v.t][1]; if (q>=bd) continue; let x=Math.abs(dir-bearing180(v.g[k-1],v.g[k])); if (x>90) x=180-x; if (x<=40){ bd=q; best=v; } }
      if (best){ const id=best.n+'|'+best.t; const o=on.get(id)||{n:best.n, t:best.t, e:best.e, m:0}; o.m+=d/n; o.e=Math.max(o.e,best.e); on.set(id,o); } } }
  let m=0, top=null; for (const o of on.values()){ m+=o.m; if (!top || o.m>top.m) top=o; }
  return m>=80 || (m>=30 && m/tot>=.8) ? {n:top.n, t:top.t, e:top.e, m, share:m/tot} : 0; }
let vpRun=Promise.resolve();
// Compara las pistas cargadas que aún no se han comparado. w.vp: undefined = sin comprobar, 0 = no va por ninguna
function vpApply(){ return vpRun=vpRun.then(async()=>{ const by=new Map(); let ch=0;
  for (const w of NET.ways.values()){ if (w.vp!==undefined) continue; if (w.c0.asph){ w.vp=0; continue; } const k=vpKey(w.g[0]); if (!by.has(k)) by.set(k, []); by.get(k).push(w); }
  for (const ws of by.values()){ const T=new Map(), miss=new Set(); for (const w of ws) for (const p of w.g) T.set(vpKey(p), null);
    for (const k of T.keys()){ const t=await vpTile(k); if (t) T.set(k,t); else miss.add(k); }
    let n=0; for (const w of ws){ if (miss.size && w.g.some(p=>miss.has(vpKey(p)))) continue; w.vp=vpMatch(w, k=>T.get(k)); ch++; if (++n%400===0) await new Promise(r=>setTimeout(r)); } }
  if (ch){ rebuild(); drawNet(); refreshActive(); } }).catch(e=>console.warn('vp', e)); }
const vpName = v => v.n || VPT[v.t][0]+' sin nombre';
function vpPopup(v, reg){ return `<b>${esc(vpName(v))}</b><br>Vía pecuaria (${esc(VPT[v.t][0].toLowerCase())}) · ${esc(VPE[v.e]||VPE[0])}
  <div class="warnbox${v.e>=2?'':' dud'}"><b>Coches y motos solo con autorización</b><br>Se puede cruzar, pero no circular por ella. Pueden pasar vehículos agrícolas y quien va a fincas colindantes, según la comunidad. <small>(${esc(vpLaw(reg))})</small></div>
  <small>Trazado oficial orientativo: puede desviarse unos metros. Los tramos asfaltados siguen las normas de la carretera.</small>`; }
let vpDraw=0;
async function drawVp(){ const me=++vpDraw, z=map.getZoom(), quiet=NV.on ? S.settings.navNet||'fino' : '';
  if (S.settings.vp===false || z<11 || quiet==='nada'){ vpLayer.clearLayers(); return; }
  const b=map.getBounds().pad(.25), s=b.getSouth(), n=b.getNorth(), w=b.getWest(), e=b.getEast(), out=[];
  for (let la=Math.floor(s);la<=Math.floor(n);la++) for (let lo=Math.floor(w);lo<=Math.floor(e);lo++){ const T=await vpTile(la+'_'+lo); if (me!==vpDraw) return;
    for (const v of T?.w||[]) if (v.bb[2]>=s && v.bb[0]<=n && v.bb[3]>=w && v.bb[1]<=e) out.push(v); }
  vpLayer.clearLayers(); const fine=quiet==='fino', W=fine?1.5:z<13?2:3;
  // línea fina y discontinua, por debajo de las pistas
  for (const v of out){ const l=L.polyline(v.g, {renderer:rNet, color:VPC, weight:W, opacity:fine?.5:.9, dashArray:v.e>=2?'9 5':'3 6', interactive:!fine});
    if (!fine) l.bindPopup(()=>vpPopup(v, nearReg(v.g[v.g.length>>1]))); vpLayer.addLayer(l); }
  vpLayer.eachLayer(l=>{ if (l._map) l.bringToBack(); });
  if (!fine && z>=13) for (const v of out){ const l=L.polyline(v.g, {renderer:rNet, color:'#fff', weight:W+2, opacity:.6, interactive:false}); vpLayer.addLayer(l); if (l._map) l.bringToBack(); } }
function nearReg(p){ const w=matchWay(p,400); return w?.reg||''; }
map.on('moveend', drawVp);
// Baja todas las hojas una vez (unos 4 MB) para tenerlas también sin cobertura
async function vpAll(){ if (VP.busy || !navigator.onLine || NV.on || navigator.connection?.saveData || !await vpIndex()) return; const c=await cacheOpen('r4x4-vp'); if (!c) return; VP.busy=true;
  try { const keep=new Set(Object.keys(VP.idx.t).map(vpUrl)); for (const q of await c.keys()) if (!keep.has(q.url)) await c.delete(q);
    for (const k of Object.keys(VP.idx.t)){ if (NV.on || !navigator.onLine) break; await vpFetch(k, true); } } catch {}
  VP.busy=false; vpStatus(); vpApply(); }
async function vpStatus(){ const e=document.getElementById('vpSt'); if (!e || !await vpIndex()) return; const c=await cacheOpen('r4x4-vp'); let n=0; try { n=(await c.keys()).length; } catch {} const t=Object.keys(VP.idx.t).length;
  e.textContent = n>=t ? 'Guardadas en el móvil para toda España: se ven también sin conexión.' : `Guardándose en el móvil: ${n} de ${t} zonas. Deja la app abierta con conexión.`; }
setTimeout(vpAll, 8000); addEventListener('online', ()=>setTimeout(vpAll, 5000));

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
  if (k==='agua' && (t.potable==='no' || t.drinking_water==='no')) h += '<br>Agua no potable';
  if (t.fee) h += '<br>De pago: '+esc(t.fee); if (t.opening_hours) h += '<br>Horario: '+esc(t.opening_hours);
  if (t.phone) h += '<br>Tel.: '+esc(t.phone); if (/^https?:\/\//i.test(t.website||'')) h += `<br><a href="${esc(t.website)}" target="_blank" rel="noopener">Web</a>`;
  if (p.note) h += '<br>'+esc(p.note);
  if (k==='mio') h += `<br><button class="btn sm danger" data-delpoi="${esc(p.id)}">Borrar punto</button>`;
  return h; }
function drawPois(){ poiLayer.clearLayers();
  for (const p of [...NET.pois, ...S.pois]) if (p.k==='mio' || S.settings.poi[p.k]) poiLayer.addLayer(L.marker(p.p, {icon:poiIcon(p.k)}).bindPopup(()=>poiPopup(p))); }
document.addEventListener('click', e=>{ const id=e.target.dataset?.delpoi; if (id){ S.pois=S.pois.filter(p=>p.id!==id); save(); map.closePopup(); drawPois(); } });

/* ---------- Carga de zona (Overpass) y caché sin conexión ---------- */
const OVERPASS = ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass.private.coffee/api/interpreter'];
function zoneQuery(bb){ const [a,b,c,d]=bb.split(',').map(Number); const mla=(c-a)*.12, mlo=(d-b)*.12;
  const pts=[[(a+c)/2,(b+d)/2],[a+mla,b+mlo],[a+mla,d-mlo],[c-mla,b+mlo],[c-mla,d-mlo]];
  const isin=pts.map((p,i)=>`make rp i="${i}",lat="${p[0].toFixed(4)}",lon="${p[1].toFixed(4)}";out;is_in(${p[0].toFixed(4)},${p[1].toFixed(4)})->.ar;area.ar["boundary"="administrative"]["admin_level"~"^(2|4)$"];out tags;`).join('\n');
  return `[out:json][timeout:120];
(way["highway"~"^(track|unclassified|residential|living_street|road|(trunk|primary|secondary|tertiary)(_link)?)$"](${bb});
 way["highway"="service"]["service"!~"."](${bb});
 way["highway"~"^(path|bridleway)$"]["motor_vehicle"~"^(yes|permissive|designated)$"](${bb});)->.w;
.w out geom;
node(w.w)["barrier"];out;
${isin}
node["ford"~"^(yes|stepping_stones)$"](${bb});out;
(nwr["tourism"~"^(camp_site|caravan_site|alpine_hut|wilderness_hut|viewpoint|picnic_site)$"](${bb});
 nwr["amenity"~"^(shelter|fuel|drinking_water|water_point|bbq)$"](${bb});
 nwr["leisure"~"^(firepit|picnic_table)$"](${bb});
 node["natural"="spring"](${bb}););out center tags;
(relation["boundary"~"^(protected_area|national_park)$"](${bb});relation["leisure"="nature_reserve"](${bb}););out geom;`; }
async function cacheOpen(n){ try { return await caches.open(n); } catch { return null; } }
async function loadZone(bbox, btn0){
  const b = map.getBounds(); const dLa=b.getNorth()-b.getSouth(), dLo=b.getEast()-b.getWest();
  if (!bbox && dLa*dLo > 0.3) { toast('Acerca un poco el mapa: la zona es demasiado grande (máx. unos 40 × 40 km).', 4500, true); return; }
  const bb = bbox || [b.getSouth(),b.getWest(),b.getNorth(),b.getEast()].map(x=>x.toFixed(4)).join(',');
  const btn=btn0||$('#fabLoad'), was=btn.textContent; btn.disabled=true; btn.textContent='Cargando…';
  const {data, err} = await fetchZone(bb, ()=>{ btn.textContent='Reintentando…'; });
  btn.disabled=false; if (btn0) btn.textContent=was; loadUpd();
  if (!data){ isPreview = isPreview || (window.self!==window.top && /fetch|Load failed|NetworkError/i.test(err));
    const r = await modal(`<h3>No se ha podido cargar la zona</h3><p>${navigator.onLine?'Los servidores de datos no responden o la conexión está bloqueada ('+esc(err)+').':'No hay conexión. Usa una zona que ya hayas descargado.'}</p><p>¿Quieres probar la app con la zona de demostración? Son datos inventados para ver cómo funciona.</p>`, [['Cerrar',null],['Cargar demostración',1,'pri']]);
    if (r) loadDemo(); return; }
  ingest(data); drawNet(); refreshActive(); vpApply();
  const c = await storeZone(data, bb);
  const nw=data.elements.filter(e=>e.type==='way').length, np=data.elements.filter(e=>e.tags&&poiType(e.tags)).length;
  toast(`Zona cargada: ${nw} pistas y caminos, ${np} puntos de interés${c?'. Guardada para usar sin conexión.':''}`, 5000, true);
}
async function fetchZone(bb, onRetry){ let data=null, err='';
  for (let round=0; round<3 && !data; round++){
    if (round){ onRetry?.(round); await new Promise(r=>setTimeout(r, 4000*round)); }
    for (const u of OVERPASS){ try { const r=await fetch(u, {method:'POST', body:'data='+encodeURIComponent(zoneQuery(bb)), headers:{'Content-Type':'application/x-www-form-urlencoded'}, ...(AbortSignal.timeout?{signal:AbortSignal.timeout(100000)}:{})});
        const txt=await r.text(); if (!r.ok) { err='servidor ocupado ('+r.status+')'; continue; }
        try { const j=JSON.parse(txt); if (j.remark && /error|timed out|runtime/i.test(j.remark) && !(j.elements||[]).length) { err=j.remark.slice(0,80); continue; } data=j; break; } catch { err='respuesta no válida del servidor'; } } catch(e){ err=e.message; } } }
  return {data, err}; }
async function storeZone(data, bb){ const z = {v2:1, v3:1, id:uid(), bbox:bb, date:today(), n:data.elements.length, name:'Zona '+(S.zones.length+1)};
  const c = await cacheOpen('r4x4-data');
  if (c) { try { await c.put('https://rutas4x4.local/zona/'+z.id, new Response(JSON.stringify(data), {headers:{'Content-Type':'application/json'}})); 
      for (const o of S.zones.filter(o=>bbIn(o.bbox, bb))){ for (const a of S.offAreas||[]) if (a.zoneIds?.includes(o.id)) a.zoneIds=[...new Set(a.zoneIds.map(i=>i===o.id?z.id:i))];
        S.zones=S.zones.filter(x=>x!==o); await c.delete('https://rutas4x4.local/zona/'+o.id); }
      S.zones.push(z); save(); return z; } catch {} }
  return null; }
// ¿La zona a cabe dentro de la zona b? (con un 2 % de margen). Al volver a cargar una zona se sustituye la copia anterior.
function bbIn(a, b){ const A=a.split(',').map(Number), B=b.split(',').map(Number), m=(B[2]-B[0])*.02, n=(B[3]-B[1])*.02; return A[0]>=B[0]-m && A[1]>=B[1]-n && A[2]<=B[2]+m && A[3]<=B[3]+n; }
async function zoneDelete(id){ const c=await cacheOpen('r4x4-data'); try { await c?.delete('https://rutas4x4.local/zona/'+id); } catch {}
  S.zones=S.zones.filter(z=>z.id!==id); save(); for (const k of ['ways','barriers','fordNodes']) NET[k].clear(); NET.fords=[]; NET.pois=[]; NET.areas=[]; rebuild(); drawNet(); await restoreZones(); }
async function restoreZones(){ const c=await cacheOpen('r4x4-data'); if (!c) return; let n=0;
  for (const z of S.zones){ try { const r=await c.match('https://rutas4x4.local/zona/'+z.id); if (r){ ingest(await r.json()); n++; } } catch {} }
  if (n){ rebuild(); drawNet(); refreshActive(); vpApply(); if (S.zones.some(z=>!z.v3)) setTimeout(()=>toast('Tus zonas guardadas son de una versión anterior. Vuelve a cargarlas con conexión para incluir las carreteras que unen las pistas.', 7000), 1500); } }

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
  els.push({type:'area', id:3600000001, tags:{admin_level:'4', boundary:'administrative', 'ISO3166-2':'ES-CL', name:'Castilla y León'}});
  els[3].tags.name='Cañada Real de ejemplo'; els.push({type:'node', id:N(P[3][0][0],P[3][0][1]), lat:P[3][0][0], lon:P[3][0][1], tags:{barrier:'chain'}});
  ingest({elements:els}); drawNet(); map.fitBounds([P[0][0],P[4][4]], {padding:[30,30]});
  $('#preview').hidden=true; toast('Zona de demostración cargada (datos inventados). Ve a Rutas y pulsa Nueva ruta.', 5000);
}

/* ---------- Rutas: dibujo y edición ---------- */
let draft=null;
const TYPES = {dia:'Un día', etapas:'Varios días por etapas', travesia:'Travesía larga'};
function activeRoute(){ return draft || S.routes.find(r=>r.id===S.active) || null; }
function drawRoute(r){ setTimeout(goUpd,0); routeLayer.clearLayers(); wpLayer.clearLayers(); if (!r || !r.geom?.length) return;
  const g=r.geom;
  if (NV.on && r===NV.route){ // en marcha: línea fina y translúcida, sin bordes ni puntos, para ver el camino de debajo
    for (const x of r.segs||[]){ const ban=x.legal.s==='no'; routeLayer.addLayer(L.polyline(g.slice(x.i0, x.i1+1), {color:ban?BAN:x.asph||x.lv<0?'#1f63d6':segColor(x), weight:ban?6:5, opacity:ban?.7:.5, dashArray:x.gap?'4 10':null, interactive:false})); }
    if (!(r.segs||[]).length) routeLayer.addLayer(L.polyline(g, {color:'#1f63d6', weight:5, opacity:.5, interactive:false}));
    return; }
  for (const x of r.segs||[]){ const pts=g.slice(x.i0, x.i1+1);
    routeLayer.addLayer(L.polyline(pts, {color:'#fff', weight:11, opacity:.9}));
    routeLayer.addLayer(L.polyline(pts, {color:segColor(x), weight:7, dashArray:x.lv===-2?'8 8':null}).bindPopup(()=>tramoHtml(x)));
    if (x.legal.s!=='ok' && x.legal.s!=='?' && !x.legal.gen) routeLayer.addLayer(L.polyline(pts, {color:x.legal.s==='no'?BAN:DUD, weight:12, opacity:x.legal.s==='no'?.5:.7, dashArray:'2 12', lineCap:'round'})); }
  if (!(r.segs||[]).length && g.length>1) routeLayer.addLayer(L.polyline(g, {color:UNK, weight:6}));
  if (r.source==='plan' || draft===r) r.wps.forEach((w,i)=>{
    const m=L.marker([w.lat,w.lng], {draggable: draft===r, icon:L.divIcon({className:'', html:`<div class="wp${w.stage?' stage':''}">${i+1}</div>`, iconSize:[26,26]})}).addTo(wpLayer);
    if (draft===r){ m.on('dragend', e=>{ const ll=e.target.getLatLng(); w.lat=ll.lat; w.lng=ll.lng; replan(); });
      m.bindPopup(()=>{ const d=document.createElement('div'); d.innerHTML=`<b>Punto ${i+1}</b><br>`;
        const b1=document.createElement('button'); b1.className='btn sm'; b1.textContent=w.stage?'Quitar fin de etapa':'Marcar fin de etapa'; b1.onclick=()=>{ w.stage=!w.stage; map.closePopup(); replan(); };
        const b2=document.createElement('button'); b2.className='btn sm danger'; b2.textContent='Borrar'; b2.onclick=()=>{ r.wps.splice(i,1); map.closePopup(); replan(); };
        d.append(b1,' ',b2); return d; }); } }); }
function tramoHtml(x){ return `<b>${esc(segLabel(x))}</b>${x.name?'<br>'+esc(x.name):''}<br>${fmtKm(x.m)}${x.surf?' · '+esc(x.surf):''}
  ${x.feat.length?'<br>'+x.feat.map(esc).join(' · '):''}${x.legal.s!=='ok'&&x.legal.s!=='?'?`<div class="warnbox">${esc(x.legal.why)}</div>`:''}`; }
function replan(){ const r=draft; if (!r) return; if (r.wps.length) buildRoute(r); else { r.geom=[]; r.segs=[]; r.stats=stats(r); } drawRoute(r); renderRutas(); }
function refreshActive(){ const r=activeRoute(); if (!r) return; if (r===draft && r.source==='plan') buildRoute(r); else analyze(r, r.source!=='plan'); drawRoute(r); renderRutas(); }
map.on('click', e=>{ if (draft && draft.source==='plan'){ draft.wps.push({lat:e.latlng.lat, lng:e.latlng.lng, stage:false}); replan(); } });
map.on('contextmenu', async e=>{ const r=await modal(`<h3>Añadir punto propio</h3><label class="f"><span>Nombre</span><input id="pn"></label><label class="f"><span>Nota (opcional)</span><input id="pd"></label>`, [['Cancelar',null],['Guardar',1,'pri']]);
  if (r){ S.pois.push({id:uid(), k:'mio', p:[e.latlng.lat,e.latlng.lng], t:{name:r.f.pn||'Mi punto'}, note:r.f.pd}); save(); drawPois(); } });

let planOn=false;
function setPlan(on){ if (on===planOn) return; planOn=on; document.body.classList.toggle('plan', on); map.closePopup();
  for (const l of [poiLayer, fordLayer, mateLayer]) on ? map.removeLayer(l) : l.addTo(map); if (!on) poiZoom();
  if (on) { $('#toast').hidden=true; $('#preview').hidden=true; } }
map.on('popupopen', e=>{ if (planOn && !wpLayer.hasLayer(e.popup._source)) map.closePopup(e.popup); });
function poiZoom(){ if (planOn) return; const z=map.getZoom()>=12; if (z && !map.hasLayer(poiLayer)) poiLayer.addTo(map); if (!z && map.hasLayer(poiLayer)) map.removeLayer(poiLayer); }
map.on('zoomend', poiZoom);
function newRoute(){ draft={id:uid(), name:'', type:'dia', wps:[], geom:[], segs:[], source:'plan', created:today()}; draft.stats=stats(draft); S.active=null; drawRoute(draft); openTab('rutas'); setSheet('peek'); renderRutas();
}

/* ---------- GPX / KML ---------- */
function gpxDesc(st){ return `Total ${fmtKm(st.total)}. Verde ${fmtKm(st.lv[0])}, naranja ${fmtKm(st.lv[1])}, rojo ${fmtKm(st.lv[2])}, negro ${fmtKm(st.lv[3])}, asfalto ${fmtKm(st.asph)}, pista sin clasificar ${fmtKm(st.unk)}, sin datos ${fmtKm(st.none)}. Vadeos: ${st.fords}. Tramos con prohibición: ${fmtKm(st.ban)}. Tramos a revisar: ${fmtKm(st.restr)}.`; }
// Salida del diario de la que viene una ruta grabada: tiene las horas y la altitud
function tripOf(r){ return S.trips.find(t=>t.id===r.trip) || (r.source==='track' ? S.trips.find(t=>t.t0 && t.name===r.name && t.date===r.created && t.tT?.length===r.geom.length) : null); }
function toGPX(r){ const x=s=>esc(s); const st=r.stats||stats(r); const desc=gpxDesc(st);
  const tr=tripOf(r), rec=tr && tr.tT?.length===r.geom.length ? tr : null;
  const wpts = (r.wps||[]).map((w,i)=>`<wpt lat="${w.lat.toFixed(6)}" lon="${w.lng.toFixed(6)}"><name>${w.stage?'Fin etapa ':'Punto '}${i+1}</name></wpt>`).join('\n');
  const fords = (r.fordPts||[]).map(p=>`<wpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"><name>Vadeo</name><sym>Water</sym></wpt>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Rutas 4x4" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${x(r.name||'Ruta 4x4')}</name><desc>${x(desc)}</desc></metadata>\n${wpts}\n${fords}\n<trk><name>${x(r.name||'Ruta 4x4')}</name><desc>${x(desc)}</desc>${trkSegs(r.geom, rec?.tT, rec?.tE, rec?.t0, r.brk)}</trk>\n</gpx>`; }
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
  analyze(r, true); S.routes.unshift(r); S.active=r.id; save(); drawRoute(r); map.fitBounds(L.latLngBounds(r.geom), {padding:[30,30]}); renderRutas(); calcSlope(r, true);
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
// Explica por qué hay tramos «a revisar»: separa los indicios concretos de la regla general de la comunidad
function restrHtml(r, s){ const g=new Map(); (r.segs||[]).forEach((x,i)=>{ if (x.legal.s!=='restr') return; const k=x.legal.why, o=g.get(k)||{m:0, gen:x.legal.gen, i, top:0}; o.m+=x.m; if (x.m>o.top){ o.top=x.m; o.i=i; } g.set(k,o); });
  const row=gen=>[...g].filter(([,o])=>!!o.gen===gen).sort((a,b)=>b[1].m-a[1].m).map(([k,o])=>`<li><b>${fmtKm(o.m)}</b>: ${esc(k)}. <button class="link" data-zoomseg="${o.i}">Ver</button></li>`).join('');
  const c=row(false), d=row(true);
  return `<div class="warnbox dud"><b>${fmtKm(s.restr)} a revisar</b>${c?`<br>Con un motivo concreto para dudar. Compruébalos antes de ir:<ul>${c}</ul>`:''}${d?`${c?'':'<br>'}Sin ningún dato propio; solo se aplica la regla general de la comunidad. Suele bastar con mirar la señal de la entrada:<ul>${d}</ul>`:''}</div>`; }
function hardHtml(r){ let b=-1; (r.segs||[]).forEach((x,i)=>{ if (!x.asph && x.lv>=1 && (b<0 || x.lv>r.segs[b].lv || (x.lv===r.segs[b].lv && x.m>r.segs[b].m))) b=i; }); if (b<0) return '';
  const x=r.segs[b], at=r.segs.slice(0,b).reduce((a,y)=>a+y.m,0); return `<div class="notebox"><b>Tramo más difícil:</b> ${esc(segLabel(x))}, ${fmtKm(x.m)} en el km ${(at/1000).toFixed(1)}${x.feat.length?' · '+x.feat.map(esc).join(' · '):''}. <button class="link" data-zoomseg="${b}">Ver</button></div>`; }
/* Desvío legal: cambia cada tramo prohibido por el camino permitido más corto. No toca la ruta original. */
function legalDetour(r){ const g=r.geom, c=cum(g), grp=[]; for (const x of r.segs||[]) if (x.legal.s==='no'){ const l=grp.at(-1); if (l && c[x.i0]-c[l.b]<150) l.b=x.i1; else grp.push({a:x.i0, b:x.i1}); }
  let out=[], at=0, ok=0; const left=[];
  for (const q of grp){ let best=null;
    for (const m of [20,120,400,1000]){ let i=q.a, j=q.b; while (i>at && c[q.a]-c[i]<m) i--; while (j<g.length-1 && c[j]-c[q.b]<m) j++;
      const p=legalPath(g[i], g[j]); if (p){ best={i, j, p}; break; } }
    if (!best || pathLen(best.p)>Math.max(25000, (c[best.j]-c[best.i])*12)){ left.push(q); continue; }
    out.push(...g.slice(at, best.i+1), ...best.p); at=best.j; ok++; }
  out.push(...g.slice(at)); out=out.filter((p,i)=>!i || dist(p,out[i-1])>.5);
  const n={id:uid(), name:(r.name||'Ruta')+' (desvío legal)', type:r.type||'dia', source:'gpx', wps:[{lat:out[0][0],lng:out[0][1]},{lat:out.at(-1)[0],lng:out.at(-1)[1]}], geom:out, created:today()};
  analyze(n, true); return {n, ok, left:left.length, groups:grp.length}; }
async function detourDialog(r){ toast('Buscando un desvío legal…', 1500); await new Promise(z=>setTimeout(z,60)); const d=legalDetour(r), a=r.stats, b=d.n.stats;
  if (!d.ok) return modal('<h3>Sin desvío legal</h3><p>No he encontrado un camino permitido que evite los tramos prohibidos con las pistas cargadas. Prueba a cargar una zona más grande alrededor o cambia la ruta.</p>', [['Cerrar',null]]);
  const dk=b.total-a.total; const x=await modal(`<h3>Desvío legal</h3><p>Evita ${d.ok} de ${d.groups} zona${d.groups>1?'s':''} prohibida${d.groups>1?'s':''}. La ruta queda en <b>${fmtKm(b.total)}</b> (${dk>=0?'+':'−'}${fmtKm(Math.abs(dk))}).</p>
    ${b.ban>1?`<div class="warnbox"><b>Todavía quedan ${fmtKm(b.ban)} prohibidos</b> sin alternativa en las pistas cargadas.</div>`:'<div class="okbox">Sin prohibiciones conocidas en los datos del mapa.</div>'}
    ${b.restr?`<p><small>${fmtKm(b.restr)} siguen a revisar.</small></p>`:''}<p><small>Se guarda como ruta nueva. La original no cambia.</small></p>`, [['Cancelar',null],['Guardar desvío',1,'pri']]);
  if (!x) return; S.routes.unshift(d.n); S.active=d.n.id; save(); drawRoute(d.n); map.fitBounds(L.latLngBounds(d.n.geom),{padding:[30,30]}); renderRutas(); calcSlope(d.n, true); }
async function checkRoute(r){ if (!navigator.onLine) return toast('Necesitas conexión para cargar las pistas de la ruta', 3000, true); const ch=routeChunks(r.geom); let ok=0;
  for (let i=0;i<ch.length;i++){ toast(`Cargando pistas y normativa de la ruta (${i+1} de ${ch.length})…`, 120000, true); const {data}=await fetchZone(ch[i]); if (data){ ingest(data); await storeZone(data, ch[i]); ok++; } }
  drawNet(); analyze(r, r.source!=='plan'); save(); drawRoute(activeRoute()); renderRutas(); toast(ok===ch.length?'Ruta comprobada':ok?'Ruta comprobada a medias: parte de los datos no ha cargado':'No se han podido cargar las pistas. Prueba más tarde.', 5000, true); }
function statsHtml(r){ const s=r.stats||stats(r); const T=s.total||1;
  const parts=[[s.lv[0],LV[0].c],[s.lv[1],LV[1].c],[s.lv[2],LV[2].c],[s.lv[3],LV[3].c],[s.asph,ASPH],[s.unk+s.none,UNK]];
  let h = `<div class="stats"><div><b>${fmtKm(s.total)}</b><small>Distancia</small></div><div><b>${fmtH(s.h)}</b><small>Tiempo estimado</small></div><div><b>${s.fords}</b><small>Vadeos</small></div><div><b>${fmtKm(s.mud)}</b><small>Con barro</small></div></div>
  <div class="bar">${parts.map(([m,c])=>m?`<i style="width:${(m/T*100).toFixed(1)}%;background:${c}"></i>`:'').join('')}</div>
  <div class="row" style="font-size:14px;gap:4px 12px">${LV.map((l,i)=>s.lv[i]?`<span><b style="color:${l.c===LV[3].c?'inherit':l.c}">${l.n}</b> ${fmtKm(s.lv[i])}</span>`:'').join('')}${s.asph?`<span>Asfalto ${fmtKm(s.asph)}</span>`:''}${s.unk+s.none?`<span>Sin datos ${fmtKm(s.unk+s.none)}</span>`:''}</div>`;
  if (s.ban) h += `<div class="warnbox"><b>${fmtKm(s.ban)} con prohibición de circular.</b> ${S.settings.legal==='evitar'?'No se ha encontrado alternativa legal para esos tramos: cambia los puntos de paso.':'Activa “Evitar” en Ajustes o mueve los puntos para buscar alternativa.'}</div>`;
  if (s.restr) h += restrHtml(r, s);
  if (r.areas?.length) h += `<div class="notebox">Atraviesa ${r.areas.map(a=>'<b>'+esc(a.kind+': '+a.name)+'</b>').join(', ')}. Algunos espacios protegidos regulan el paso en su plan de gestión: respeta la señalización.</div>`;
  h += hardHtml(r) + (r.id ? fuelHtml(r) : '');
  if (s.none) h += `<div class="warnbox" style="border-color:${UNK}">${r.source==='plan'?`Hay ${fmtKm(s.none)} en línea recta sin datos de pistas. Carga la zona para que la ruta siga los caminos.`:`Hay ${fmtKm(s.none)} sin datos de pistas: ahí no se puede saber si está permitido pasar.`}</div>`;
  if (!s.ban && !s.restr && s.total && !s.none) h += `<div class="okbox">Sin prohibiciones conocidas en los datos del mapa. Respeta siempre las señales en el terreno.</div>`;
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
   <div style="display:grid;gap:4px"><button class="btn sm" data-zoomseg="${i}">${fmtKm(x.m)}</button>${x.wid?`<button class="btn sm" data-ovr="${x.wid}">Corregir</button>`:''}</div></div>`).join(''); }
function renderRutas(){
  const p=document.querySelector('.pane[data-p=rutas]'); const r=activeRoute(); let h=''; setPlan(!!draft);
  if (draft){ const ds=draft.stats||stats(draft); const peek=$('#sheet').classList.contains('peek');
    h += `<div class="peekbar"><div class="grow"><b>${fmtKm(ds.total)} · ${fmtH(ds.h)}</b>${ds.none&&NET.ways.size?`<br><small style="color:var(--r);font-weight:600">${fmtKm(ds.none)} en línea recta: no hay camino permitido entre algunos puntos</small>`:''}<br><small>${draft.wps.length} puntos · ${!NET.ways.size?'sin zona cargada: línea recta':draft.wps.length?'toca para añadir, arrastra para mover':'toca el mapa para empezar'}</small></div>${NET.ways.size?'':'<button class="btn" id="rLoadZ">Cargar zona</button>'}<button class="btn" id="rUndo">Deshacer</button><button class="btn pri" id="rSave">Guardar</button><button class="btn" id="rMore">${peek?'Detalles':'Ver mapa'}</button></div>
    ${peek ? '' : `<h2>${draft.source==='plan'?'Planificar ruta':'Editar ruta'}</h2>
    <label class="f"><span>Nombre</span><input id="rName" value="${esc(draft.name)}" placeholder="Por ejemplo: Pistas de la sierra"></label>
    <div class="seg" id="rType">${Object.entries(TYPES).map(([k,v])=>`<button data-k="${k}" class="${draft.type===k?'on':''}">${v}</button>`).join('')}</div>
    <p><small>Toca el mapa para añadir puntos de paso. Arrastra un punto para moverlo y tócalo para borrarlo o marcar fin de etapa. ${NET.ways.size?'La ruta sigue las pistas cargadas.':'<b>Sin zona cargada: se unen en línea recta.</b>'}</small></p>
    <div class="row"><button class="btn" id="rRev">Invertir</button><button class="btn" id="rLoop">Cerrar circular</button><button class="btn" id="rCancel">Cancelar</button></div>
    ${statsHtml(draft)}${profileHtml(draft)}${stagesHtml(draft)}${tramosHtml(draft)}`}`; }
  else if (r){ h += `<div class="row"><button class="btn sm" id="rBack">← Mis rutas</button></div><h2>${esc(r.name)}</h2><small>${esc(TYPES[r.type]||'')} · ${r.source==='gpx'?'Importada':r.source==='track'?'Grabada con GPS':'Planificada'} · ${esc(r.created)}</small>
    <div class="row" style="margin-top:8px"><button class="btn pri" id="rNav">Navegar</button><button class="btn" id="rNavRev">Seguir al revés</button><button class="btn" id="rSim">Simular</button><button class="btn" id="rOff">Descargar mapa de la ruta</button>${r.source==='plan'?'<button class="btn" id="rEdit">Editar</button>':''}<button class="btn" id="rGpx">Enviar a otra app (GPX)</button><button class="btn" id="rKml">KML</button><button class="btn" id="rShare">Copiar código</button>${S.live.code?'<button class="btn" id="rGroup">Enviar al grupo</button>':''}<button class="btn danger" id="rDel">Borrar</button></div>
    ${r.stats?.ban>1?'<button class="btn pri" id="rLegal">Buscar desvío legal</button> ':''}${r.source!=='plan' && r.stats && r.stats.none>Math.max(300,r.stats.total*.05)?'<button class="btn" id="rCheck">Comprobar normativa de la ruta</button>':''}
    ${statsHtml(r)}${profileHtml(r)}${stagesHtml(r)}${tramosHtml(r)}`; }
  else { h += `<h2>Rutas</h2><div class="row"><button class="btn pri" id="rNew">Nueva ruta</button><label class="btn" style="display:grid;place-items:center">Importar GPX o KML<input type="file" id="rFile" ${IOS?'':'accept=".gpx,.kml,.xml,application/gpx+xml,application/vnd.google-earth.kml+xml"'} hidden></label><button class="btn" id="rPaste">Pegar código</button><button class="btn" id="rSuggest">Sugerir circular</button></div>
    <div class="list card">${S.routes.length?S.routes.map(x=>{ const s=x.stats||{total:0,lv:[0,0,0,0]}; const T=s.total||1;
      return `<div class="it"><div class="grow"><b>${esc(x.name)}</b><br><small>${esc(TYPES[x.type]||'')} · ${fmtKm(s.total)}</small><div class="bar" style="height:7px">${LV.map((l,i)=>s.lv[i]?`<i style="width:${s.lv[i]/T*100}%;background:${l.c}"></i>`:'').join('')}</div></div><button class="btn sm" data-ropen="${esc(x.id)}">Abrir</button></div>`; }).join('')
      :'<p>Aún no tienes rutas. Carga una zona en el mapa y crea una nueva, o importa un GPX de Wikiloc, OsmAnd o tu Garmin.</p>'}</div>
    ${tripsHtml()}${zonesHtml()}${appsHtml()}`; }
  p.innerHTML = h;
}
document.querySelector('.pane[data-p=rutas]').addEventListener('click', async e=>{
  const t=e.target.closest('button'); if (!t) return; const id=t.id; const r=activeRoute();
  if (t.dataset.ropen){ S.active=t.dataset.ropen; save(); const x=activeRoute(); drawRoute(x); if (x.geom.length) map.fitBounds(L.latLngBounds(x.geom),{padding:[30,30]}); renderRutas(); return; }
  if (t.dataset.zoomseg!=null){ const x=r.segs[+t.dataset.zoomseg]; map.fitBounds(L.latLngBounds(r.geom.slice(x.i0,x.i1+1)),{padding:[60,60], maxZoom:16}); if (innerWidth<1000) setSheet('closed'); return; }
  if (t.dataset.k){ draft.type=t.dataset.k; renderRutas(); drawRoute(draft); return; }
  if (id==='rNew') newRoute();
  if (t.dataset.zone!=null) return goZone(+t.dataset.zone);
  if (t.dataset.trip) return openTrip(t.dataset.trip);
  if (id==='rSuggest') return suggest();
  if (id==='rLoadZ') return loadZone();
  if (id==='rMore'){ setSheet($('#sheet').classList.contains('peek')?'':'peek'); return renderRutas(); }
  if (id==='rSlope') return calcSlope(r);
  if (id==='rGroup') return liveSend({k:'route', name:r.name, code:routeCode(r)});
  if (id==='rUndo'){ draft.wps.pop(); replan(); }
  if (id==='rRev'){ draft.wps.reverse(); replan(); }
  if (id==='rLoop' && draft.wps.length>1){ draft.wps.push({...draft.wps[0], stage:false}); replan(); }
  if (id==='rCancel'){ draft=null; setSheet(''); drawRoute(activeRoute()); renderRutas(); }
  if (id==='rSave'){ if (draft.geom.length<2) return toast('Añade al menos dos puntos', 2500, true);
    draft.name = (draft.name||'').trim() || 'Ruta '+(S.routes.length+1);
    const i=S.routes.findIndex(x=>x.id===draft.id); const clean={...draft}; if (i>=0) S.routes[i]=clean; else S.routes.unshift(clean);
    S.active=draft.id; draft=null; save(); setSheet(''); drawRoute(activeRoute()); renderRutas(); toast('Ruta guardada'); calcSlope(activeRoute(), true); }
  if (id==='rBack'){ S.active=null; save(); drawRoute(null); renderRutas(); }
  if (id==='rEdit'){ draft=JSON.parse(JSON.stringify(r)); setSheet('peek'); replan(); }
  if (id==='rDel'){ const ok=await modal(`<p>¿Borrar la ruta <b>${esc(r.name)}</b>?</p>`, [['Cancelar',null],['Borrar',1,'pri']]); if (ok){ S.routes=S.routes.filter(x=>x.id!==r.id); S.active=null; save(); drawRoute(null); renderRutas(); } }
  if (id==='rGpx') shareFile((r.name||'ruta')+'.gpx', toGPX(r), 'application/gpx+xml');
  if (id==='rKml') shareFile((r.name||'ruta')+'.kml', toKML(r), 'application/vnd.google-earth.kml+xml');
  if (id==='rShare') copyText(routeCode(r));
  if (id==='rPaste'){ const x=await modal('<h3>Pegar código de ruta</h3><textarea id="code" placeholder="R4X4:…"></textarea>', [['Cancelar',null],['Añadir',1,'pri']]); if (x) importCode(x.f.code); }
  if (id==='rNav') startNav(r);
  if (id==='rNavRev') startNav(reversedRoute(r));
  if (id==='rSim') startNav(r, null, true);
  if (id==='rLegal') return detourDialog(r);
  if (id==='rCheck') return checkRoute(r);
  if (id==='rFuel') return openTab('vehiculo');
  if (id==='rOff') offRoute(r);
});
document.querySelector('.pane[data-p=rutas]').addEventListener('input', e=>{ if (e.target.id==='rName' && draft) draft.name=e.target.value; });
document.querySelector('.pane[data-p=rutas]').addEventListener('change', async e=>{ if (e.target.id==='rFile'){ for (const f of e.target.files) importText(await f.text(), f.name); e.target.value=''; } });
document.addEventListener('dragover', e=>e.preventDefault());
document.addEventListener('drop', async e=>{ e.preventDefault(); for (const f of e.dataTransfer.files) importText(await f.text(), f.name); });

/* ---------- GPS y navegación (estilo Waze / Google Maps / Wikiloc) ---------- */
const NV = {on:false, demo:false, brk:[], fixT:0, lastT:0, bad:0, needBrk:false, pausedMs:0, pauseT:0, watch:null, route:null, c:null, idx:0, track:[], done:0, follow:true, sim:null, last:null, lastAlert:'', lock:null, mk:null, acc:null,
  head:0, turns:[], tSaid:{}, off:0, detourT:0, arrived:false};
const ARW = {left:'M14 20V11H7l4-4-1.4-1.4L3 12l6.6 6.4L11 17l-4-4h5v7z', right:'M10 20V11h7l-4-4 1.4-1.4L21 12l-6.6 6.4L13 17l4-4h-5v7z',
  straight:'M11 20V8l-4 4-1.4-1.4L12 4l6.4 6.6L17 12l-4-4v12z', end:'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z'};
function brg(a,b){ const y=Math.sin((b[1]-a[1])*rad)*Math.cos(b[0]*rad), x=Math.cos(a[0]*rad)*Math.sin(b[0]*rad)-Math.sin(a[0]*rad)*Math.cos(b[0]*rad)*Math.cos((b[1]-a[1])*rad); return (Math.atan2(y,x)/rad+360)%360; }
function ptAt(g, c, m){ let i=1; while (i<g.length-1 && c[i]<m) i++; const t=Math.max(0,Math.min(1,(m-c[i-1])/((c[i]-c[i-1])||1))); return [g[i-1][0]+(g[i][0]-g[i-1][0])*t, g[i-1][1]+(g[i][1]-g[i-1][1])*t]; }
function computeTurns(r){ const g=r.geom, c=NV.c, out=[]; if (g.length<3) return out;
  const marks=new Set(); for (const s of r.segs||[]) if (s.i0>0) marks.add(s.i0);
  if (r.edgeW) for (let i=2;i<g.length;i++) if (r.edgeW[i]!==r.edgeW[i-1] && r.edgeW[i]!=='x' && r.edgeW[i-1]!=='x') marks.add(i-1);
  for (const i of [...marks].sort((a,b)=>a-b)){ const m=c[i]; if (m<30 || c.at(-1)-m<30) continue;
    const a=ptAt(g,c,m-25), b=g[i], d=ptAt(g,c,m+25); let t=brg(b,d)-brg(a,b); t=((t+540)%360)-180; const at=Math.abs(t);
    const seg=(r.segs||[]).find(s=>i>=s.i0 && i<s.i1); const nm=seg?.name||'';
    let dir='straight', txt='';
    if (at<25){ if (!nm || nm===out.at(-1)?.name) continue; txt='Sigue recto'; }
    else { dir=t<0?'left':'right'; const side=t<0?'izquierda':'derecha'; txt = at<60?'Gira ligeramente a la '+side : at<135?'Gira a la '+side : 'Gira muy cerrado a la '+side; }
    out.push({i, m, dir, txt, name:nm}); }
  out.push({i:g.length-1, m:c.at(-1), dir:'end', txt:'Llegada al destino', name:''});
  return out; }
// Vados y cuestas de la ruta, con su distancia desde el inicio
function routeMarks(r){ const c=cum(r.geom), o=[]; for (const f of r.fordPts||[]){ let last=-1e9; for (let i=1;i<r.geom.length;i++) if (segDist(f,r.geom[i-1],r.geom[i])<20 && c[i-1]-last>300){ last=c[i-1]+dist(r.geom[i-1],f); o.push({m:last, t:'vadeo. Comprueba la profundidad a pie', s:'vadeo', k:'ford'}); } }
  for (const x of r.segs||[]) if (x.fordTag && !o.some(q=>q.k==='ford' && Math.abs(q.m-c[x.i0])<150)) o.push({m:c[x.i0], t:'vadeo. Comprueba la profundidad a pie', s:'vadeo', k:'ford'});
  const e=r.elev; if (e && e.n===r.geom.length){ let last=-1e9; for (let k=1;k<e.i.length;k++){ const a=c[e.i[k-1]], d=c[e.i[k]]-a; if (d<60) continue; const p=(e.z[k]-e.z[k-1])/d*100; if (Math.abs(p)<15) continue; if (a-last>250) o.push({m:a, t:`${p>0?'subida':'bajada'} fuerte, del ${Math.round(Math.abs(p))} por ciento`, s:`${p>0?'subida':'bajada'} fuerte (~${Math.round(Math.abs(p))}%)`, k:'steep'}); last=c[e.i[k]]; } }
  return o.sort((a,b)=>a.m-b.m); }
function markCheck(m){ for (const q of NV.marks||[]){ const d=q.m-m; if (d<15) continue; if (d>300) break; if (q.said) continue; q.said=true; proxAlert('m'+Math.round(q.m), `A ${fmtD(d)}, ${q.t}.`, q.k==='ford'?'info':'warn', 6e4, `A ${fmtD(d)}: ${q.s}`); } }
/* Fuera de ruta: volver al trazado o recalcular hacia delante */
function offUi(on){ $('#hOff').hidden=!on; document.body.classList.toggle('off', !!on); }
function reroute(){ const r=NV.route, p=NV.last; if (!r || !p) return; if (!NET.ways.size) return toast('Sin pistas cargadas no puedo recalcular. Sigue la línea hacia la ruta.', 4000, true);
  const c=NV.c, from=legally(()=>startNodes(p, 400)); let m0=c[NV.idx-1], bd=Infinity; for (let i=NV.idx;i<r.geom.length;i++){ if (c[i]>m0+3000 && bd<1500) break; const d=dist(p,r.geom[i]); if (d<bd){ bd=d; m0=c[i]; } }
  let best=null; for (const id of from) for (const d of [300,700,1500,3000,5000,8000]){ let j=NV.idx; while (j<r.geom.length-1 && c[j]<m0+d) j++; const s0=NET.nodes.get(id), q=legalPath(s0, r.geom[j]); if (!q || !q.length) continue;
      const g=[p,...q], h=brg(p, ptAt(g, cum(g), 60)), back=Math.abs(((h-NV.head+540)%360)-180)>120, cost=pathLen(g)+(c.at(-1)-c[j])+(back?3000:0); if (!best || cost<best.cost) best={cost, q, j}; if (j===r.geom.length-1) break; }
  if (!best) return toast('No encuentro otro camino permitido hacia delante. Pulsa «Volver a la ruta».', 5000, true);
  const g=[p, ...best.q, ...r.geom.slice(best.j)].filter((x,i,a)=>!i || dist(x,a[i-1])>.5); const n={id:r.id, name:r.name, type:r.type, source:'gpx', wps:r.wps||[], geom:g, created:r.created}; analyze(n,true);
  setNavRoute(n); speak('Ruta recalculada. Quedan '+fmtKm(pathLen(g)), true); toast('Ruta recalculada', 2500, true); if (NV.lastRaw) onPos(NV.lastRaw); }
/* Salir a carretera: el camino permitido más corto hasta una carretera */
const ROAD=/^(trunk|primary|secondary|tertiary)(_link)?$/;
async function toRoad(){ if (NV.demo) return; if (NV.before){ const x=await modal('<p>¿Dejar de ir hacia la carretera?</p>', [['No',null],['Sí',1,'pri']]); if (x && NV.on){ const b=NV.before; NV.before=null; setNavRoute(b.r); drawRoute(b.r||activeRoute()); $('#hRoad').classList.remove('on'); } return; }
  const p=S.lastPos?.p; if (!NV.last || !p) return toast('Todavía no tengo tu posición', 2500, true); if (!NET.ways.size) return toast('No hay pistas cargadas en esta zona: no puedo buscar la salida. Usa «Volver».', 5000, true);
  const res=legally(()=>{ const from=startNodes(p, 600); if (!from.length) return null; const find=re=>{ const goal=new Set(); for (const w of NET.ways.values()) if (re(w) && w.c.legal.s!=='no') for (const id of w.n) goal.add(id); if (!goal.size) return null; let b=null; for (const id of from){ const q=astar(id, null, x=>goal.has(x)); if (!q) continue; const g=[p, NET.nodes.get(id), ...q.map(([n])=>NET.nodes.get(n))], m=pathLen(g); if (!b || m<b.m) b={g, m}; } return b; };
    let q=find(w=>ROAD.test(w.t.highway)), k='carretera'; if (!q){ q=find(w=>w.c.asph && w.t.highway!=='track'); k='asfalto'; } return q && {k, g:q.g}; });
  if (!res) return toast('No encuentro salida a carretera por caminos permitidos con las pistas cargadas. Usa «Volver» para deshacer tu recorrido.', 7000, true);
  const g=res.g.filter((x,i,a)=>!i || dist(x,a[i-1])>.5); if (g.length<2 || pathLen(g)<60) return toast('Ya estás junto a la carretera', 3000, true);
  const r={id:'salida', name:'Salida a '+res.k, type:'dia', source:'track', wps:[], geom:g, created:today()}; analyze(r,true); NV.before={r:NV.back?null:NV.route}; NV.back=false; setNavRoute(r); recUi(); $('#hRoad').classList.add('on');
  NV.follow=true; speak(`Te llevo a la ${res.k==='carretera'?'carretera':'zona asfaltada'} más cercana, a ${fmtKm(pathLen(g))}`, true); if (NV.lastRaw) onPos(NV.lastRaw); }
$('#hRoad').onclick=toRoad; $('#hOffBack').onclick=()=>{ NV.choice='volver'; NV.detourT=0; offUi(false); if (NV.lastRaw) onPos(NV.lastRaw); }; $('#hOffNew').onclick=reroute;
function setNavRoute(r){ NV.route=r||null; NV.c=r?cum(r.geom):null; NV.idx=1; NV.lastSeg=null; NV.lastAlert='';
  NV.turns=r?computeTurns(r):[]; NV.marks=r?routeMarks(r):[]; offUi(false); NV.choice=''; NV.tSaid={}; NV.arrived=false; NV.off=0; NV.joined=false; NV.joining=false; $('#hTurn').hidden=!r; NV.doneLine?.setLatLngs([]); NV.backLine?.setLatLngs([]); NV.detour?.setLatLngs([]); hudAlert(''); if (r) drawRoute(r); }
/* demo=true: simulación. No graba, no usa el GPS, no toca el cuentakilómetros ni comparte posición. */
async function startNav(r, resume, demo){
  if (NV.on) return;
  if (!resume && !demo && recPending()) return recResume();   // hay una salida sin guardar: primero se decide qué hacer con ella
  NV.demo=!!demo; NV.track=resume?.g||[]; NV.tT=resume?.tT||[]; NV.tE=resume?.tE||[]; NV.brk=resume?.brk||[]; NV.done=resume?.done||0; NV.t0=resume?.t0||Date.now(); NV.last=null; NV.paused=false; NV.back=false; NV.before=null; CR.asked=false; $('#hRoad').classList.remove('on'); if (!demo) crashStart();
  NV.pausedMs=resume?.pausedMs||0; NV.pauseT=0; NV.fixT=0; NV.lastT=0; NV.bad=0; NV.needBrk=NV.track.length>0; NV.gapSince=resume?.at||0; NV.on=true; drawNet();
  setNavRoute(r); NV.follow=true; $('#hFollow').classList.add('on'); proxReset(); recUi();
  document.body.classList.add('nav'); nameLayer.clearLayers(); document.body.classList.toggle('night', (h=>h>=20||h<7)(new Date().getHours()));
  $('#hud').hidden=false; $('#hudB').hidden=false; setSheet('closed'); setTimeout(()=>map.invalidateSize(),50); $('#fabGps').classList.add('on'); $('#hTurn').hidden=!r;
  $('#hDone').textContent=fmtKm(NV.done); NV.lastRaw=null;
  NV.recLine=L.polyline(trackParts(NV.track, NV.brk), {color:'#d6336c', weight:3, opacity:.6, interactive:false}).addTo(meLayer);
  NV.doneLine=L.polyline([], {color:'#8a8f98', weight:5, opacity:.7, interactive:false}).addTo(meLayer);
  NV.backLine=L.polyline([], {color:'#1f63d6', weight:4, dashArray:'4 8', interactive:false}).addTo(meLayer);
  NV.detour=L.polyline([], {color:'#1f63d6', weight:5, opacity:.7, interactive:false}).addTo(meLayer);
  if (r && !resume) map.fitBounds(L.latLngBounds(r.geom),{padding:[40,40]});
  else if (NV.track.length) map.setView(NV.track.at(-1), 16);
  if (r && !r.elev && navigator.onLine) calcSlope(r, true).then(()=>{ if (NV.route===r) NV.marks=routeMarks(r); });
  if (r && !demo && !resume) fuelWarn(r);
  if (demo){ simulate(); return; }
  speak(r ? 'Navegación iniciada' : 'Grabando el recorrido'); recSave(true);
  if (!S.tipScreen && IOS){ S.tipScreen=1; save(); setTimeout(()=>toast('Deja la pantalla encendida: en iPhone el GPS se para si bloqueas el móvil.', 7000, true), 1500); }
  screenLock();
  if (!navigator.geolocation){ gpsFail(); return; }
  hudSeg('Buscando señal GPS…'); startWatch(); clearInterval(NV.dog);
  NV.dog=setInterval(()=>{ if (NV.on && !NV.paused && NV.fixT && Date.now()-NV.fixT>30000) gpsLost(); }, 10000); }
function gpsLost(){ NV.gpsLost=true; const t='Buscando señal GPS… Ahora no se está grabando.'; if ($('#hAlert').textContent!==t || $('#hAlert').hidden) hudAlert(t,'b'); }
function startWatch(){ if (NV.watch!=null) navigator.geolocation.clearWatch(NV.watch);
  NV.watch = navigator.geolocation.watchPosition(onPos, err=>{ if (err.code===1) gpsFail(); else gpsLost(); }, {enableHighAccuracy:true, maximumAge:1000, timeout:25000}); }
async function screenLock(){ let ok=false; try { if (navigator.wakeLock){ NV.lock = await navigator.wakeLock.request('screen'); ok=true; } } catch {}
  if (!ok && NV.on && !NV.lockWarned){ NV.lockWarned=true; setTimeout(()=>toast('No puedo mantener la pantalla encendida. '+(IOS?'En Ajustes del iPhone > Pantalla y brillo > Bloqueo automático, elige «Nunca» mientras conduces.':'Sube el tiempo de apagado de pantalla en los ajustes del móvil.'), 9000, true), 8500); } }
// Trozos del recorrido separados por los huecos de grabación
function trackParts(g, brk){ const cut=[0, ...(brk||[]), g.length], o=[]; for (let k=1;k<cut.length;k++) o.push(g.slice(cut[k-1], cut[k])); return o; }
function gpsFail(){ hudSeg(window.self!==window.top ? 'El GPS está bloqueado en la vista previa. Abre una ruta y pulsa “Simular” para probar, o instala la app.' : 'Permite el acceso a la ubicación en el navegador para usar el GPS.'); }
async function askStop(){ if (NV.demo) return stopNav(); const x=await modal(`<h3>¿Terminar la salida?</h3><p>Llevas ${fmtKm(NV.done)}. La grabación sigue hasta que pulses Terminar.</p>`, [['Seguir grabando',null],['Terminar',1,'pri']]); if (x && NV.on) return stopNav(); }
function stopNav(){ const demo=NV.demo; if (NV.paused){ NV.pausedMs+=Date.now()-NV.pauseT; NV.pauseT=Date.now(); }
  const rec=recData(); if (!demo) recSave(true);   // la copia se queda en el móvil hasta que la salida esté guardada de verdad
  crashStop(); if (NV.watch!=null) navigator.geolocation.clearWatch(NV.watch); clearInterval(NV.sim); clearInterval(NV.dog); NV.sim=null; NV.watch=null; NV.on=false; NV.demo=false; NV.gpsLost=false;
  try { NV.lock?.release(); } catch {} document.body.classList.remove('nav','night'); drawNames(); hudAlert(''); $('#hud').hidden=true; $('#hudB').hidden=true; $('#hudB .hudbtns').classList.remove('more'); $('#hMore').textContent='Más'; setTimeout(()=>map.invalidateSize(),50); $('#fabGps').classList.remove('on');
  for (const k of ['doneLine','backLine','detour','recLine']) { NV[k]?.remove(); NV[k]=null; }
  const route=NV.back?null:NV.before?NV.before.r:NV.route; NV.route=null; NV.before=null; offUi(false); NV.last=null;
  $('#hProx').hidden=true; if (map.setBearing) map.setBearing(0); drawNet(); drawRoute(activeRoute());
  if (demo) return;
  if (rec.g.length>3 && rec.done>200) return saveTripDialog(rec, route);
  recClear(); toast('Recorrido de menos de 200 m: no se guarda en el diario', 3500, true); }
function hudSeg(t){ $('#hSeg').innerHTML=t; document.documentElement.style.setProperty('--hb', ($('#hudB').offsetHeight||200)+'px'); }
function hudAlert(t, cls=''){ const a=$('#hAlert'); if (!t){ a.hidden=true; NV.lastAlert=''; return; } a.hidden=false; a.className='hudalert '+cls; a.textContent=t;
  const k=t.replace(/[\d.,]+ ?k?m\b/g,'#').replace(/ hacia el .*/,''); if (k!==NV.lastAlert){ NV.lastAlert=k; buzz(/prohibici/.test(t)?'ban':cls==='b'?'info':'warn'); speak(t); } }
const LAND = matchMedia('(orientation: landscape) and (max-height: 600px)');
LAND.addEventListener?.('change', ()=>{ setTimeout(()=>{ map.invalidateSize(); if (NV.on){ hudSeg($('#hSeg').innerHTML); if (NV.follow && NV.last) camera(NV.last, S.lastPos?.v); } }, 120); });
const fmtD = m => m>=1000 ? (m/1000).toFixed(m>=10000?0:1)+' km' : (m>=100?Math.round(m/50)*50:Math.round(m/10)*10)+' m';
function camera(p, spd){
  const b = S.settings.headUp ? -NV.head : 0; if (map.setBearing && Math.abs(((map.getBearing()-b+540)%360)-180)>2) map.setBearing(b);
  const z = spd==null ? Math.max(map.getZoom(),16) : spd<4 ? 17 : spd<11 ? 16 : 15;
  const mpp = 40075016*Math.cos(p[0]*rad)/2**(z+8); const H=map.getSize().y, land=LAND.matches, top=($('#hud').offsetHeight||0)+8, bot=land?H:H-($('#hudB').offsetHeight||0);
  const px = (bot-0.3*(bot-top)) - H/2; const ahead=px*mpp; const h=(S.settings.headUp?NV.head:0)*rad;
  map.setView([p[0]+ahead*Math.cos(h)/111320, p[1]+ahead*Math.sin(h)/(111320*Math.cos(p[0]*rad))], z, {animate:true}); }
/* Filtro del GPS. Devuelve 'ok', 'still' (parado: no suma) o 'bad' (impreciso, antiguo o salto imposible: no se graba). */
function gpsCheck(p, c, t, stamp){ const acc=c.accuracy||20, spd=c.speed;
  if (acc>60 || (stamp && t-stamp>15000)) return 'bad';
  if (!NV.last) return 'ok';
  const d=dist(NV.last,p), dt=Math.max(1,(t-NV.lastT)/1000);
  if (d/dt>55){ // más de 200 km/h: solo se acepta si varias posiciones seguidas coinciden en el sitio nuevo
    if (NV.cand && dist(NV.cand,p)<300) NV.candN++; else NV.candN=1; NV.cand=p;
    if (NV.candN<5) return 'bad'; NV.needBrk=true; }
  NV.cand=null;
  if (spd!=null && spd>=0 && spd<0.6) return d>Math.max(25,2*acc) ? 'ok' : 'still';
  return d>(spd!=null && spd>=0 ? 4 : Math.max(10,acc)) ? 'ok' : 'still'; }
function onPos(pos){ if (!NV.on) return; const now=Date.now();
  const p=[pos.coords.latitude, pos.coords.longitude], spd=pos.coords.speed!=null && pos.coords.speed>=0 ? pos.coords.speed : null;
  const st=gpsCheck(p, pos.coords, now, pos.timestamp);
  if (st==='bad'){ NV.bad++; if (NV.acc && pos.coords.accuracy>60) NV.acc.setRadius(pos.coords.accuracy); if (!NV.fixT || now-NV.fixT>15000) hudSeg('Señal GPS imprecisa (±'+Math.round(pos.coords.accuracy||0)+' m): espero a tener una buena para grabar.'); return; }
  NV.lastRaw=pos; if (NV.gpsLost){ NV.gpsLost=false; hudAlert(''); }
  if (pos.coords.heading!=null && !isNaN(pos.coords.heading) && spd>1) NV.head=pos.coords.heading;
  else if (NV.last && dist(NV.last,p)>8) NV.head=brg(NV.last,p);
  if (!NV.mk){ NV.mk=L.marker(p,{icon:L.divIcon({className:'',html:'<div class="arrow"><svg viewBox="0 0 24 24"><path d="M12 2 20 21 12 16 4 21z"/></svg></div>',iconSize:[34,34]}), zIndexOffset:1000, interactive:false}).addTo(meLayer);
    NV.acc=L.circle(p,{radius:pos.coords.accuracy||20, weight:1, color:'#1f63d6', fillOpacity:.1, interactive:false}).addTo(meLayer); }
  NV.mk.setLatLng(p); NV.acc.setLatLng(p).setRadius(pos.coords.accuracy||20);
  const ar=NV.mk.getElement()?.firstChild; if (ar) ar.style.transform=`rotate(${NV.head+(map.getBearing?map.getBearing():0)}deg)`;
  if (NV.follow) camera(p, spd);
  const ele = pos.coords.altitude!=null ? Math.round(pos.coords.altitude) : null;
  const addPt=()=>{ NV.track.push(p); NV.tT.push(Math.round((now-NV.t0)/1000)); NV.tE.push(ele); const ll=NV.recLine?.getLatLngs(); if (ll) NV.recLine.addLatLng(p, Array.isArray(ll[0])?ll.at(-1):ll); };
  const from=(NV.needBrk && NV.track.at(-1)) || NV.last || NV.track.at(-1), quiet=NV.fixT||NV.gapSince, lost=quiet ? now-quiet : 0; NV.gapSince=0;
  if (from && !NV.paused && NV.track.length && dist(from,p)>150 && (NV.needBrk || lost>60000)){ // hueco: no se inventa una recta ni se suman sus km
    const d=dist(from,p); NV.brk.push(NV.track.length); addPt(); NV.recLine?.setLatLngs(trackParts(NV.track, NV.brk)); NV.needBrk=false; NV.last=p; NV.lastT=now; recSave(true);
    const m=`Hueco en la grabación: ${lost>60000?Math.round(lost/60000)+' min sin GPS, ':''}${fmtD(d)} sin registrar.`; toast(m, 8000, true); speak(m); }
  else if (NV.paused){ NV.last=p; NV.lastT=now; }
  else if (!from || st==='ok'){ const d=from?dist(from,p):0; if (!from || d>4){ NV.done+=d; addPt(); recSave(); NV.last=p; NV.lastT=now; } else { NV.last=NV.last||p; NV.lastT=now; } NV.needBrk=false; }
  NV.fixT=now;
  proxCheck(p, spd, NV.head); CR.speed(spd, now);
  $('#hSpd').textContent = spd!=null ? Math.round(spd*3.6)+' km/h' : '–';
  $('#hDone').textContent = fmtKm(NV.done);
  const alt = pos.coords.altitude!=null ? Math.round(pos.coords.altitude)+' m' : '';
  if (!NV.demo){ S.lastPos={p, t:now, v:spd, acc:pos.coords.accuracy||null}; if ((S.live.on || sosOn()) && now-(NV.lastPub||0)>15000){ NV.lastPub=now; livePub(); } }
  const here=PX.cur, rev=here?.c.legal.s==='no' ? ' · <b style="color:#e599f7">prohibido</b>' : here?.c.legal.s==='restr' ? ' · <b style="color:#ffd43b">a revisar</b>' : '';
  const r=NV.route; if (!r){ hudSeg((here ? esc(here.c.name||(here.c.asph?'Asfalto':here.c.lv<0?'Pista sin clasificar':LV[here.c.lv].n+' · '+LV[here.c.lv].d)) : 'Grabando sin ruta')+rev+(alt?' · '+alt:'')); return; }
  // Punto de la ruta más cercano. Cerca del último se penaliza saltar a otra pasada por el mismo sitio (circulares, idas y vueltas).
  let bi=NV.idx, bd=Infinity; const c=NV.c, N=r.geom.length-1, m0=c[NV.idx-1];
  const near=()=>{ let bs=Infinity; for (let i=1;i<=N;i++){ if (c[i]<m0-200) continue; if (c[i-1]>m0+500 && i>NV.idx+1) break; const d=segDist(p,r.geom[i-1],r.geom[i]), sc=d+.04*Math.max(0, c[i-1]-m0, m0-c[i]); if (sc<bs){ bs=sc; bd=d; bi=i; } } };
  const all=()=>{ let mn=Infinity; const ds=new Array(N+1); for (let i=1;i<=N;i++){ ds[i]=segDist(p,r.geom[i-1],r.geom[i]); if (ds[i]<mn) mn=ds[i]; }
    let k=-1; for (let i=1;i<=N;i++) if (ds[i]<=mn+30 && (k<0 || (NV.joined && Math.abs(i-NV.idx)<Math.abs(k-NV.idx)))) k=i;   // al empezar, la primera pasada; luego, la más próxima a donde íbamos
    while (k<N && ds[k+1]<ds[k]) k++; bi=k; bd=ds[k]; };
  if (NV.joined) near(); if (!NV.joined || bd>80) all();
  // unirse a la ruta por el punto más cercano: al empezar lejos del inicio, no obliga a ir hasta la salida
  if (!NV.joined){ NV.joined=true; NV.idx=bi;
    if (bd>60){ NV.joining=true; NV.off=Date.now()-9000; NV.detourT=0; const km=NV.c[bi-1];
      speak(`La ruta está a ${fmtD(bd)}. Te llevo al punto más cercano${km>200?', a '+fmtD(km)+' del inicio':''}.`, true); } }
  const onRoute = bd<=60;
  if (onRoute) NV.idx=bi;
  const pos_m = NV.c[NV.idx-1]+dist(r.geom[NV.idx-1], p);
  const left = Math.max(0, NV.c.at(-1)-pos_m);
  NV.doneLine.setLatLngs(onRoute ? [...r.geom.slice(0, NV.idx), p] : r.geom.slice(0, NV.idx));
  // tiempo restante según dificultad de los tramos que quedan
  let hrs=0; for (const s of r.segs){ const a=Math.max(NV.c[s.i0], pos_m), b=NV.c[s.i1]; if (b<=a) continue; const v=s.lv===-2?15:s.asph?50:s.lv<0?15:LV[s.lv].kmh; hrs+=(b-a)/1000/v; }
  $('#hLeft').textContent = fmtKm(left);
  $('#hEta').textContent = new Date(Date.now()+hrs*36e5).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
  const seg = r.segs.find(s=>NV.idx-1>=s.i0 && NV.idx-1<s.i1) || r.segs.at(-1);
  if (seg) hudSeg(`<b style="color:${seg.lv===3?'#fff':segColor(seg)}">●</b> ${esc(segLabel(seg))}${seg.name?' · '+esc(seg.name):''}${seg.feat.length?' · '+seg.feat.map(esc).join(', '):''}${rev}${alt?' · '+alt:''}`);
  if (seg && NV.lastSeg && seg!==NV.lastSeg && !seg.asph && seg.lv>=0 && seg.lv!==NV.lastSeg.lv) speak('Tramo '+LV[seg.lv].n.toLowerCase()+', '+LV[seg.lv].d.toLowerCase());
  NV.lastSeg=seg;
  // próxima indicación
  const nt = NV.turns.find(t=>t.m>pos_m+5);
  if (nt){ const dd=nt.m-pos_m; $('#hArrow').innerHTML=`<path d="${ARW[nt.dir]}"/>`; $('#hTDist').textContent=nt.dir==='end'&&dd<40?'Has llegado':fmtD(dd);
    $('#hTTxt').textContent = nt.txt+(nt.name?' por '+nt.name:'');
    const k=nt.i+':'; if (!NV.tSaid[k+'far'] && dd<400 && dd>120){ NV.tSaid[k+'far']=1; speak('En '+fmtD(dd)+', '+nt.txt.toLowerCase()+(nt.name?' por '+nt.name:'')); }
    if (!NV.tSaid[k+'now'] && dd<=60){ NV.tSaid[k+'now']=1; speak(nt.dir==='end'?'Has llegado a tu destino':nt.txt+(nt.name?' por '+nt.name:'')); } }
  if (NV.arrived && left>150) NV.arrived=false;
  if (!NV.arrived && onRoute && left<40){ NV.arrived=true; hudAlert('Has llegado al final de la ruta. Pulsa Terminar para guardar la salida.','b'); }
  // fuera de ruta: línea de vuelta y desvío por pistas
  if (!onRoute){ NV.off=NV.off||Date.now(); const np=r.geom[bi-1]; NV.backLine.setLatLngs([p, np]);
    hudAlert(`${NV.joining?'Ve hacia la ruta: está':'Fuera de ruta: el track está'} a ${Math.round(bd)} m hacia el ${['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'][Math.round(brg(p,np)/45)%8]}`, 'r');
    const ask=!NV.joining && !NV.back && NET.ways.size && !NV.choice && now-NV.off>5000; if (ask && $('#hOff').hidden){ offUi(true); speak('Pulsa volver a la ruta o recalcular'); }
    if (NET.ways.size && now-NV.off>(ask?25000:8000) && now-NV.detourT>20000){ NV.detourT=Date.now();
      const tgtM=Math.min(NV.c.at(-1), NV.c[bi-1]+250); let ti=bi; while (ti<r.geom.length-1 && NV.c[ti]<tgtM) ti++;
      const sa=snap(p), sb=snap(r.geom[ti]); const path = sa && sb && sa.d<400 ? (sa.id===sb.id?[]:astar(sa.id, sb.id)) : null;
      NV.detour.setLatLngs(path ? [p, NET.nodes.get(sa.id), ...path.map(([n])=>NET.nodes.get(n))] : []);
      if (path) speak(NV.joining?'Sigue la línea azul para llegar a la ruta':'Sigue la línea azul para volver a la ruta'); }
    return; }
  if (NV.joining){ NV.joining=false; speak('Ya estás en la ruta', true); }
  if (!$('#hOff').hidden) offUi(false); NV.choice=''; markCheck(pos_m);
  if (NV.off){ NV.off=0; NV.backLine.setLatLngs([]); NV.detour.setLatLngs([]); }
  let warn='', cls='';
  for (const s of r.segs){ if (s.i0 < NV.idx) continue; const ahead=NV.c[s.i0]-pos_m; if (ahead>1500) break;
    if (s.legal.s==='no'){ warn=`A ${fmtD(ahead)}: tramo con prohibición de circular`; break; }
    if (s.lv>=2 && !s.asph && seg && s.lv>seg.lv){ warn=`A ${fmtD(ahead)}: empieza tramo ${LV[s.lv].n.toLowerCase()} (${LV[s.lv].d.toLowerCase()})`; cls='r'; break; } }
  if (!warn && seg?.legal.s==='no') warn='Estás en un tramo con prohibición de circular';
  if (!NV.arrived) hudAlert(warn, cls);
}
function simulate(){ const r=NV.route; if (!r || !NV.demo) return; clearInterval(NV.sim); const c=cum(r.geom); let m=0; speak('Simulación de la ruta. No se graba nada.');
  NV.sim=setInterval(()=>{ m+=40; if (m>c.at(-1)){ clearInterval(NV.sim); NV.sim=null; return; } const q=ptAt(r.geom,c,m), q2=ptAt(r.geom,c,m+10);
    onPos({coords:{latitude:q[0], longitude:q[1], speed:25/3.6, heading:brg(q,q2), altitude:null, accuracy:8}}); }, 800); }
$('#hStop').onclick=askStop;
const NAVNET={fino:'Caminos finos', nada:'Sin caminos', normal:'Caminos normales'};
$('#hNet').onclick=()=>{ const k=Object.keys(NAVNET), n=k[(k.indexOf(S.settings.navNet||'fino')+1)%k.length]; S.settings.navNet=n; save(); drawNet(); toast(NAVNET[n], 1800, true); };
$('#hFollow').onclick=()=>{ NV.follow=!NV.follow; $('#hFollow').classList.toggle('on', NV.follow); if (NV.follow && NV.last) camera(NV.last, S.lastPos?.v); };
$('#hHead').onclick=()=>{ S.settings.headUp=!S.settings.headUp; save(); $('#hHead').textContent=S.settings.headUp?'Rumbo':'Norte'; if (!S.settings.headUp && map.setBearing) map.setBearing(0); toast(S.settings.headUp?'El mapa gira según tu rumbo':'Norte siempre arriba', 1800, true); if (NV.last) camera(NV.last, S.lastPos?.v); };
$('#hHead').textContent=S.settings.headUp===false?'Norte':'Rumbo';
map.on('dragstart', ()=>{ if (NV.on && NV.follow){ NV.follow=false; $('#hFollow').classList.remove('on'); } });
$('#fabGps').onclick=()=>{ if (NV.on) { NV.follow=true; $('#hFollow').classList.add('on'); if (NV.last) camera(NV.last, S.lastPos?.v); return; } locateMe(); };
let meDot=null;
function locateMe(){ if (!navigator.geolocation) return toast('Este navegador no da la ubicación', 3000, true);
  $('#fabGps').classList.add('busy'); toast('Buscando tu posición…', 8000, true);
  navigator.geolocation.getCurrentPosition(pos=>{ $('#fabGps').classList.remove('busy'); const p=[pos.coords.latitude, pos.coords.longitude];
    if (!meDot) meDot=L.circleMarker(p,{radius:9, color:'#fff', weight:3, fillColor:'#1f63d6', fillOpacity:1, interactive:false}).addTo(meLayer); else meDot.setLatLng(p).addTo(meLayer);
    map.setView(p, Math.max(map.getZoom(), 14)); $('#toast').hidden=true; },
    err=>{ $('#fabGps').classList.remove('busy'); toast(err.code===1 ? 'Permite la ubicación para este sitio en los ajustes del navegador' : isPreview||window.self!==window.top ? 'En la vista previa el GPS está bloqueado: abre la app instalada' : 'No encuentro señal GPS. Prueba al aire libre.', 5000, true); },
    {enableHighAccuracy:true, timeout:20000, maximumAge:30000}); }
/* Botón principal: grabar o navegar la ruta abierta */
function goUpd(){ const r=S.routes.find(x=>x.id===S.active); $('#fabGoTxt').textContent = r ? 'Navegar: '+(r.name||'ruta') : 'Grabar recorrido'; $('#fabGo').classList.toggle('nav', !!r); }
$('#fabGo').onclick=()=>{ meDot?.remove(); startNav(S.routes.find(x=>x.id===S.active)||null); };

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
  try { const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(3)}&longitude=${c.lng.toFixed(3)}&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,relative_humidity_2m_min&past_days=10&forecast_days=3&timezone=auto`);
    const j=await r.json(); const d=j.daily, T0=10; const rain3=d.precipitation_sum.slice(T0-3,T0).reduce((a,b)=>a+(b||0),0);
    const fm=fireMeteo(d, T0); const fb=$('#wxFire');
    if (fb) fb.innerHTML=`<div class="${fm.cls}"><b>Riesgo meteorológico de incendio hoy: ${fm.lv}</b><br><small>${esc(fm.txt)} Cálculo orientativo de la app; el oficial es el de AEMET o IPMA.</small></div>`;
    box.innerHTML = `<div class="${rain3>10?'warnbox':'okbox'}">${rain3>10?`<b>Han caído ${rain3.toFixed(0)} mm en los últimos 3 días:</b> espera barro en pistas de tierra y vadeos más profundos.`:`Lluvia de los últimos 3 días: ${rain3.toFixed(1)} mm.`}</div>
      <div class="list">${d.time.slice(T0).map((t,i)=>`<div class="it"><b class="grow">${new Date(t+'T12:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric'})}</b><span>${Math.round(d.temperature_2m_min[i+T0])}–${Math.round(d.temperature_2m_max[i+T0])} °C · ${(d.precipitation_sum[i+T0]||0).toFixed(1)} mm · viento ${Math.round(d.wind_speed_10m_max[i+T0])} km/h</span></div>`).join('')}</div><small>Datos de Open-Meteo para el centro del mapa.</small>`;
  } catch { box.innerHTML='<small>No se puede consultar el tiempo ahora (sin conexión o bloqueado en la vista previa).</small>'; } }
function renderAvisos(){ const f=fireStatus();
  document.querySelector('.pane[data-p=avisos]').innerHTML = `<h2>Avisos</h2>
  <h3>Zona del mapa</h3><div id="rgn"></div>
  <h3>Fuego</h3><div id="wxFire"></div><div class="firebox"><b>${f.lvl==='alto'?'PROHIBIDO HACER FUEGO':'Fuego: solo en zonas habilitadas'}</b><br>${esc(f.short)}</div>
  <p>Hacer fuego en terreno forestal está prohibido casi siempre. En el mapa solo verás barbacoas y fogones habilitados (letra F). Aun así, cada comunidad publica cada día el nivel de riesgo y puede prohibirlo.</p>
  <div class="row"><a class="btn" style="display:grid;place-items:center" href="https://www.aemet.es/es/eltiempo/prediccion/incendios" target="_blank" rel="noopener">Riesgo de incendio (AEMET)</a><a class="btn" style="display:grid;place-items:center" href="https://www.ipma.pt/pt/riscoincendio/rcm.pt/" target="_blank" rel="noopener">Portugal (IPMA)</a></div>
  <small>Fechas orientativas: la época de peligro alto suele ir de junio a mediados de octubre y cada comunidad fija la suya.</small>
  <h3>Caza</h3><div class="warnbox">${esc(huntStatus())}</div>
  <p>Si ves carteles de “batida” o “montería en curso”, no entres en esa pista. Ve despacio, con luces encendidas, y respeta las indicaciones de los puestos.</p>
  <h3>Tiempo en la zona</h3><div id="wx"></div><button class="btn sm" id="wxBtn">Actualizar con el centro del mapa</button>
  <h3>Normativa de circulación</h3>
  <div class="card"><p><b>Cómo marca la app los caminos.</b> Solo pinta de <b>morado (prohibido)</b> cuando hay una prueba concreta sobre ese camino:</p>
  <ol><li>Señal de prohibido o privado puesta en el mapa (OpenStreetMap).</li>
  <li>Cadena, bolardo u otra barrera en el propio camino (si está en un cruce, solo amarillo, porque puede cerrar otro camino).</li>
  <li>Cortafuegos marcado como tal (Ley 43/2003 de Montes, art. 54 bis).</li>
  <li>Pistas sin autorización dentro de un parque nacional (Ley 30/2014).</li>
  <li>Pistas de tierra que van por una vía pecuaria clasificada del mapa oficial (cañadas, cordeles, veredas y coladas). Cruzarla sí se puede.</li></ol>
  <p>Pinta de <b>amarillo (a revisar)</b> lo que depende de cada pista: la regla general de la comunidad, caminos que solo van en parte por una vía pecuaria, o que lo parecen por el nombre, cancelas y pistas estrechas. Al planificar, la ruta evita el morado y puede pasar por el amarillo; al llegar, mira la señal.</p>
  <p>Estar en Red Natura o en un parque natural no cierra una pista por sí solo; la app lo indica como nota. Si pasas por una pista marcada y está abierta, pulsa en ella “La he pasado: está abierta” y queda guardado para siempre en tu móvil y en tus copias.</p></div>
  <h3>Vías pecuarias</h3>
  <div class="card"><p>En el mapa salen en <b style="color:${VPC}">marrón discontinuo</b> al acercarte. Por ellas pueden pasar el ganado, quien va andando, a caballo o en bici, y los vehículos agrícolas. Coches y motos necesitan una <b>autorización excepcional</b> de la comunidad (Ley 3/1995, art. 16). En Madrid está prohibido expresamente (Ley 8/1998, art. 43) y en Extremadura se piden por ruta y fecha (Decreto 65/2022).</p>
  <p><b>Dónde faltan datos:</b> el mapa oficial no trae vías de ${Object.values(VPNO).join(', ')}, y casi ninguna de Zamora. Ahí, que no salga ninguna no demuestra que no la haya. Portugal no está incluido.</p>
  <p><small>El trazado es orientativo y puede desviarse unos metros. <span id="vpSt"></span></small></p>
  <small>Fuentes: Red General de Vías Pecuarias 2024, © Ministerio para la Transición Ecológica y el Reto Demográfico. ©Junta de Castilla y León (datos gratuitos en www.jcyl.es, sin validez jurídica). Junta de Comunidades de Castilla-La Mancha (a título informativo).</small></div>
  <h3>Regla de cada comunidad</h3>
  <div class="list card">${Object.entries(CCAA).map(([k,r])=>`<div class="it"><div class="grow"><b>${esc(r.n)}</b> <span class="st ${r.d==='ok'?'ok':'soon'}">${r.d==='ok'?'Abiertas salvo señal':'A revisar: depende de la pista'}</span>${r.v?' <small>contrastada con el texto oficial</small>':' <small>sin contrastar con el boletín oficial</small>'}<br><small>${esc(r.why)}.${r.note?' '+esc(r.note[2])+'.':''}${r.group?' '+esc(r.group)+'.':''}${r.fireR?' '+esc(r.fireR[2])+'.':''} ${esc(r.law)}.</small></div></div>`).join('')}</div>
  <div class="warnbox"><b>Ayuntamientos, parques y cierres temporales.</b> Los ayuntamientos pueden cerrar sus caminos con una ordenanza y una señal, cada parque tiene su propio plan, y en verano las comunidades cierran pistas por riesgo de incendio. Hay más de 8.000 municipios y la app no puede conocerlos todos. <b>Si ves una señal de prohibido, una cadena o una barrera, manda la señal</b> aunque la app diga otra cosa. Puedes marcarlo con “Corregir esta pista”. La app es una ayuda y no sustituye al asesoramiento legal.</div>
  <div class="card"><small><b>Otras normas a tener en cuenta:</b> en Aragón, Castilla-La Mancha, La Rioja y otras comunidades los grupos grandes de vehículos o las pruebas necesitan autorización o aviso previo, y en Cataluña los grupos de más de 4 coches en espacios naturales. Hay que circular despacio (muchas comunidades fijan 20, 30 o 40 km/h en pistas), sin salir de la rodada y con el vehículo con ITV, seguro y matrícula. Las reglas se revisaron en diciembre de 2026 a partir de las leyes citadas y pueden cambiar.</small></div>
  <p>Modo actual: <b>${S.settings.legal==='evitar'?'Evitar caminos prohibidos al planificar':'Avisar de los caminos prohibidos'}</b>. Se cambia en Ajustes.</p>`;
  $('#wxBtn').onclick=()=>{ weather(); regionInfo(); }; weather(); regionInfo(); vpStatus(); }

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
  <h3>Combustible</h3><div class="card"><div class="row"><label class="f grow"><span>Depósito (litros)</span><input id="vTank" inputmode="decimal" value="${esc(v.tank||'')}"></label><label class="f grow"><span>Consumo en carretera (L/100 km)</span><input id="vCons" inputmode="decimal" value="${esc(v.cons||'')}"></label><label class="f grow"><span>Consumo en pista (L/100 km)</span><input id="vConsOff" inputmode="decimal" value="${esc(v.consOff||'')}" placeholder="${num(v.cons)?'Si no lo pones: '+(num(v.cons)*1.4).toFixed(1):''}"></label></div>
  ${num(v.tank)?`<label class="f"><span>Nivel ahora: <b id="vFuelN">${v.fuel==null?'sin indicar':Math.round(v.fuel)+' L'}</b></span><input type="range" id="vFuel" min="0" max="100" step="5" value="${v.fuel==null?0:Math.round(v.fuel/num(v.tank)*100)}"></label><button class="btn sm" id="vFull">Depósito lleno</button>`:''}
  <p><small>${fuelReady()?`Autonomía aproximada: ${Math.round(+v.fuel/num(v.cons)*100)} km por carretera o ${Math.round(+v.fuel/(num(v.consOff)||num(v.cons)*1.4)*100)} km por pista. Al guardar una salida se resta lo que has gastado.`:'Con estos datos, cada ruta te dirá si te llega el depósito.'}</small></p></div>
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
  if (t.id==='vTank'){ v.tank=t.value; if (v.fuel!=null) v.fuel=Math.min(+v.fuel, num(v.tank)); } if (t.id==='vCons') v.cons=t.value; if (t.id==='vConsOff') v.consOff=t.value; if (t.id==='vFuel') v.fuel=num(v.tank)*t.value/100;
  if (t.dataset.chk!=null) v.checks[t.dataset.chk]=t.checked;
  save(); renderVeh(); });
vp.addEventListener('input', e=>{ if (e.target.id==='vFuel') $('#vFuelN').textContent=Math.round(num(S.veh.tank)*e.target.value/100)+' L'; });
vp.addEventListener('click', async e=>{ const t=e.target.closest('button'); if (!t) return; const v=S.veh;
  if (t.id==='vFull'){ v.fuel=num(v.tank); save(); renderVeh(); return; }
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
function drawMates(){ mateLayer.clearLayers(); for (const m of S.mates){ const old=Date.now()-m.t>36e5, so=m.sos&&Date.now()-m.sos<3*36e5;
  mateLayer.addLayer(L.marker(m.p,{icon:L.divIcon({className:'',html:`<div class="mate${so?' sos':old?' old':''}">${esc(m.name)}${so?' · SOS':''}</div>`,iconSize:null, iconAnchor:[0,10]})}).bindPopup(`<b>${esc(m.name)}</b><br>${m.live?'Grupo en directo, ':''}posición ${esc(ago(m.t))}`)); } }
function renderGrupo(){ document.querySelector('.pane[data-p=grupo]').innerHTML = `<h2>Grupo</h2>
  <label class="f"><span>Tu nombre en el grupo</span><input id="gName" value="${esc(S.settings.name)}" placeholder="Ej. Manu"></label>
  <h3>Grupo en directo</h3>
  ${S.live.code?`<div class="card"><div class="row"><b class="grow">Código: ${esc(S.live.code)}</b>${liveBadge()}</div>
    <p><small>Pasa este código o el enlace solo a tu grupo o a tu familia: quien abra el enlace verá en el mapa dónde estáis, sin instalar nada. Las posiciones viajan cifradas con él: sin el código nadie puede leerlas. Necesita cobertura; sin ella se guarda la última posición conocida de cada uno.</small></p>
    <div class="row"><button class="btn pri" id="lvToggle">${S.live.on?'Dejar de compartir mi posición':'Compartir mi posición en directo'}</button><button class="btn" id="lvCopy">Copiar código</button><button class="btn" id="lvLink">Enlace para seguirme en vivo</button><button class="btn danger" id="lvLeave">${S.live.follow?'Dejar de seguir':'Salir del grupo'}</button></div>${S.live.prev?`<p><small>Estás siguiendo otro grupo con un enlace. Tu grupo (${esc(S.live.prev.code)}) sigue guardado.</small></p><button class="btn" id="lvBack">Volver a mi grupo</button>`:''}</div>`
  :`<p>Crea un grupo y pasa el código a tus compañeros, o únete con el código que te den. Veréis en el mapa dónde está cada uno y podréis mandaros rutas.</p><div class="row"><button class="btn pri" id="lvNew">Crear grupo</button><button class="btn" id="lvJoin">Unirme con un código</button></div>`}
  <h3>Compañeros</h3><div class="list card">${matesHtml()}</div>
  <button class="btn pri" style="background:#e03131;border-color:#e03131" id="gSos">SOS</button>
  <h3>Sin grupo en directo</h3><p>Manda tu posición por WhatsApp o Telegram. Quien la pegue aquí te verá en su mapa.</p>
  <div class="row"><button class="btn" id="gSend">Enviar mi posición</button><button class="btn" id="gAdd">Pegar posición de un compañero</button></div>
  <p><small>Para compartir una ruta: ábrela y pulsa “Enviar al grupo”, “Copiar código” o “Enviar a otra app (GPX)”.</small></p>`; }
const gp=document.querySelector('.pane[data-p=grupo]');
gp.addEventListener('change', e=>{ if (e.target.id==='gName'){ S.settings.name=e.target.value.trim(); save(); } });
gp.addEventListener('click', async e=>{ const t=e.target.closest('button'); if (!t) return;
  if (t.id==='gSos') return sos();
  if (t.id==='lvNew' || t.id==='lvJoin'){ if (!S.settings.name){ const n=await modal('<h3>¿Cómo te llamas?</h3><label class="f"><span>Nombre que verán los demás</span><input id="nm"></label>', [['Cancelar',null],['Seguir',1,'pri']]); if (!n || !n.f.nm.trim()) return; S.settings.name=n.f.nm.trim(); }
    let code=newCode();
    if (t.id==='lvJoin'){ const x=await modal('<h3>Unirme a un grupo</h3><label class="f"><span>Código del grupo</span><input id="gc" placeholder="XXXX-XXXX-XXXX" autocapitalize="characters"></label>', [['Cancelar',null],['Unirme',1,'pri']]); if (!x || x.f.gc.trim().length<8) return; code=x.f.gc.trim().toUpperCase(); }
    liveStop(); S.live={id:S.live.id, code, on:true}; save(); renderGrupo(); await liveStart(); renderGrupo(); if (t.id==='lvNew') copyText(code); return; }
  if (t.id==='lvToggle'){ S.live.on=!S.live.on; save(); if (S.live.on) await liveStart(); else if (!sosOn()) await liveWipe(); renderGrupo(); return; }
  if (t.id==='lvCopy') return copyText(S.live.code);
  if (t.id==='lvLink'){ const url=location.origin+location.pathname+'?seguir='+encodeURIComponent(S.live.code);
    const txt=`Sígueme en directo en Rutas 4x4: ${url}`; try { if (navigator.share){ await navigator.share({text:txt}); return; } } catch {} return copyText(txt); }
  if (t.id==='lvBack' || (t.id==='lvLeave' && S.live.prev)){ const p=S.live.prev; await liveWipe(); liveStop(); S.mates=S.mates.filter(m=>!m.live); S.live={id:S.live.id, code:p.code, on:p.on}; save(); drawMates(); renderGrupo(); await liveStart(); renderGrupo(); toast('Has vuelto a tu grupo', 3000, true); return; }
  if (t.id==='lvLeave'){ S.sosAt=0; await liveWipe(); liveStop(); S.live={id:S.live.id, code:'', on:false}; S.mates=S.mates.filter(m=>!m.live); save(); drawMates(); liveSet('off'); renderGrupo(); return; }
  if (t.id==='gSend'){ if (Date.now()-(S.lastPos?.t||0)>60000){ toast('Buscando tu posición actual…', 20000, true); await freshPos(); $('#toast').hidden=true; } const l=S.lastPos; if (!l) return toast('No encuentro tu posición. Prueba al aire libre.', 4000, true);
    const p=l.p, src='GPS '+posAge(l); const name=S.settings.name||'Yo'; const code=`R4X4POS:${name};${p[0].toFixed(5)};${p[1].toFixed(5)};${l.t}`;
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
function renderAjustes(){ setTimeout(swStatus,0); setTimeout(offQuota,0); const st=S.settings;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  document.querySelector('.pane[data-p=ajustes]').innerHTML = `<h2>Ajustes</h2>
  <h3>Caminos con prohibición</h3><div class="seg" id="sLegal"><button data-v="avisar" class="${st.legal==='avisar'?'on':''}">Avisar</button><button data-v="evitar" class="${st.legal==='evitar'?'on':''}">Evitar al planificar</button></div>
  <h3>Dificultad máxima para planificar</h3><div class="seg" id="sMax">${LV.map((l,i)=>`<button data-v="${i}" class="${st.maxLv===i?'on':''}">${l.n}</button>`).join('')}</div>
  <label class="chk"><input type="checkbox" id="sTracks" ${st.preferTracks?'checked':''}>Preferir pistas antes que asfalto</label>
  <h3>Navegación</h3><label class="chk"><input type="checkbox" id="sDrive" ${st.drive?'checked':''}>Modo conducción: botones grandes y pantalla siempre encendida</label>
  <h3>Caminos en el mapa mientras conduces</h3><div class="seg" id="sNet">${[['fino','Finos'],['nada','Ocultos'],['normal','Normales']].map(([k,n])=>`<button data-v="${k}" class="${(st.navNet||'fino')===k?'on':''}">${n}</button>`).join('')}</div><small>«Finos» deja ver el camino real en el satélite o en el mapa. Los prohibidos se siguen viendo en morado.</small>
  <h3>Avisos mientras conduces</h3>
  <label class="chk"><input type="checkbox" id="sVoice" ${st.voice?'checked':''}>Avisos por voz</label>
  <label class="chk"><input type="checkbox" id="sVib" ${st.vibrate!==false?'checked':''}>Vibración (en iPhone el navegador no deja vibrar: solo suena la voz)</label>
  <label class="chk"><input type="checkbox" id="sProx" ${st.prox!==false?'checked':''}>Avisarme al acercarme a caminos prohibidos, barreras y espacios protegidos, aunque no siga ninguna ruta</label>
  <label class="chk"><input type="checkbox" id="sCrash" ${st.crash?'checked':''}>Detectar golpe o vuelco mientras grabas</label><small>Hace una cuenta atrás de 60 segundos y, si no respondes, avisa a tu grupo en directo con tu posición. Necesita un grupo creado, cobertura y la app abierta con el móvil fijo en el soporte. No puede llamar al 112 ni mandar un SMS por sí sola, y puede fallar: no dependas solo de ella.</small>
  <div class="row"><button class="btn" id="sTest">Probar aviso</button></div>
  <h3>Puntos de interés en el mapa</h3><div class="card">${Object.entries(PT).filter(([k])=>k!=='mio').map(([k,p])=>`<label class="chk"><input type="checkbox" data-poi="${k}" ${st.poi[k]?'checked':''}><span class="poi" style="background:${p.c};display:inline-block">${p.l}</span>${esc(p.n)}</label>`).join('')}<small>Mantén pulsado el mapa (o clic derecho) para añadir un punto propio.</small></div>
  <h3>Mapas sin conexión</h3>
  <p id="swSt"><small>Comprobando el modo sin conexión…</small></p>
  <div class="row"><button class="btn pri" id="oGo">Descargar una zona</button>${S.offAreas.length||S.offlineTiles?'<button class="btn danger" id="oClear">Borrar todos los mapas</button>':''}</div>
  ${offListHtml()}
  ${zoneListHtml()}
  <small id="oQuota"></small>
  <h3>Versión</h3><p>Tienes la versión <b>${VERSION}</b>. La app se actualiza sola cuando hay conexión y no estás navegando ni grabando.</p>
  <h3>Instalar la app en el móvil</h3>
  <div class="card">${standalone?'<b>La app está instalada.</b> Funciona sin conexión con lo que hayas descargado.':`${isPreview?'<p><b>Ahora estás en la vista previa de Claude</b>, donde el GPS, el mapa de fondo y las descargas están bloqueados.</p>':''}<p>Abre la dirección donde esté publicada la app en Chrome (Android) o Safari (iPhone) y elige <b>Añadir a pantalla de inicio</b>. Desde ahí funciona como una app, con GPS y sin conexión.</p>`}</div>
  <h3>Copia de seguridad</h3><p><small>Rutas, vehículo y puntos se guardan en este dispositivo. Haz copia de vez en cuando.</small></p>
  <div class="row"><button class="btn" id="bkOut">Guardar copia (con fotos)</button><button class="btn" id="bkIn">Restaurar copia</button></div>
  <small>Incluye rutas, diario con fotos, vehículo, puntos y las pistas que has corregido. Guárdala fuera del móvil (Drive, correo…): si borras los datos del navegador, se pierde lo que no esté en una copia.</small>
  <p><small>Datos de pistas, normativa y puntos: © colaboradores de OpenStreetMap (ODbL). Pueden estar incompletos o desactualizados.</small></p>`; }
function zoneListHtml(){ const used=new Set((S.offAreas||[]).flatMap(a=>a.zoneIds||[])), l=S.zones.filter(z=>!used.has(z.id)); if (!l.length) return '';
  return `<h3>Pistas cargadas</h3><div class="list card">${l.map(z=>{ const b=z.bbox.split(',').map(Number); return `<div class="it"><div class="grow"><b>${esc(z.name)}</b><br><small>${esc(z.date)} · ${((b[3]-b[1])*85).toFixed(0)} × ${((b[2]-b[0])*111).toFixed(0)} km, cerca de ${((b[0]+b[2])/2).toFixed(2)}, ${((b[1]+b[3])/2).toFixed(2)}${z.v3?'':' · versión antigua: vuelve a cargarla'}</small></div><button class="btn sm danger" data-zdel="${esc(z.id)}">Borrar</button></div>`; }).join('')}</div>`; }
async function swStatus(){ const e=document.getElementById('swSt'); if(!e) return; let ok=false; try { ok=!!(await navigator.serviceWorker?.getRegistration())?.active; } catch {}
  e.innerHTML = ok ? '<span class="st ok">Modo sin conexión activo</span> La app abre aunque no tengas cobertura.' : '<span class="st soon">Modo sin conexión no activo</span> <small>Abre la app instalada desde la pantalla de inicio con conexión una vez para activarlo.</small>'; }
const ap=document.querySelector('.pane[data-p=ajustes]');
ap.addEventListener('click', async e=>{ const t=e.target.closest('button'); if (!t) return; const st=S.settings;
  if (t.parentElement.id==='sLegal'){ st.legal=t.dataset.v; save(); renderAjustes(); updChips(); refreshActive(); }
  if (t.parentElement.id==='sMax'){ st.maxLv=+t.dataset.v; save(); renderAjustes(); refreshActive(); }
  if (t.parentElement.id==='sNet'){ st.navNet=t.dataset.v; save(); renderAjustes(); }
  if (t.dataset.zdel){ await zoneDelete(t.dataset.zdel); renderAjustes(); return; }
  if (t.id==='oGo') return offOpen();
  if (t.id==='sTest'){ buzz('ban'); speak('Así suenan los avisos. A 150 metros, cruce con un camino prohibido a vehículos.', true); if (S.settings.vibrate!==false && !navigator.vibrate) toast('Este navegador no permite vibrar', 2500, true); return; }
  if (t.id==='oClear'){ const ok=await modal('<p>¿Borrar todos los mapas descargados? Las pistas y la normativa de tus zonas se mantienen.</p>', [['Cancelar',null],['Borrar',1,'pri']]); if (!ok) return;
    try { await caches.delete('r4x4-tiles'); } catch {} S.offlineTiles=0; S.offAreas=[]; save(); renderAjustes(); offDraw(); toast('Mapas borrados'); }
  if (t.dataset.offgo) return offGo(t.dataset.offgo);
  if (t.dataset.offup) return offUpdate(t.dataset.offup);
  if (t.dataset.offdel) return offDelete(t.dataset.offdel);
  if (t.id==='bkOut') return backupOut();
  if (t.id==='bkIn') return backupIn(); });
const blobToUrl = b => new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.onerror=()=>r(null); fr.readAsDataURL(b); });
async function backupOut(){ const photos={};
  for (const tr of S.trips||[]) for (const pid of tr.photos||[]){ try { const b=await idb.get(pid); if (b) photos[pid]=await blobToUrl(b); } catch {} }
  await shareFile('rutas4x4-copia-'+today()+'.json', JSON.stringify({r4x4backup:2, date:new Date().toISOString(), S, photos}), 'application/json'); }
async function backupIn(){
  const x=await modal('<h3>Restaurar copia</h3><p><small>Sustituye todo lo guardado en este dispositivo.</small></p><label class="f"><span>Archivo de copia (.json)</span><input type="file" id="bkF" accept=".json,application/json,text/plain"></label><label class="f"><span>O pega una copia antigua en texto</span><textarea id="bk"></textarea></label>', [['Cancelar',null],['Restaurar',1,'pri']]);
  if (!x) return; let txt=(x.f.bk||'').trim(); const f=$('#bkF')?.files?.[0];
  try { if (f) txt=await f.text(); let data;
    if (/^R4X4BK:/.test(txt) || !/^\s*\{/.test(txt)) data={S:JSON.parse(decodeURIComponent(escape(atob(txt.replace(/^R4X4BK:/,''))))), photos:{}};
    else { data=JSON.parse(txt); if (!data.r4x4backup) data={S:data, photos:{}}; }
    if (!data.S || typeof data.S!=='object' || !data.S.settings) throw 0;
    for (const [pid,u] of Object.entries(data.photos||{})){ try { await idb.put(pid, await (await fetch(u)).blob()); } catch {} }
    S=data.S; saveNow(); location.reload(); } catch { toast('La copia no es válida', 3500, true); } }
ap.addEventListener('change', e=>{ const t=e.target, st=S.settings;
  if (t.id==='sTracks'){ st.preferTracks=t.checked; save(); refreshActive(); }
  if (t.id==='sDrive'){ st.drive=t.checked; save(); document.body.classList.toggle('drive', st.drive); }
  if (t.id==='sVib'){ st.vibrate=t.checked; save(); if (t.checked) buzz('info'); }
  if (t.id==='sProx'){ st.prox=t.checked; save(); }
  if (t.id==='sCrash'){ st.crash=t.checked; save(); if (st.crash) crashStart().then(ok=>{ if (ok){ if (!NV.on) crashStop(); toast(S.live.code?'Detección activada para tus próximas salidas':'Detección activada. Crea un grupo en la pestaña Grupo para que pueda avisar a alguien.', 6000, true); } else { st.crash=false; save(); renderAjustes(); toast('Este móvil no da permiso al sensor de movimiento', 5000, true); } }); }
  if (t.id==='sVoice'){ st.voice=t.checked; save(); $('#hVoice').classList.toggle('on', st.voice); if (st.voice) speak('Avisos por voz activados'); }
  if (t.dataset.poi){ st.poi[t.dataset.poi]=t.checked?1:0; save(); drawPois(); } });

/* ---------- Capas ---------- */
$('#fabLayers').onclick=async()=>{ const x=await modal(`<h3>Tipo de mapa</h3><div class="basepick">${BASEUI.map(([k,n,d,c])=>`<button type="button" data-base="${k}" class="${S.settings.base===k?'on':''}"><i style="background:${c}"></i><b>${n}</b><small>${d}</small></button>`).join('')}</div>
  <h3>Mostrar</h3><div class="layers"><label><input type="checkbox" id="lyNet" ${map.hasLayer(netLayer)?'checked':''}>Pistas cargadas por dificultad</label><label><input type="checkbox" id="lyVp" ${S.settings.vp!==false?'checked':''}>Vías pecuarias (marrón, acércate para verlas)</label><label><input type="checkbox" id="lyArea" ${map.hasLayer(areaLayer)?'checked':''}>Espacios protegidos</label><label><input type="checkbox" id="lyNames" ${S.settings.names!==false?'checked':''}>Nombres de pueblos y zonas</label><label><input type="checkbox" id="lyPoi" ${map.hasLayer(poiLayer)?'checked':''}>Puntos de interés</label></div>`, [['Cerrar',1,'pri']]);
  if (!x) return;
  [[netLayer,'lyNet'],[areaLayer,'lyArea'],[poiLayer,'lyPoi'],[fordLayer,'lyNet']].forEach(([l,id])=>{ if (x.f[id]) l.addTo(map); else map.removeLayer(l); });
  S.settings.vp=!!x.f.lyVp; S.settings.names=!!x.f.lyNames; save(); drawVp(); drawNames(); };
$('#mBody').addEventListener('click', e=>{ const b=e.target.closest('[data-base]'); if (!b) return; OFF.prevBase=null; setBase(b.dataset.base);
  b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on', x===b)); toast('Mapa: '+BASEUI.find(z=>z[0]===b.dataset.base)[1], 1800, true); });
$('#fabLoad').onclick=()=>{ if ($('#fabLoad').classList.contains('far')) return toast('Acerca el mapa a la zona donde vas (unos 40 × 40 km) y vuelve a pulsar', 3500, true); loadZone(); };
function loadUpd(){ const b=map.getBounds(), big=(b.getNorth()-b.getSouth())*(b.getEast()-b.getWest())>0.3, f=$('#fabLoad'); if (f.disabled) return;
  document.body.classList.toggle('far', big); f.classList.toggle('far', big); f.textContent = big ? 'Acércate para cargar pistas' : 'Cargar pistas aquí'; }
map.on('moveend', loadUpd); loadUpd();
$('#legalChip').onclick=async()=>{ const ev=S.settings.legal==='evitar';
  const x=await modal(`<h3>Caminos con prohibición</h3><p>Los caminos en <b style="color:${BAN}">morado</b> tienen prueba de prohibición (señal, barrera, cortafuegos, parque nacional o vía pecuaria oficial). Los <b>amarillos</b> están «a revisar»: depende de la señal de cada pista.</p>
    <p><b>Evitar:</b> al planificar, las rutas no pasan por caminos morados.<br><b>Solo avisar:</b> pueden pasar, pero te aviso en el mapa y por voz.</p>`, [['Cerrar',null],[ev?'Cambiar a solo avisar':'Cambiar a evitar',1,'pri']]);
  if (!x) return; S.settings.legal=ev?'avisar':'evitar'; save(); updChips(); refreshActive(); toast(ev?'Ahora solo te aviso de los prohibidos':'Ahora las rutas evitan los prohibidos', 2500, true); };

/* ---------- Lugares: índice de pueblos, sierras, parques, embalses y picos (carpeta lugares/) ---------- */
const LUGV='1'; // súbelo al renovar los datos con tools/lugares.py
const LK={R:['Comunidad','#5f3dc4'],D:['Provincia','#5f3dc4'],M:['Comarca','#5f3dc4'],Z:['Sierra','#7a4b1e'],W:['Valle','#5c7a1e'],P:['Espacio protegido','#2b8a3e'],I:['Isla o península','#0c8599'],E:['Embalse o lago','#1c7ed6'],
  C:['Ciudad','#c2255c'],T:['Villa','#c2255c'],V:['Pueblo','#c2255c'],H:['Aldea','#a8577a'],N:['Barrio o pedanía','#a8577a'],K:['Pico','#7a4b1e'],O:['Puerto o collado','#7a4b1e'],B:['Playa','#d19a00'],A:['Camping','#2b8a3e'],
  S:['Ermita o iglesia','#7048e8'],F:['Castillo o torre','#7048e8'],J:['Cortijo, finca o casa','#a35f00'],G:['Gasolinera','#1f1a15'],Y:['Mirador','#c2255c'],U:['Fuente o manantial','#1c7ed6'],X:['Cascada','#1c7ed6'],L:['Cueva','#6b6259'],Q:['Río','#1c7ed6']};
const LCAT=[['','Todo',''],['p','Pueblos','CTVHN'],['z','Sierras y zonas','RDMZWPI'],['e','Embalses','E'],['k','Picos y puertos','KO'],['s','Ermitas y castillos','SF'],['j','Cortijos y fincas','J'],['g','Gasolineras','G'],['u','Fuentes y miradores','UYXLQ'],['a','Camping y playa','AB']];
const LWORD={pueblo:'CTV',ciudad:'C',villa:'T',aldea:'H',pedania:'NH',barrio:'N',urbanizacion:'N',embalse:'E',pantano:'E',presa:'E',lago:'E',laguna:'E',pico:'K',monte:'K',cumbre:'K',cima:'K',puerto:'O',collado:'O',camping:'A',playa:'B',sierra:'Z',serra:'Z',parque:'P',valle:'W',isla:'I',comarca:'M',provincia:'D',comunidad:'R',ermita:'S',iglesia:'S',santuario:'S',monasterio:'S',convento:'S',capilla:'S',castillo:'F',torre:'F',cortijo:'J',finca:'J',caserio:'J',masia:'J',molino:'J',venta:'J',gasolinera:'G',mirador:'Y',fuente:'U',manantial:'U',cascada:'X',cueva:'L',rio:'Q'};
const LSTOP=new Set('de del la las el los y en a al da do das dos o os e i d l'.split(' '));
const LPROV={'Vizcaya':'bizkaia','Guipúzcoa':'gipuzkoa','Álava':'araba','Cataluña':'catalunya','País Vasco':'euskadi','Baleares':'balears mallorca menorca ibiza','A Coruña':'la coruna','Ourense':'orense','Girona':'gerona','Lleida':'lerida','Castilla y León':'castilla leon','Navarra':'nafarroa'};
const LUG={p:[], base:null, mas:null, sitios:null, words:null};
const lugBanks = () => [LUG.base, LUG.mas, LUG.sitios];
const lnorm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
async function lugText(f){ const u=new URL('lugares/'+f+'?d='+LUGV, location.href).href, c=await cacheOpen('r4x4-lug'); let r=null; try { r=await c?.match(u); } catch {}
  if (!r){ r=await fetch(u); if (!r.ok) throw new Error(r.status); try { await c?.put(u, r.clone()); for (const q of await c?.keys()||[]) if (!q.url.endsWith('?d='+LUGV)) await c.delete(q); } catch {} }
  return r.text(); }
async function lugBank(f){ const rows=(await lugText(f)).split('\n'), n=rows.length, B={rows, norm:new Array(n), k:new Array(n), p:new Uint8Array(n), pv:new Map(), y:new Float32Array(n), x:new Float32Array(n)};
  for (let i=0;i<n;i++){ const c=rows[i].split('\t'); B.norm[i]=' '+(c[0].includes('/')?c[0].split('/').map(lnorm).join(' | '):lnorm(c[0]))+(c[1]?' | '+c[1].split('|').map(lnorm).join(' | '):'')+' '; B.k[i]=c[2];
    const v=c[3]; if (v.includes(',')) B.pv.set(i, v.split(',').map(Number)); B.p[i]=v===''?255:parseInt(v,10); B.y[i]=c[4]/1e4; B.x[i]=c[5]/1e4;
    if (i%6000===5999) await new Promise(r=>setTimeout(r)); } // a trozos, para no congelar el mapa
  return B; }
function lugLoad(part){ return LUG[part+'P'] ||= (async()=>{ if (!LUG.p.length) LUG.p=JSON.parse(await lugText('index.json')).p; LUG[part]=await lugBank(part+'.txt'); LUG.words=null; return LUG[part]; })().catch(()=>{ LUG[part+'P']=null; return null; }); }
const lugAll = () => lugLoad('base').then(()=>lugLoad('mas')).then(()=>lugLoad('sitios'));
function lugAt(B, i){ const c=B.rows[i].split('\t'), k=c[2], o={n:c[0], a:(c[1]||'').split('|').filter(Boolean), k, p:c[3]?c[3].split(',').map(j=>LUG.p[+j]):[], c:[c[4]/1e4, c[5]/1e4]};
  if (c[6]){ if (c[6].includes(',')){ const b=c[6].split(',').map(v=>v/1000); o.bb=[[b[0],b[1]],[b[2],b[3]]]; } else if (k==='K'||k==='O') o.ele=+c[6]; else o.pop=+c[6]; } return o; }
const bbKm = b => Math.max((b[1][0]-b[0][0])*111, (b[1][1]-b[0][1])*85);
function lugWhere(o){ const pr=o.p.map(x=>x[0]); if (!pr.length) return ''; const reg=o.p[0][1]; return pr.join(' y ')+(o.p.length<2 && reg!==pr[0]?', '+reg:''); }
const nf = n => Math.round(n).toLocaleString('es-ES');
// «40.12, -3.45», «40,12 -3,45», 40°7'12"N 3°27'W o un enlace de Google Maps
function parseCoords(s){ let m=s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/[?&](?:q|ll|query|destination|mlat)=(-?\d+\.\d+)(?:,|%2C|&mlon=)\s*(-?\d+\.\d+)/i); let y,x;
  if (m) [y,x]=[+m[1],+m[2]];
  else if ((m=s.match(/^\s*\(?(-?\d{1,2}(?:[.,]\d+)?)\s*°?\s*([NS])?\s*[,; ]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([EWO])?\)?\s*$/i)) && /\d[.,]\d/.test(s)){ y=+m[1].replace(',','.')*(/s/i.test(m[2]||'')?-1:1); x=+m[3].replace(',','.')*(/[wo]/i.test(m[4]||'')?-1:1); }
  else { const g=[...s.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:["″”]|''))?\s*([NSEWO])/gi)]; if (g.length!==2) return null;
    const v=q=>(+q[1]+q[2]/60+(q[3]||'0').replace(',','.')/3600)*(/[swo]/i.test(q[4])?-1:1); [y,x]=/[ns]/i.test(g[0][4])?[v(g[0]),v(g[1])]:[v(g[1]),v(g[0])]; }
  return Math.abs(y)<=90 && Math.abs(x)<=180 ? [y,x] : null; }
const lugHere = () => { const c=map.getCenter(); return map.getZoom()>=9 ? [c.lat,c.lng] : S.lastPos?.p || null; };
/* Busca en los dos índices. Cada palabra tiene que estar en el nombre o ser la provincia, la comunidad o el tipo («embalse», «pico»…).
   toks: [[formas de la palabra 1], [formas de la palabra 2]…] */
function lugScan(q, toks, cat, max){ const here=lugHere(), kinds=LCAT.find(c=>c[0]===cat)?.[2]||'', core=toks.map(t=>t[0]).join(' '), out=[], soloK=toks.map(t=>LWORD[t[0]]||LWORD[t[0].replace(/e?s$/,'')]||LWORD[t[0].replace(/s$/,'')]||'').join('');
  const cerca = here && toks.length<2 && soloK && /[GUYXLSFJQ]/.test(soloK) ? soloK : ''; // «gasolinera» o «fuentes» a secas: las más cercanas
  const PV=LUG.p.map(p=>' '+[...new Set([p[0],p[1],LPROV[p[0]]||'',LPROV[p[1]]||''].map(lnorm))].join(' ')+' ');
  const T=toks.map(alts=>({a:alts.map(a=>' '+a), p:new Set(PV.flatMap((v,i)=>alts.some(a=>a.length>2 && v.includes(' '+a))?[i]:[])), k:LWORD[alts[0]]||LWORD[alts[0].replace(/e?s$/,'')]||LWORD[alts[0].replace(/s$/,'')]||''}));
  for (const B of lugBanks()) if (B) row: for (let i=0;i<B.rows.length;i++){ const k=B.k[i]; if (kinds && !kinds.includes(k)) continue; const s=B.norm[i]; let inName=0;
    if (cerca && B===LUG.sitios && (Math.abs(B.y[i]-here[0])>1 || Math.abs(B.x[i]-here[1])>1.3)) continue; // solo lo de alrededor
    for (const t of T){ let hit=false; for (const a of t.a) if (s.includes(a)){ hit=true; break; }
      if (hit){ inName++; continue; } if (t.k.includes(k)) continue; const pv=B.pv.get(i); if (pv ? pv.some(p=>t.p.has(p)) : t.p.has(B.p[i])) continue; continue row; }
    let sc=0; if (inName){ const names=s.split('|').map(x=>x.trim()); let best=0;
      const hit=T.filter(t=>t.a.some(a=>s.includes(a))), inn=hit.map(t=>t.a[0].trim()).join(' '), soloTipo=hit.length<T.length && hit.every(t=>t.k); // «picos soria»: «picos» es el tipo, no un nombre
      for (const n of names){ const nc=n.split(' ').filter(w=>!LSTOP.has(w)).join(' ')||n; const v = n===q?1000 : nc===core||nc===inn?(soloTipo?500:930) : LWORD[nc.split(' ')[0]] && nc.slice(nc.indexOf(' ')+1)===inn?850 : n.startsWith(q+' ')?760 : nc.startsWith(inn+' ')?720 : n.startsWith(q)||nc.startsWith(inn)?640 : (' '+n+' ').includes(' '+q+' ')?560 : 400; if (v>best) best=v; }
      sc=best; if (inName<T.length) sc-=40; } else if (!T.some(t=>t.k.includes(k))) continue; // solo la provincia: ya sale ella misma
    else if (T.length>1) sc=520;
    if (cerca && !inName && 'SFJ'.includes(k)) continue;
    const o=lugAt(B,i); const big=o.bb?Math.min(90,bbKm(o.bb)*1.5):0;
    sc+={R:330,D:320,M:230,Z:130,W:100,P:150,I:130,E:90,C:300,T:240,V:180,H:60,N:35,K:40,O:40,B:30,A:60,S:70,F:80,J:30,G:50,Y:40,U:20,X:45,L:20,Q:60}[k]+big+(o.pop?Math.log10(o.pop+1)*25:0)+(o.ele?o.ele/40:0);
    if (k==='P' && /^(parque|parc)/i.test(o.n)) sc+=40;
    if (here){ const dx=(o.c[1]-here[1])*85, dy=(o.c[0]-here[0])*111; sc+=(inName?140:260)*Math.exp(-Math.sqrt(dx*dx+dy*dy)/60); }
    if (cerca && cerca.includes(k) && (inName || !'SFJ'.includes(k))) sc=3000-dist(here,o.c)/1000;
    out.push([sc,o]); }
  return out.sort((a,b)=>b[0]-a[0]).slice(0,max).map(x=>x[1]); }
// Erratas: letras que suenan igual (b/v, h, ll/y, c/z/s, g/j) y una o dos letras cambiadas
const lfold = w => w.replace(/h/g,'').replace(/v/g,'b').replace(/ll/g,'y').replace(/qu/g,'k').replace(/c(?=[ei])|z/g,'s').replace(/c/g,'k').replace(/g(?=[ei])/g,'j').replace(/x/g,'s').replace(/(.)\1/g,'$1');
function lev(a, b, max){ if (Math.abs(a.length-b.length)>max) return 99; let p=[...Array(b.length+1).keys()], pp=null;
  for (let i=1;i<=a.length;i++){ const c=[i]; let lo=i; for (let j=1;j<=b.length;j++){ let v=Math.min(p[j]+1, c[j-1]+1, p[j-1]+(a[i-1]===b[j-1]?0:1)); if (pp && a[i-1]===b[j-2] && a[i-2]===b[j-1]) v=Math.min(v, pp[j-2]+1); c.push(v); if (v<lo) lo=v; } if (lo>max) return 99; pp=p; p=c; }
  return p[b.length]; }
function lugFuzzy(tok){ if (tok.length<4) return []; if (!LUG.words){ const m=new Map(); for (const B of lugBanks()) if (B) for (const s of B.norm) for (const w of s.split(' ')) if (w.length>2) m.set(w,(m.get(w)||0)+1); LUG.words=[...m.keys()].map(w=>[w,lfold(w),m.get(w)]); }
  const f=lfold(tok), max=tok.length>=7?2:1, o=[]; for (const [w,g,n] of LUG.words){ if (Math.abs(g.length-f.length)>max) continue; const d=g===f?0:lev(f,g,max); if (d<=max) o.push([d+(w[0]===tok[0]?0:.4)-Math.min(.3,n/100), w]); }
  o.sort((a,b)=>a[0]-b[0]); return o.filter(x=>x[0]<=o[0][0]+.8).slice(0,8).map(x=>x[1]); }
// La misma palabra en gallego, catalán y portugués, y al revés
const LSIN=[['valle','vall','val','vale'],['sierra','serra'],['pico','pic','puig'],['parque','parc'],['puerto','port','porto'],['embalse','embassament','encoro','albufeira','pantano'],['playa','praia','platja'],['isla','illa','ilha'],['san','sant','sao'],['fuente','font','fonte'],['castillo','castell','castelo'],['villa','vila'],['monte','mont']];
const lsyn = w => { const g=LSIN.find(g=>g.includes(w)); return g ? [w, ...g.filter(x=>x!==w)] : [w]; };
function lugSearch(text, cat='', max=40){ const q=lnorm(text); if (!q) return {r:[]}; let w=q.split(' '); const m=w.filter(x=>!LSTOP.has(x)); if (m.length) w=m;
  let r=lugScan(q, w.map(lsyn), cat, max);
  // «aldea nueva» también es «Aldeanueva»: se prueba a juntar cada pareja de palabras
  if (w.length>1 && w.length<6) for (let i=0;i<w.length-1;i++){ const v=[...w.slice(0,i), w[i]+w[i+1], ...w.slice(i+2)], j=lugScan(v.join(' '), v.map(lsyn), cat, 8);
    if (j.length){ const top=r[0]&&(' '+lnorm(r[0].n)+' ').includes(' '+w.join(' ')); r = top ? [...r, ...j] : [...j, ...r]; } }
  const uniq=l=>[...new Map(l.map(o=>[o.n+o.c, o])).values()].slice(0,max);
  // pocos resultados y ninguno con la palabra entera: puede ser una errata («moratala» → Moratalla, no solo Moratalaz)
  if (r.length && (r.length>14 || q.length<5 || r.some(o=>(' '+lnorm(o.n+' '+o.a.join(' '))+' ').includes(' '+w.at(-1)+' ')))) return {r:uniq(r)};
  const alts=w.map(x=>{ const ok=!r.length && lugScan(x,[[x]],'',1).length; return ok ? [x] : lugFuzzy(x); }); if (alts.some(a=>!a.length)) return {r:uniq(r)};
  const f=lugScan(alts.map(a=>a[0]).join(' '), alts, cat, max); const alto=f.filter(o=>'CTVRDMZP'.includes(o.k)).slice(0,3); return {r:uniq([...alto, ...r, ...f]), fuzzy:true}; }

/* ---------- Buscador ---------- */
const FND={cat:'', res:[], t:0, net:null, seq:0};
S.recent = S.recent || [];
const fRow = (o, i) => { const d=o.d!=null?o.d:!o.c?null:(h=>h?dist(h,o.c):null)(S.lastPos?.p||(map.getZoom()>=9?lugHere():null)), [kn,col]=o.kn||LK[o.k]||['Lugar','#1f63d6'];
  const ex=[kn, lugWhere(o), o.ele?nf(o.ele)+' m':'', o.sub||''].filter(Boolean).join(' · ');
  return `<button class="fres" data-fi="${i}"><i style="background:${col}"></i><span><b>${esc(o.n)}</b>${o.a?.length?` <em>${esc(o.a[0])}</em>`:''}<small>${esc(ex)}</small></span>${d!=null&&d<4e6?`<u>${fmtKm(d)}</u>`:''}</button>`; };
function fPaint(sections){ FND.res=[]; $('#fList').innerHTML=sections.filter(s=>s && (s.items?.length||s.html)).map(s=>(s.t?`<h3>${s.t}</h3>`:'')+(s.html||'')+(s.items||[]).map(o=>fRow(o, FND.res.push(o)-1)).join('')).join(''); }
// Lo que ya está en tu mapa: tus puntos y rutas, y las pistas y puntos cargados
function fMine(q){ const n=lnorm(q), o=[], hit=s=>s && (' '+lnorm(s)).includes(' '+n); if (n.length<2) return o;
  for (const p of S.pois) if (hit(p.t.name)) o.push({n:p.t.name, c:p.p, kn:['Mi punto','#1f63d6'], p:[]});
  for (const r of S.routes) if (hit(r.name) && r.geom?.length) o.push({n:r.name, c:r.geom[0], kn:['Mi ruta','#1f63d6'], p:[], route:r.id, sub:fmtKm(r.stats?.total||0)});
  const seen=new Set(); for (const w of NET.ways.values()){ const nm=w.c.name; if (w.c.asph || !hit(nm) || seen.has(nm)) continue; seen.add(nm); o.push({n:nm, c:w.g[w.g.length>>1], kn:['Pista cargada', w.c.legal.s==='no'?BAN:w.c.lv<0?UNK:LV[w.c.lv].c], p:[], way:w.id}); if (seen.size>=5) break; }
  let k=0; for (const p of NET.pois) if (hit(p.t.name) && k++<5) o.push({n:p.t.name, c:p.p, kn:[PT[p.k].n,PT[p.k].c], p:[]});
  return o.slice(0,8); }
function fRender(){ const q=$('#fQ').value.trim(); $('#fX').hidden=!q; document.querySelectorAll('#fCats button').forEach(b=>b.classList.toggle('on', b.dataset.c===FND.cat)); const seq=++FND.seq; FND.last=q;
  const wait = LUG.base&&LUG.mas&&LUG.sitios ? '' : LUG.basePend ? '<p class="fnote">Preparando la lista de lugares…</p>' : LUG.base ? '<p class="fnote">Aún no están todos los lugares (aldeas, picos, ermitas…): se descargan una vez, con conexión.</p>' : '<p class="fnote">La lista de lugares se descarga la primera vez que abres la app con conexión.</p>';
  if (!q){ const regs=LUG.base?LUG.base.k.flatMap((k,i)=>k==='R'?[lugAt(LUG.base,i)]:[]).sort((a,b)=>a.n.localeCompare(b.n,'es')):[]; const near=lugHere();
    let cerca=[]; if (LUG.base && near){ const kinds=LCAT.find(c=>c[0]===FND.cat)[2]||'CTVMZPE'; cerca=lugNear(near, kinds, 30, 8); }
    fPaint([wait?{html:wait}:null, S.recent.length&&!FND.cat?{t:'Últimas búsquedas <button class="link" id="fClr">Borrar</button>', items:S.recent}:null, {t:'Cerca de aquí', items:cerca},
      FND.cat?null:{t:'Explorar por comunidad', html:`<div class="fregs">${regs.map(o=>`<button data-reg="${esc(o.n)}">${esc(o.n)}</button>`).join('')}</div>`}, {html:'<p class="fnote">Prueba con «Cazorla», «embalses Jaén», «ermita Tíscar», «gasolinera» o unas coordenadas. Todo esto se busca también sin cobertura.<br>Nombres: © OpenStreetMap y Overture Maps. Calles y parajes: CartoCiudad, CC BY 4.0 scne.es.</p>'}]); FND.regs=regs; return; }
  const co=parseCoords(q); if (co) return fPaint([{items:[{n:co.map(v=>v.toFixed(5)).join(', '), c:co, k:'', kn:['Coordenadas','#1f63d6'], p:[]}]}]);
  const {r,fuzzy}=lugSearch(q, FND.cat), mine=FND.cat?[]:fMine(q), net=FND.net?.q===q?FND.net:null;
  const secs=[mine.length?{t:'En tu mapa', items:mine}:null, r.length?{t:fuzzy?'Quizá buscas':mine.length?'Lugares':'', items:r}:null, wait?{html:wait}:null,
    net?.r?{t:'En internet', items:net.r, html:net.r.length?'':`<p class="fnote">${net.err?'La búsqueda en internet no responde ahora.':'Tampoco aparece en internet.'}</p>`}:null,
    !r.length&&!mine.length&&!wait&&!net?.r?.length?{html:`<p class="fnote"><b>No encuentro «${esc(q)}».</b> Prueba con menos palabras o con el pueblo más cercano.</p>`}:null,
    net?{html:net.r?'':'<p class="fnote">Buscando en internet…</p>'}:navigator.onLine?{html:'<button class="btn fnet" id="fNet">Buscar también calles y parajes en internet</button>'}:null];
  fPaint(secs); if (seq===FND.seq && !r.length && !mine.length && !wait && !net && q.length>3 && navigator.onLine) { clearTimeout(FND.nt); FND.nt=setTimeout(()=>{ if (FND.last===q) fNet(q); }, 700); } }
/* Búsqueda en internet: primero CartoCiudad (Instituto Geográfico Nacional: calles, parajes y barrancos de España, gratis y sin clave)
   y, si no da nada (o es Portugal), Photon (OpenStreetMap), que solo admite un uso ocasional. */
const CARTO='https://www.cartociudad.es/geocoder/api/geocoder/';
const netJson = async u => { const r=await fetch(u, AbortSignal.timeout?{signal:AbortSignal.timeout(9000)}:{}); if (!r.ok) throw new Error(r.status); return r.json(); };
const NETT={callejero:'Calle', portal:'Dirección', carretera:'Carretera', carreteras:'Carretera', poblacion:'Lugar poblado', municipio:'Municipio', ngbe:'Paraje', toponimo:'Lugar', Codpost:'Código postal', refcatastral:'Parcela'};
const titulo = t => t===t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s(\/.-])(\p{L})/gu, (m,a,b)=>a+b.toUpperCase()).replace(/ (De|Del|La|Las|Los|El|Y|I|Da|Do|En)(?= )/g, m=>m.toLowerCase()) : t;
// «calle mayor cazorla»: si el final es un pueblo, se busca solo en su municipio
function cartoSplit(q){ const w=q.replace(/,/g,' ').split(/\s+/).filter(Boolean); if (!LUG.base) return null;
  for (let i=1;i<w.length;i++){ const t=lnorm(w.slice(i).join(' ')); if (LSTOP.has(t)||t.length<3) continue; const B=LUG.base; let best=-1, bp=-1;
    for (let j=0;j<B.rows.length;j++) if ('CTV'.includes(B.k[j]) && B.norm[j].split('|').some(x=>x.trim()===t)){ const p=lugAt(B,j).pop||0; if (p>bp){ bp=p; best=j; } }
    if (best>=0){ let rest=w.slice(0,i); while (rest.length>1 && LSTOP.has(lnorm(rest.at(-1)))) rest=rest.slice(0,-1); const o=lugAt(B,best); return {q:rest.join(' '), m:[...o.n.split('/'), ...o.a].map(x=>x.trim()).find(x=>lnorm(x)===t)||o.n}; } }
  return null; }
async function netCarto(q){ const ask=(x,m,f='municipio')=>netJson(CARTO+'candidates?limit=12&no_process='+encodeURIComponent('toponimo,expendeduria,punto_recarga_electrica,provincia,comunidad autonoma')+(m?'&'+f+'_filter='+encodeURIComponent(m):'')+'&q='+encodeURIComponent(x));
  const sp=cartoSplit(q); let j=sp?await ask(sp.q, sp.m):[]; if (sp && !j?.length && LUG.p.some(p=>p[0]===sp.m)) j=await ask(sp.q, sp.m, 'provincia'); if (!j?.length) j=await ask(q); if (!Array.isArray(j)) return [];
  const seen=new Set(), out=[]; for (const x of j){ let t=String(x.address||''), kn=NETT[x.type]||'Lugar'; const muni=x.muni||'';
    if (muni && t.endsWith(' ('+muni+')')) t=t.slice(0, -muni.length-3); if (muni && t.endsWith(', '+muni)) t=t.slice(0, -muni.length-2); const m=x.type==='ngbe' && t.match(/^(.*) \(([^()]+)\)$/); if (m){ t=m[1]; kn=m[2]; }
    if (x.type==='poblacion' && x.poblacion) t=x.poblacion; t=t.trim().split(', ').map(titulo).join(', '); const key=lnorm(t)+muni; if (!t || seen.has(key)) continue; seen.add(key);
    out.push({n:t, a:[], p:[], c:x.lat&&x.lng?[x.lat,x.lng]:null, ref:x.lat&&x.lng?null:{id:x.id, type:x.type, portal:x.portalNumber}, kn:[kn,'#1f63d6'], sub:[muni,x.province].filter(Boolean).join(', ')}); }
  return out; }
// CartoCiudad da la posición de calles y pueblos en una segunda pregunta, al elegirlos
async function netPlace(o){ const {id,type,portal}=o.ref, j=await netJson(CARTO+'find?id='+encodeURIComponent(id)+'&type='+encodeURIComponent(type)+(portal?'&portal='+encodeURIComponent(portal):'')); const x=Array.isArray(j)?j[0]:j; if (!x?.lat||!x?.lng) throw 0; const {ref, ...r}=o; return {...r, c:[+x.lat,+x.lng]}; }
async function netPhoton(q){ const h=lugHere(), j=await netJson('https://photon.komoot.io/api/?limit=10&bbox=-18.5,27.4,4.5,43.9'+(h?`&lat=${h[0].toFixed(2)}&lon=${h[1].toFixed(2)}`:'')+'&q='+encodeURIComponent(q));
  return (j.features||[]).filter(f=>['ES','PT','AD','GI'].includes(f.properties?.countrycode)).map(f=>{ const p=f.properties, g=f.geometry.coordinates, e=p.extent; return {n:p.name||[p.street,p.housenumber].filter(Boolean).join(' ')||q, a:[], p:[], c:[g[1],g[0]], kn:[NETK[p.osm_value]||'Lugar','#1f63d6'], sub:[p.city||p.county,p.state].filter(Boolean).join(', '), bb:e&&bbKm([[e[3],e[0]],[e[1],e[2]]])>1.5?[[e[3],e[0]],[e[1],e[2]]]:undefined}; }); }
async function fNet(q){ FND.net={q}; fRender(); let r=[], fail=0; const h=lugHere(), pt=!!h && LUG.base && (o=>o?.p[0]?.[1]==='Portugal')(lugNear(h,'CTV',40,1)[0]);
  for (const f of pt?[netPhoton,netCarto]:[netCarto,netPhoton]){ try { r=await f(q); } catch { fail++; } if (r.length || FND.net?.q!==q) break; }
  if (FND.net?.q!==q) return; FND.net={q, r, err:!r.length&&fail>1}; if ($('#fQ').value.trim()===q && !$('#finder').hidden) fRender(); }
const NETK={place_of_worship:'Ermita o iglesia', chapel:'Ermita', castle:'Castillo', ruins:'Ruinas', farm:'Finca', isolated_dwelling:'Caserío', residential:'Calle', fuel:'Gasolinera', camp_site:'Camping', viewpoint:'Mirador', spring:'Fuente', restaurant:'Restaurante', hotel:'Hotel', river:'Río', stream:'Arroyo', alpine_hut:'Refugio', wilderness_hut:'Refugio', track:'Pista', peak:'Pico'};
function lugNear(p, kinds, km, n, bb){ const o=[]; for (const B of lugBanks()) if (B) for (let i=0;i<B.rows.length;i++){ if (!kinds.includes(B.k[i])) continue; const y=B.y[i], x=B.x[i];
    if (bb ? (y<bb[0][0]||y>bb[1][0]||x<bb[0][1]||x>bb[1][1]) : (Math.abs(y-p[0])*111>km||Math.abs(x-p[1])*85>km)) continue; const q=lugAt(B,i); q.d=dist(p,q.c); o.push(q); }
  const imp=q=>q.pop||(q.bb?bbKm(q.bb)*200:0)||(q.ele||1); if (bb) o.sort((a,b)=>imp(b)-imp(a)); else o.sort((a,b)=>a.d-b.d); return o.slice(0,n); }
function findOpen(){ if (NV.on) return; map.closePopup(); $('#finder').hidden=false; document.body.classList.add('finding'); $('#fQ').focus(); $('#fQ').select(); fRender(); $('#fList').scrollTop=0;
  if (!LUG.base||!LUG.mas||!LUG.sitios){ LUG.basePend=true; lugAll().then(()=>{ LUG.basePend=false; if (!$('#finder').hidden) fRender(); drawNames(); }); if (!$('#finder').hidden) fRender(); } }
function findClose(){ $('#finder').hidden=true; document.body.classList.remove('finding'); $('#fQ').blur(); setTimeout(updApply, 1500); }
$('#findBtn').onclick=findOpen; $('#fBack').onclick=findClose;
$('#fX').onclick=()=>{ $('#fQ').value=''; $('#fQ').focus(); fRender(); };
$('#fQ').oninput=()=>{ clearTimeout(FND.t); FND.t=setTimeout(()=>{ fRender(); $('#fList').scrollTop=0; }, 130); };
$('#fForm').onsubmit=e=>{ e.preventDefault(); clearTimeout(FND.t); fRender(); if (FND.res.length) $('#fQ').blur(); };
$('#fCats').innerHTML=LCAT.map(c=>`<button type="button" data-c="${c[0]}">${c[1]}</button>`).join('');
$('#fCats').onclick=e=>{ const b=e.target.closest('button'); if (!b) return; FND.cat=b.dataset.c; fRender(); $('#fList').scrollTop=0; };
$('#fList').addEventListener('touchmove', ()=>$('#fQ').blur(), {passive:true});
$('#fList').onclick=async e=>{ const b=e.target.closest('button'); if (!b) return; if (b.id==='fClr'){ S.recent=[]; save(); return fRender(); } if (b.id==='fNet') return fNet($('#fQ').value.trim());
  let o = b.dataset.reg ? FND.regs.find(x=>x.n===b.dataset.reg) : FND.res[+b.dataset.fi]; if (!o) return;
  if (o.ref){ if (b.disabled) return; b.disabled=true; b.classList.add('wait'); try { o=await netPlace(o); } catch { b.disabled=false; b.classList.remove('wait'); return toast('CartoCiudad no da la posición de este sitio ahora. Prueba otra vez.', 3500, true); } if ($('#finder').hidden) return; }
  findClose();
  if (o.route){ if (draft) return map.setView(o.c, 13); S.active=o.route; save(); const r=activeRoute(); openTab('rutas'); drawRoute(r); sheetFit(r.geom); return; }
  const {d, subs, tracks, ...keep}=o; if (!o.way){ S.recent=[keep, ...S.recent.filter(x=>x.n!==o.n||dist(x.c,o.c)>500)].slice(0,8); save(); }
  if (o.way){ if (!draft) openTab('mapa'); map.setView(o.c, 15); const w=NET.ways.get(o.way); if (w && !draft) L.popup().setLatLng(o.c).setContent(wayPopup(w)).openOn(map); return; }
  placeOpen(o); };
document.addEventListener('keydown', e=>{ if (e.key==='Escape' && !$('#finder').hidden) findClose(); });

/* ---------- Ficha del lugar: pistas, rutas y pueblos de la zona ---------- */
let PL=null; const placeLayer=L.layerGroup().addTo(map);
// Encuadra dejando libre la parte del mapa que tapa el panel
const sheetPad = () => innerWidth<1000 && !$('#sheet').classList.contains('closed') ? $('#sheet').offsetHeight : 0;
function sheetFit(g, z=16){ map.fitBounds(L.latLngBounds(g), {paddingTopLeft:[24,70], paddingBottomRight:[24,sheetPad()+24], maxZoom:z}); }
function placeView(){ const o=PL; if (o.bb) return sheetFit(o.bb, 14); const z={C:12,T:13,V:14,H:14,N:14,K:14,O:14,B:14,A:15,E:14}[o.k]||15; sheetFit([[o.c[0]-.0001,o.c[1]-.0001],[o.c[0]+.0001,o.c[1]+.0001]], z); }
function placeOpen(o){ PL={...o}; placeLayer.clearLayers(); if (o.bb && 'RDMZWP'.includes(o.k||'-')) placeLayer.addLayer(L.rectangle(o.bb, {color:'#d6336c', weight:2, dashArray:'6 6', fill:false, interactive:false}));
  else placeLayer.addLayer(L.marker(o.c, {interactive:false, icon:L.divIcon({className:'', html:'<svg class="pin" viewBox="0 0 24 32"><path d="M12 31C5 20 1 17 1 11.5a11 11 0 0 1 22 0C23 17 19 20 12 31z"/><circle cx="12" cy="11.5" r="4.2"/></svg>', iconSize:[30,40], iconAnchor:[15,39]})}));
  if (draft){ map.invalidateSize(); placeView(); return; } // al planificar solo se mueve el mapa
  openTab('lugar'); placeView(); drawNames(); }
function placeBox(){ const o=PL; if (o.bb && bbKm(o.bb)>6) return o.bb; return [[o.c[0]-.07,o.c[1]-.09],[o.c[0]+.07,o.c[1]+.09]]; }
// Qué se descarga: la zona entera si cabe; si es grande, unos 25 × 25 km alrededor de lo que se ve en el mapa
function placeLoadBox(){ const b=placeBox(), a=(b[1][0]-b[0][0])*(b[1][1]-b[0][1]); if (a<=.09) return {b, all:true};
  const s=map.getSize(), c=map.containerPointToLatLng([s.x/2,(s.y-sheetPad())/2]); let y=Math.min(b[1][0],Math.max(b[0][0],c.lat)), x=Math.min(b[1][1],Math.max(b[0][1],c.lng)); return {b:[[y-.11,x-.145],[y+.11,x+.145]], all:false}; }
function placeTracks(){ const b=placeBox(), by=new Map(), T={m:0, lv:[0,0,0,0], ban:0, unk:0}; const inb=p=>p[0]>=b[0][0]&&p[0]<=b[1][0]&&p[1]>=b[0][1]&&p[1]<=b[1][1];
  for (const w of NET.ways.values()){ const c=w.c; if (c.asph || !/^(track|unclassified|path|bridleway|road)$/.test(w.t.highway) || !inb(w.g[w.g.length>>1])) continue; const m=w.len ||= pathLen(w.g);
    T.m+=m; if (c.lv<0) T.unk+=m; else T.lv[c.lv]+=m; if (c.legal.s==='no') T.ban+=m; const k=c.name||'#'+w.id, g=by.get(k)||{n:c.name||'', m:0, lv:-1, no:0, ids:[]}; g.m+=m; g.lv=Math.max(g.lv,c.lv); if (c.legal.s==='no') g.no+=m; g.ids.push(w.id); by.set(k,g); }
  const L1=[...by.values()].sort((a,b)=>(!!b.n-!!a.n)||b.m-a.m), nm=L1.filter(x=>x.n&&x.m>300).slice(0,30); return {T, list:nm.concat(L1.filter(x=>!x.n&&x.m>1000).slice(0,nm.length>10?5:12))}; }
function renderLugar(){ const el=document.querySelector('.pane[data-p=lugar]'), o=PL; if (!o) return; const [kn]=o.kn||LK[o.k]||['Lugar']; const b=placeBox(), here=S.lastPos?.p;
  const inb=p=>p[0]>=b[0][0]&&p[0]<=b[1][0]&&p[1]>=b[0][1]&&p[1]<=b[1][1]; const {T,list}=placeTracks(); PL.tracks=list;
  const rts=S.routes.filter(r=>(r.geom||[]).some(inb)), big=o.bb&&bbKm(o.bb)>6, ld=placeLoadBox();
  const secs=!LUG.base||!o.k?[]: o.k==='R' ? [['Provincias','D',30],['Comarcas','M',12],['Sierras y espacios protegidos','ZP',14],['Ciudades y villas','CT',10]] : o.k==='D' ? [['Comarcas','M',12],['Sierras y espacios protegidos','ZP',16],['Pueblos principales','CTV',14],['Embalses','E',6]] : big ? [['Pueblos','CTV',14],['Sierras y espacios protegidos','ZP',8],['Embalses','E',5],['Picos más altos','K',6]] : [['Cerca','CTV',6],['Sitios de alrededor','SFGYX',10]];
  PL.subs=[]; const sub=secs.map(([t,k,n])=>{ let q=lugNear(o.c, k, 12, 80, big?o.bb:null).filter(x=>x.n!==o.n);
    if (o.k==='R'||o.k==='D') q=q.filter(x=>x.p.some(p=>p[o.k==='R'?1:0]===o.n)); q=q.slice(0,n); return q.length?`<h3>${t}</h3><div class="chips">${q.map(x=>`<button data-sub="${PL.subs.push(x)-1}">${esc(x.n)}${x.k==='K'&&x.ele?` <small>${nf(x.ele)} m</small>`:''}</button>`).join('')}</div>`:''; }).join('');
  el.innerHTML=`<h2>${esc(o.n)}</h2><p class="plsub">${esc([kn, lugWhere(o), o.sub, o.ele?nf(o.ele)+' m de altitud':'', o.pop?nf(o.pop)+' habitantes':'', here?'a '+fmtKm(dist(here,o.c))+' en línea recta de tu última posición':''].filter(Boolean).join(' · '))}</p>
    <div class="plbtn"><button class="btn pri" id="plLoad">${T.m&&!ld.all?'Cargar más pistas aquí':T.m?'Actualizar pistas':'Cargar pistas'}</button><button class="btn" id="plGo">Cómo llegar</button><button class="btn" id="plSave">Guardar punto</button><button class="btn" id="plOff">Bajar sin conexión</button></div>
    ${ld.all?'':'<p><small>La zona es grande: se cargan unos 25 km alrededor del centro del mapa. Mueve el mapa y vuelve a pulsar para cargar otra parte.</small></p>'}
    ${T.m?`<h3>Pistas de la zona</h3><p><b>${fmtKm(T.m)}</b> cargados${T.ban>50?`, <b style="color:light-dark(${BAN},#d99be8)">${fmtKm(T.ban)} prohibidos</b>`:''}</p><div class="bar">${LV.map((l,i)=>T.lv[i]?`<i style="width:${T.lv[i]/T.m*100}%;background:${l.c}"></i>`:'').join('')}${T.unk?`<i style="width:${T.unk/T.m*100}%;background:${UNK}"></i>`:''}</div>
      <div class="list card">${list.length?list.map((x,i)=>`<button class="fres" data-tr="${i}"><i style="background:${x.lv<0?UNK:LV[x.lv].c}"></i><span><b>${esc(x.n||'Pista sin nombre')}</b><small>${esc(x.lv<0?'Dificultad sin datos':LV[x.lv].d)}${x.no>x.m*.5?' · Prohibida':x.no>50?' · Con tramos prohibidos':''}</small></span><u>${fmtKm(x.m)}</u></button>`).join(''):'<p>No hay pistas largas ni con nombre en esta zona.</p>'}</div>
      <div class="row"><button class="btn" id="plNew">Nueva ruta aquí</button><button class="btn" id="plCirc">Sugerir circular</button></div>`:'<p><small>Carga las pistas para ver aquí la lista, con su dificultad y si están prohibidas.</small></p>'}
    <h3>Tus rutas por aquí</h3>${rts.length?`<div class="list card">${rts.map(r=>`<button class="fres" data-rt="${esc(r.id)}"><i style="background:#1f63d6"></i><span><b>${esc(r.name)}</b><small>${esc(TYPES[r.type]||'')}</small></span><u>${fmtKm(r.stats?.total||0)}</u></button>`).join('')}</div>`:'<p><small>Ninguna de tus rutas guardadas pasa por esta zona.</small></p>'}${sub}`; }
document.querySelector('.pane[data-p=lugar]').addEventListener('click', async e=>{ const t=e.target.closest('button'); if (!t||!PL) return; const o=PL;
  if (t.dataset.sub) return placeOpen(PL.subs[+t.dataset.sub]);
  if (t.dataset.rt){ S.active=t.dataset.rt; save(); const r=activeRoute(); openTab('rutas'); drawRoute(r); return sheetFit(r.geom); }
  if (t.dataset.tr){ const x=PL.tracks[+t.dataset.tr], g=x.ids.flatMap(i=>NET.ways.get(i)?.g||[]); if (!g.length) return; if ($('#sheet').classList.contains('tall')) setSheet(''); placeLayer.eachLayer(l=>{ if (l.hl) placeLayer.removeLayer(l); });
    for (const i of x.ids){ const l=L.polyline(NET.ways.get(i).g, {color:'#d6336c', weight:13, opacity:.4, interactive:false}); l.hl=1; placeLayer.addLayer(l); } return sheetFit(g); }
  if (t.id==='plLoad'){ const {b}=placeLoadBox(); await loadZone([b[0][0],b[0][1],b[1][0],b[1][1]].map(x=>x.toFixed(4)).join(','), t); if (PL===o && paneOn('lugar')) renderLugar(); return; }
  if (t.id==='plGo'){ const q=o.c.map(x=>x.toFixed(5)).join(','); window.open(IOS?'https://maps.apple.com/?daddr='+q+'&dirflg=d':'https://www.google.com/maps/dir/?api=1&destination='+q, '_blank', 'noopener'); return; }
  if (t.id==='plSave'){ if (S.pois.some(p=>dist(p.p,o.c)<20)) return toast('Ya tienes un punto guardado aquí'); S.pois.push({id:uid(), k:'mio', p:o.c, t:{name:o.n}, note:''}); save(); drawPois(); return toast('Guardado en tus puntos: '+o.n); }
  if (t.id==='plOff'){ const {b}=placeLoadBox(); openTab('mapa'); map.fitBounds(b, {animate:false}); return offOpen(); }
  if (t.id==='plNew') return newRoute();
  if (t.id==='plCirc') return suggest(); });
const paneOn = p => !!document.querySelector(`.pane[data-p=${p}].on`) && !$('#sheet').classList.contains('closed');
function placeClear(){ PL=null; placeLayer.clearLayers(); }

/* ---------- Nombres en el mapa ---------- */
const nameLayer=L.layerGroup().addTo(map); let nmT=0;
const NAMED_BASES={topo:12, mtn:12, ignbase:11, osm:11}; // estos mapas ya llevan rótulos: de cerca bastan los suyos
function drawNames(){ clearTimeout(nmT); nmT=setTimeout(drawNamesNow, 60); }
function drawNamesNow(){ nameLayer.clearLayers(); const z=map.getZoom(), base=S.settings.base; if (S.settings.names===false || NV.on || !LUG.base || z>=(NAMED_BASES[base]||99)) return;
  if (z>=12 && !LUG.mas) lugLoad('mas').then(b=>{ if (b) drawNames(); });
  const bd=map.getBounds().pad(.1), s=bd.getSouth(), n=bd.getNorth(), w=bd.getWest(), e=bd.getEast(), px=256*2**z/360, C=[];
  for (const B of z>=12&&LUG.mas?[LUG.base,LUG.mas]:[LUG.base]) for (let i=0;i<B.rows.length;i++){ const y=B.y[i], x=B.x[i]; if (y<s||y>n||x<w||x>e) continue; const k=B.k[i];
    if ('RDAIBON'.includes(k) || (k==='V'&&z<9) || (k==='T'&&z<7) || (k==='H'&&z<13) || (k==='K'&&z<12) || (k==='E'&&z<9) || ('MZPW'.includes(k)&&z<7)) continue;
    const o=lugAt(B,i); let v;
    if ('CTVH'.includes(k)) v=k==='H'?20:Math.log10((o.pop||50)+1)*100+(k==='C'?100:k==='T'?40:0);
    else if (k==='K') v=o.ele?60+o.ele/8:10;
    else { const sz=o.bb?(o.bb[1][1]-o.bb[0][1])*px:0, km=o.bb?bbKm(o.bb):0; if (sz<60 || sz>1400 || (k==='P'&&!/^par(que|c) (nac|nat|reg)/i.test(o.n)&&km<15)) continue; v=(k==='M'?330:k==='Z'?300:k==='P'?290:180)+Math.min(120,km*2); }
    C.push([v,o]); }
  C.sort((a,b)=>b[0]-a[0]); const m0=map.getContainer().getBoundingClientRect(), botones=['#findBtn','#fabLoad','#fabOff','#fabLayers','#fabGps','#legend','#fabGo'].map(q=>$(q).getBoundingClientRect()).filter(b=>b.width).map((b,i)=>[b.left-m0.left-(i>1&&i<5&&b.width<60?100:0), b.top-m0.top, b.right-m0.left, b.bottom-m0.top]), boxes=[], // los pueblos pequeños no se escriben debajo de los botones; las ciudades, siempre
    max=innerWidth<700?26:60; let cnt=0;
  for (const [v,o] of C){ if (cnt>=max) break; const town='CTVH'.includes(o.k), cls=town?(v>=520?'n1':v>=400?'n2':'n3'):o.k==='E'?'nw':o.k==='K'?'nk':'nz';
    const t=o.n.replace(/^Parque Nacional (de |del )?(la |las |los )?/i,'P. Nac. ').replace(/^Parque Natural (de |del |da |do )?(la |las |los )?/i,'P. Nat. ').replace(/^Parque Regional (de |del )?(la |las |los )?/i,'P. Reg. ').replace(/^Embalse (de |del )/i,'Emb. ')+(o.k==='K'&&o.ele?' '+nf(o.ele):'');
    const cw={n1:9,n2:7.6,n3:6.8,nz:7.4,nw:6.6,nk:6.4}[cls], ln=Math.ceil(t.length*cw/132), W=Math.min(136,t.length*cw+8), H=ln*17+4, p=map.latLngToContainerPoint(o.c), g=z<9?12:7;
    const bx=[p.x-W/2-g, p.y-H/2-g, p.x+W/2+g, p.y+H/2+g], hit=q=>bx[0]<q[2]&&bx[2]>q[0]&&bx[1]<q[3]&&bx[3]>q[1]; if (boxes.some(hit) || (v<520 && botones.some(hit))) continue; boxes.push(bx); cnt++;
    nameLayer.addLayer(L.marker(o.c, {keyboard:false, zIndexOffset:-900, icon:L.divIcon({className:'nm '+cls+(NAMED_BASES[base]?' lt':''), html:'<span>'+esc(t)+'</span>', iconSize:[W,H]})}).on('click', ()=>{ if (!draft) placeOpen(o); })); } }
map.on('moveend basechange', drawNames); map.on('zoomstart', ()=>nameLayer.clearLayers());
lugLoad('base').then(drawNames);
// El resto de la lista (unos 4,3 MB) se guarda con calma, para poder buscar sin cobertura
const lugLater = () => { if (!(LUG.mas&&LUG.sitios) && navigator.onLine && !NV.on && !navigator.connection?.saveData) lugAll().then(drawNames); };
setTimeout(lugLater, 6000); addEventListener('online', ()=>setTimeout(lugLater, 3000));

/* ---------- Pestañas y hoja ---------- */
const renders={rutas:renderRutas, vehiculo:renderVeh, avisos:renderAvisos, grupo:renderGrupo, ajustes:renderAjustes, lugar:renderLugar};
const SH={h:0, d:null}; // altura elegida con el dedo (0: la normal)
const shMax = () => innerHeight-$('#top').offsetHeight-$('#tabs').offsetHeight-10;
function setSheet(s){ const sh=$('#sheet'); sh.classList.remove('closed','tall','peek'); if (s) sh.classList.add(s); sh.style.height = s==='' && SH.h && innerWidth<1000 ? Math.min(SH.h, shMax())+'px' : ''; $('#shUp').setAttribute('aria-label', s==='tall'?'Bajar el panel':'Subir el panel'); document.body.classList.toggle('sheet', s!=='closed'); setTimeout(()=>map.invalidateSize(), 300); }
function openTab(t){ document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on', b.dataset.t===t));
  if (t!=='lugar' && t!=='mapa') placeClear();
  if (t==='mapa'){ setSheet('closed'); return; }
  document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on', p.dataset.p===t)); renders[t](); setSheet(''); $('#panes').scrollTop=0; }
$('#tabs').onclick=e=>{ const b=e.target.closest('button'); if (!b) return; if (b.dataset.t==='mapa') placeClear(); openTab(b.dataset.t); };
// Panel: se arrastra desde la barra de arriba (o tirando hacia abajo cuando la lista está al principio) y se queda donde lo sueltes
function shStart(y){ const sh=$('#sheet'); SH.d={y, h:sh.offsetHeight, peek:sh.classList.contains('peek'), ly:y, lt:Date.now(), v:0, on:false}; }
function shMove(y){ const d=SH.d, sh=$('#sheet'); if (!d) return; if (!d.on){ if (Math.abs(y-d.y)<6) return; d.on=true; if (d.peek && y>d.y){ SH.d=null; return; } if (d.peek){ setSheet(''); renderRutas(); } sh.classList.add('drag'); }
  const n=Date.now(); if (n>d.lt){ d.v=.6*d.v+.4*(y-d.ly)/(n-d.lt); d.ly=y; d.lt=n; } d.now=Math.max(40, Math.min(shMax(), d.h+d.y-y)); sh.classList.remove('tall'); sh.style.height=d.now+'px'; }
function shEnd(){ const d=SH.d, sh=$('#sheet'); SH.d=null; if (!d?.on) return false; sh.classList.remove('drag'); const h=d.now, max=shMax(), half=innerHeight*.58, v=Date.now()-d.lt>120?0:d.v;
  if (h<150 || (v>.7 && h<half+30)){ if (draft){ setSheet('peek'); renderRutas(); } else { placeClear(); openTab('mapa'); } }
  else if (h>max-50 || (v<-.7)) setSheet('tall'); else { SH.h = v>.7 ? 0 : h; setSheet(''); } return true; }
function shToggle(){ const sh=$('#sheet'); if (sh.classList.contains('peek')){ setSheet(''); renderRutas(); } else setSheet(sh.classList.contains('tall')?'':'tall'); }
{ const g=$('#grip'); let moved=false;
  g.addEventListener('pointerdown', e=>{ moved=false; if (e.target.closest('button') || e.button) return; shStart(e.clientY); try { g.setPointerCapture(e.pointerId); } catch {} });
  g.addEventListener('pointermove', e=>shMove(e.clientY));
  g.addEventListener('pointerup', ()=>{ moved=shEnd(); }); g.addEventListener('pointercancel', ()=>{ moved=shEnd(); });
  g.addEventListener('click', e=>{ const b=e.target.closest('button'); if (b?.id==='shX'){ if (draft){ setSheet('peek'); return renderRutas(); } placeClear(); return openTab('mapa'); } if (b || !moved) shToggle(); moved=false; });
  const ps=$('#panes'); let t0=null;
  ps.addEventListener('touchstart', e=>{ const t=e.touches[0]; t0 = innerWidth<1000 && e.touches.length===1 && ps.scrollTop<=0 && !$('#sheet').classList.contains('peek') && !e.target.closest('input,select,textarea') ? {x:t.clientX, y:t.clientY} : null; }, {passive:true});
  ps.addEventListener('touchmove', e=>{ if (SH.d){ if (e.cancelable) e.preventDefault(); return shMove(e.touches[0].clientY); } if (!t0) return; const t=e.touches[0], dy=t.clientY-t0.y, dx=Math.abs(t.clientX-t0.x);
    if (dy<0 || dx>Math.abs(dy)+4 || ps.scrollTop>0){ t0=null; return; } if (dy>0 && e.cancelable){ e.preventDefault(); shStart(t0.y); shMove(t.clientY); t0=null; } }, {passive:false});
  for (const ev of ['touchend','touchcancel']) ps.addEventListener(ev, ()=>{ t0=null; shEnd(); });
  addEventListener('resize', ()=>{ const sh=$('#sheet'); if (sh.style.height) setSheet(''); }); }
$('#pvClose').onclick=()=>{ $('#preview').hidden=true; try { sessionStorage.setItem('pvClosed','1'); } catch {} };
$('#pvDemo').onclick=loadDemo;
function updChips(){ $('#legalChip').textContent = S.settings.legal==='evitar'?'Evitar prohibidos':'Avisar prohibidos'; $('#legalChip').className='chip'+(S.settings.legal==='evitar'?'':' warn');
  $('#netChip').textContent = navigator.onLine?'En línea':'Sin conexión'; $('#netChip').classList.toggle('off', !navigator.onLine); }
addEventListener('online', updChips); addEventListener('offline', updChips); updChips();

/* ---------- Mejoras v2: estado ---------- */
if (!S.legalV2){ S.settings.legal='evitar'; S.legalV2=1; save(); }
S.ovr = S.ovr || {}; S.trips = S.trips || []; S.live = S.live || {code:'', on:false};
if (!S.live.id) S.live.id = uid();
if (S.settings.voice === undefined) S.settings.voice = true;
if (S.settings.drive === undefined) S.settings.drive = true;
document.body.classList.toggle('drive', !!S.settings.drive);

/* ---------- Voz ---------- */
function speak(t, urgent){ if (!S.settings.voice || !t || !('speechSynthesis' in window)) return;
  try { if (urgent || !speechSynthesis.speaking) speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(t); u.lang='es-ES'; u.rate=urgent?1.05:1; speechSynthesis.speak(u); } catch {} }
document.addEventListener('visibilitychange', async()=>{ if (NV.on && !NV.demo && document.visibilityState==='visible') { screenLock(); if (navigator.geolocation) startWatch(); } });
$('#hVoice').classList.toggle('on', !!S.settings.voice);
$('#hVoice').onclick=()=>{ S.settings.voice=!S.settings.voice; save(); $('#hVoice').classList.toggle('on', S.settings.voice); if (S.settings.voice) speak('Avisos por voz activados'); };
$('#hSos').onclick=()=>sos();

/* ---------- Correcciones de dificultad ---------- */
function withOvr(w){ const o=S.ovr[w.id]; if (!o) return w.c0;
  let legal=w.c0.legal;
  if (o.legal==='no') legal={...legal, s:'no', why:'Has marcado que hay señal de prohibido'};
  if (o.legal==='ok') legal={...legal, s:'ok', why:'', checked:'Has comprobado que está abierta (la app decía: '+(w.c0.legal.why||'sin restricciones')+')'};
  return {...w.c0, lv:o.lv==null?w.c0.lv:o.lv, legal, feat:[...w.c0.feat.filter(f=>f!=='Corregido por ti'), 'Corregido por ti'], note:o.note||''}; }
document.addEventListener('click', async e=>{ const b=e.target.closest('[data-ovr]'); if (!b) return;
  const id=b.dataset.ovr, w=NET.ways.get(Number(id)); const cur=S.ovr[id]; const lv0 = cur ? cur.lv : (w?.c0?.lv ?? -1);
  map.closePopup();
  const x=await modal(`<h3>Corregir esta pista</h3><p><small>Después de pasar por esta pista, ¿qué dificultad tiene de verdad? Se guarda en tu móvil y se usa al colorear y al planificar.</small></p>
    <div class="seg" id="ovSeg">${LV.map((l,i)=>`<button type="button" data-lv="${i}" class="${lv0===i?'on':''}">${l.n}</button>`).join('')}</div>
    <input type="hidden" id="ovLv" value="${lv0>=0?lv0:''}">
    <h3>¿Se puede circular?</h3><select id="ovLegal"><option value="">Lo que diga la app</option><option value="no" ${cur?.legal==='no'?'selected':''}>He visto señal de prohibido o cadena</option><option value="ok" ${cur?.legal==='ok'?'selected':''}>He comprobado que está abierta a vehículos</option></select><label class="f"><span>Nota (opcional)</span><input id="ovNote" value="${esc(cur?.note||'')}" placeholder="Ej. surcos profundos después de llover"></label>`,
    [...(cur?[['Quitar corrección','del','danger']]:[]), ['Cancelar',null], ['Guardar',1,'pri']]);
  if (!x) return;
  if (x.v==='del') delete S.ovr[id]; else if (x.f.ovLv!=='' || x.f.ovLegal) S.ovr[id]={lv:x.f.ovLv===''?null:+x.f.ovLv, legal:x.f.ovLegal||'', note:x.f.ovNote, date:today()}; else return;
  save(); rebuild(); drawNet(); refreshActive(); toast('Corrección guardada'); });
document.addEventListener('click', e=>{ const b=e.target.closest('[data-open]'); if (!b) return; const id=b.dataset.open;
  S.ovr[id]={lv:S.ovr[id]?.lv??null, legal:'ok', note:S.ovr[id]?.note||'', date:today()}; saveNow(); map.closePopup(); rebuild(); drawNet(); refreshActive();
  toast('Guardado: esta pista queda marcada como abierta en tu móvil y en tus copias de seguridad', 4000, true); });
$('#mBody').addEventListener('click', e=>{ const b=e.target.closest('[data-lv]'); if (!b) return;
  b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on', x===b)); $('#ovLv').value=b.dataset.lv; });

/* ---------- Pendientes reales y perfil ---------- */
async function calcSlope(r, quiet){ if (!r?.geom?.length) return;
  const c=cum(r.geom), Lm=c.at(-1); const step=Math.max(80, Lm/450); const idx=[0]; let next=step;
  for (let i=1;i<r.geom.length;i++) if (c[i]>=next){ idx.push(i); next=c[i]+step; }
  if (idx.at(-1)!==r.geom.length-1) idx.push(r.geom.length-1);
  const z=[];
  try { for (let k=0;k<idx.length;k+=100){ const part=idx.slice(k,k+100);
      const u=`https://api.open-meteo.com/v1/elevation?latitude=${part.map(i=>r.geom[i][0].toFixed(5)).join(',')}&longitude=${part.map(i=>r.geom[i][1].toFixed(5)).join(',')}`;
      const j=await (await fetch(u)).json(); if (!j.elevation) throw 0; z.push(...j.elevation); } }
  catch { if (!quiet) toast('No se pueden calcular las pendientes sin conexión'); return; }
  r.elev={n:r.geom.length, i:idx, z}; applySlope(r); r.stats=stats(r); save();
  if (activeRoute()===r){ drawRoute(r); renderRutas(); } }
function applySlope(r){ const e=r.elev; if (!e || e.n!==r.geom.length || !r.segs) return; const c=cum(r.geom);
  for (const s of r.segs){ let mx=0;
    for (let k=1;k<e.i.length;k++){ const a=e.i[k-1], b=e.i[k]; if (b<=s.i0 || a>=s.i1) continue; const d=c[b]-c[a]; if (d<60) continue; mx=Math.max(mx, Math.abs(e.z[k]-e.z[k-1])/d*100); }
    s.grade=Math.round(mx); s.feat=s.feat.filter(f=>!f.includes('~'));
    if (!s.asph && s.lv!==-2){ if (mx>=25){ s.lv=Math.max(s.lv,2); s.feat=[...s.feat,'Pendiente muy fuerte (~'+Math.round(mx)+'%)']; }
      else if (mx>=15){ s.lv=Math.max(s.lv,1); s.feat=[...s.feat,'Pendiente fuerte (~'+Math.round(mx)+'%)']; } } }
  let up=0, dn=0; for (let k=1;k<e.z.length;k++){ const d=e.z[k]-e.z[k-1]; if (d>0) up+=d; else dn-=d; }
  r.climb={up:Math.round(up), dn:Math.round(dn), max:Math.round(Math.max(...e.z)), min:Math.round(Math.min(...e.z))}; }
function profileHtml(r){ const e=r.elev;
  if (!e || e.n!==r.geom.length || !r.climb) return r.geom.length>1 ? '<h3>Perfil</h3><button class="btn sm" id="rSlope">Calcular pendientes y perfil</button>' : '';
  const c=cum(r.geom), Lm=c.at(-1)||1, W=600, H=120, mn=Math.min(...e.z), rg=Math.max(20, Math.max(...e.z)-mn);
  const pts=e.i.map((gi,k)=>(c[gi]/Lm*W).toFixed(1)+','+(H-((e.z[k]-mn)/rg*(H-14))-4).toFixed(1));
  return `<h3>Perfil</h3><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:120px;background:var(--card);border-radius:10px;display:block"><path d="M0,${H} L${pts.join(' L')} L${W},${H} Z" fill="#8d5a2b44" stroke="#8d5a2b" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
  <small>Sube ${r.climb.up} m y baja ${r.climb.dn} m, entre ${r.climb.min} y ${r.climb.max} m de altitud. Las pendientes son aproximadas (modelo de terreno de 90 m).</small>`; }

/* ---------- Diario de salidas ---------- */
const idb=(()=>{ let p; const open=()=>p||(p=new Promise((res,rej)=>{ const q=indexedDB.open('r4x4',1); q.onupgradeneeded=()=>q.result.createObjectStore('photos'); q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); }));
  const tx=async(mode,fn)=>{ const db=await open(); return new Promise((res,rej)=>{ const t=db.transaction('photos',mode); const r=fn(t.objectStore('photos')); t.oncomplete=()=>res(r?.result); t.onerror=()=>rej(t.error); }); };
  return {put:(k,v)=>tx('readwrite',s=>s.put(v,k)), get:k=>tx('readonly',s=>s.get(k)), del:k=>tx('readwrite',s=>s.delete(k))}; })();
async function shrink(file){ const img=await createImageBitmap(file); const k=Math.min(1,1280/Math.max(img.width,img.height));
  const cv=document.createElement('canvas'); cv.width=Math.round(img.width*k); cv.height=Math.round(img.height*k); cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
  return new Promise(r=>cv.toBlob(r,'image/jpeg',.8)); }
// Reduce puntos sin tocar los extremos de los huecos. Devuelve los índices que se quedan y los huecos nuevos.
function simplifyParts(g, brk, tol){ const keep=[], nb=[]; let off=0; for (const part of trackParts(g, brk)){ if (off && part.length) nb.push(keep.length); for (const i of simplify(part, tol)) keep.push(off+i); off+=part.length; } return {keep, brk:nb}; }
/* Resumen: tiempo en movimiento, paradas de más de 2 min, velocidad media y desnivel (con 8 m de margen para no sumar el ruido del GPS) */
function trackSum(g, tT, tE, brk){ if (!tT?.length || tT.length!==g.length) return null; const B=new Set(brk||[]); let mv=0, stops=0, run=0, m=0, up=0, dn=0, ref=null;
  const end=()=>{ if (run>120) stops++; run=0; };
  for (let i=1;i<g.length;i++){ if (B.has(i) || tT[i]==null || tT[i-1]==null){ end(); continue; } const dt=tT[i]-tT[i-1], d=dist(g[i-1],g[i]); m+=d;
    if (d/Math.max(1,dt)>=.6){ mv+=dt; end(); } else run+=dt; } end();
  for (const z of tE||[]){ if (z==null) continue; if (ref==null) ref=z; const d=z-ref; if (Math.abs(d)>=8){ if (d>0) up+=d; else dn-=d; ref=z; } }
  return {mv, stops, avg:mv?m/mv*3.6:0, up:Math.round(up), dn:Math.round(dn), ele:ref!=null}; }
const sumHtml = s => s ? `<div class="stats"><div><b>${fmtH(s.mv/3600)}</b><small>En movimiento</small></div><div><b>${s.stops}</b><small>Paradas (+2 min)</small></div><div><b>${s.avg.toFixed(0)} km/h</b><small>Media en marcha</small></div><div><b>${s.ele?'+'+s.up+' / −'+s.dn+' m':'–'}</b><small>Desnivel</small></div></div>` : '';
async function saveTripDialog(rec, route){
  const sum=trackSum(rec.g, rec.tT, rec.tE, rec.brk), sp=simplifyParts(rec.g, rec.brk, 3), keep=sp.keep, track=keep.map(i=>rec.g[i]), done=rec.done;
  const h=Math.max(0, (rec.end-rec.t0-(rec.pausedMs||0))/36e5);
  const tmp={geom:track, brk:sp.brk}; analyze(tmp,true); const st=tmp.stats; const km=Math.round(done/1000);
  let x; for (;;){
    x=await modal(`<h3>Guardar salida en el diario</h3><p>${fmtKm(done)} en ${fmtH(h)}${st.fords?' · '+st.fords+' vadeos':''}${sp.brk.length?' · '+sp.brk.length+(sp.brk.length>1?' huecos':' hueco')+' sin GPS':''}.</p>
    <label class="f"><span>Nombre</span><input id="tn" value="${esc(x?.f.tn||route?.name||'Salida '+today())}"></label>
    <label class="f"><span>Notas</span><textarea id="tnotes" placeholder="Cómo estaba la pista, incidencias, con quién fuiste…">${esc(x?.f.tnotes||'')}</textarea></label>
    <label class="chk"><input type="checkbox" id="tkm" checked>Sumar ${km} km al cuentakilómetros del vehículo</label>
    <label class="chk"><input type="checkbox" id="troute" ${route?'':'checked'}>Guardar también el recorrido como ruta</label>`, [['Descartar','del','danger'],['Guardar',1,'pri']]);
    if (x.v!=='del') break;
    const y=await modal(`<h3>¿Descartar la salida?</h3><p>Se perderán los ${fmtKm(done)} grabados. No se puede deshacer.</p>`, [['No, volver',null],['Sí, descartar',1,'danger']]);
    if (y){ recClear(); return; } }
  const trip={id:uid(), date:dayOf(rec.t0), name:x.f.tn||'Salida '+today(), notes:x.f.tnotes, m:done, h, sum, lv:st.lv, asph:st.asph, fords:st.fords, ban:st.ban, restr:st.restr, brk:sp.brk, g:encPoly(track), photos:[], t0:rec.t0, tT:keep.map(i=>rec.tT?.[i]??null), tE:keep.map(i=>rec.tE?.[i]??null)};
  const undo={trips:S.trips.slice(), routes:S.routes.slice(), km:S.veh.km, fuel:S.veh.fuel, log:S.veh.log.slice()};
  S.trips.unshift(trip);
  if (x.f.tkm && km){ trip.odo=km; S.veh.km=String((+S.veh.km||0)+km); S.veh.log.unshift({n:'Salida: '+trip.name+' (+'+km+' km)', date:today(), km:S.veh.km}); }
  if (st.fords) S.veh.log.unshift({n:'Hubo '+st.fords+' vadeos: revisa que el aceite de diferenciales y reductora no esté lechoso', date:today(), km:S.veh.km});
  fuelUse(st);
  if (x.f.troute){ const r={id:uid(), trip:trip.id, brk:sp.brk, name:trip.name, type:'dia', source:'track', geom:track, wps:[{lat:track[0][0],lng:track[0][1]},{lat:track.at(-1)[0],lng:track.at(-1)[1]}], created:trip.date}; analyze(r,true); S.routes.unshift(r); }
  if (!saveNow()){ // memoria llena: no se da por guardada; la grabación sigue a salvo y se ofrece el archivo
    S.trips=undo.trips; S.routes=undo.routes; S.veh.km=undo.km; S.veh.fuel=undo.fuel; S.veh.log=undo.log;
    const y=await modal('<h3>No cabe en la memoria del móvil</h3><p>La salida <b>no</b> se ha guardado en el diario. La grabación se conserva: al abrir la app te la volverá a ofrecer. Guarda ahora el archivo GPX y borra rutas o salidas antiguas.</p>', [['Cerrar',null],['Guardar GPX',1,'pri']]);
    if (y) await shareFile(trip.name+'.gpx', trackGPX(trip.name, track, trip.tT, trip.tE, trip.t0, trip.brk), 'application/gpx+xml'); return; }
  recClear(); toast('Salida guardada en el diario'); openTab('rutas'); openTrip(trip.id); }
const dayOf = t => { const d=new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
/* Saltos de GPS en salidas ya guardadas: hasta 5 puntos que se alejan más de 1 km en línea recta y vuelven al mismo sitio */
function findJump(g){ for (let i=1;i<g.length-1;i++){ if (dist(g[i-1],g[i])<1000) continue;
    for (let j=i;j<Math.min(i+5,g.length-1);j++) if (dist(g[j],g[j+1])>1000 && dist(g[i-1],g[j+1])<200){ let m=0; for (let k=i;k<=j+1;k++) m+=dist(g[k-1],g[k]); return {i, n:j-i+1, m:m-dist(g[i-1],g[j+1])}; } }
  return null; }
async function fixJump(t){ const r0=S.routes.find(r=>r.source==='track' && tripOf(r)===t); let g=decPoly(t.g), cut=0, j;
  while ((j=findJump(g))){ g.splice(j.i,j.n); t.tT?.splice(j.i,j.n); t.tE?.splice(j.i,j.n); if (t.brk) t.brk=t.brk.filter(b=>b<j.i||b>j.i+j.n).map(b=>b>j.i?b-j.n:b); cut+=j.m; }
  t.m=Math.max(0,t.m-cut); t.g=encPoly(g); t.sum=trackSum(g,t.tT,t.tE,t.brk);
  const tmp={geom:g, brk:t.brk}; analyze(tmp,true); if (NET.ways.size) Object.assign(t, {lv:tmp.stats.lv, asph:tmp.stats.asph, fords:tmp.stats.fords, ban:tmp.stats.ban, restr:tmp.stats.restr});
  if (r0){ r0.geom=g; r0.trip=t.id; r0.brk=t.brk; delete r0.elev; analyze(r0,true); }
  const km=Math.round(cut/1000), added=t.odo || S.veh.log.some(l=>l.n.startsWith('Salida: '+t.name+' (+'));
  if (km && added && +S.veh.km>=km){ S.veh.km=String(+S.veh.km-km); S.veh.log.unshift({n:'Corrección: salto de GPS en '+t.name+' (−'+km+' km)', date:today(), km:S.veh.km}); }
  saveNow(); drawRoute(activeRoute()); renderRutas(); toast(`Salto corregido: ${fmtKm(cut)} menos${km&&added?', también en el cuentakilómetros':''}`, 5000, true); }
let curTrip=null;
async function openTrip(id){ const t=S.trips.find(x=>x.id===id); if (!t) return; curTrip=t; const T=t.m||1, jump=findJump(decPoly(t.g));
  const imgs=await Promise.all(t.photos.map(async pid=>{ const b=await idb.get(pid).catch(()=>null); return b?`<img src="${URL.createObjectURL(b)}" alt="Foto de la salida">`:''; }));
  const x=await modal(`<h3>${esc(t.name)}</h3><small>${esc(t.date)} · ${fmtKm(t.m)} · ${fmtH(t.h||0)}${t.fords?' · '+t.fords+' vadeos':''}</small>
    ${sumHtml(t.sum||trackSum(decPoly(t.g), t.tT, t.tE, t.brk))}
    ${t.brk?.length?`<div class="warnbox dud">Tiene ${t.brk.length} hueco${t.brk.length>1?'s':''} sin GPS: esos kilómetros no están sumados.</div>`:''}
    ${jump?`<div class="warnbox dud"><b>Posible salto de GPS:</b> ${jump.n} punto${jump.n>1?'s se alejan':' se aleja'} en línea recta y vuelve${jump.n>1?'n':''} al mismo sitio (${fmtKm(jump.m)}). Si no fuiste hasta allí, pulsa «Corregir salto».</div>`:''}
    <div class="bar">${LV.map((l,i)=>t.lv?.[i]?`<i style="width:${t.lv[i]/T*100}%;background:${l.c}"></i>`:'').join('')}${t.asph?`<i style="width:${t.asph/T*100}%;background:${ASPH}"></i>`:''}</div>
    <label class="f"><span>Notas</span><textarea id="trN">${esc(t.notes||'')}</textarea></label>
    <div class="photos" id="trImgs">${imgs.join('')}</div>
    <label class="btn" style="display:grid;place-items:center;margin-top:8px">Añadir fotos<input type="file" id="trPh" accept="image/*" multiple hidden></label>`,
    [['Borrar','del','danger'],...(jump?[['Corregir salto','fix']]:[]),['GPX','gpx'],['Ver en el mapa','map'],['Seguir al revés','rev'],['Seguir','nav'],['Guardar',1,'pri']]);
  curTrip=null; if (!x) return;
  if (x.v==='del'){ const ok=await modal(`<p>¿Borrar la salida <b>${esc(t.name)}</b> y sus fotos?</p>`, [['Cancelar',null],['Borrar',1,'pri']]);
    if (ok){ for (const p of t.photos) idb.del(p).catch(()=>{}); S.trips=S.trips.filter(z=>z.id!==t.id); save(); renderRutas(); } return; }
  t.notes=x.f.trN; save();
  if (x.v==='fix') return fixJump(t);
  if (x.v==='gpx') return shareFile((t.name||'salida')+'.gpx', trackGPX(t.name, decPoly(t.g), t.tT, t.tE, t.t0, t.brk), 'application/gpx+xml');
  if (x.v==='nav' || x.v==='rev'){ let r={id:'trip-'+t.id, name:t.name, type:'dia', source:'track', geom:decPoly(t.g), brk:t.brk, wps:[], created:t.date}; if (x.v==='rev') r=reversedRoute(r); else analyze(r,true); return startNav(r); }
  if (x.v==='map'){ const r={geom:decPoly(t.g), brk:t.brk, wps:[], source:'track'}; analyze(r,true); drawRoute(r); map.fitBounds(L.latLngBounds(r.geom),{padding:[30,30]}); if (innerWidth<1000) setSheet('closed'); }
  renderRutas(); }
$('#mBody').addEventListener('change', async e=>{ if (e.target.id!=='trPh' || !curTrip) return; const t=curTrip;
  for (const f of e.target.files){ try { const b=await shrink(f); const pid=uid(); await idb.put(pid,b); t.photos.push(pid);
      const im=document.createElement('img'); im.src=URL.createObjectURL(b); im.alt='Foto de la salida'; $('#trImgs').appendChild(im); } catch { toast('No se ha podido guardar una foto'); } }
  save(); e.target.value=''; });
function tripsHtml(){ const tot=S.trips.reduce((a,t)=>a+t.m,0);
  return `<h3>Diario de salidas</h3><div class="list card">${S.trips.length?S.trips.map(t=>`<div class="it"><div class="grow"><b>${esc(t.name)}</b><br><small>${esc(t.date)} · ${fmtKm(t.m)}${t.photos.length?' · '+t.photos.length+' fotos':''}${t.fords?' · '+t.fords+' vadeos':''}</small></div><button class="btn sm" data-trip="${esc(t.id)}">Ver</button></div>`).join('')
    :'<p><small>Cuando termines una navegación con el GPS, la salida se guarda aquí con sus km, tramos, notas y fotos.</small></p>'}</div>${S.trips.length?`<small>${S.trips.length} salidas · ${fmtKm(tot)} en total</small>`:''}`; }

/* ---------- Zonas recomendadas y rutas sugeridas ---------- */
const ZONES=[
  ['Sierra Morena (Jaén y Córdoba)',[38.30,-3.95],'De octubre a mayo','Pistas anchas entre dehesas y olivares. Muchos cotos: ojo a las monterías en invierno.'],
  ['Montes de Toledo',[39.55,-4.35],'De octubre a mayo','Pistas de tierra y piedra entre fincas; muchas son privadas.'],
  ['Las Hurdes y Sierra de Gata (Cáceres)',[40.35,-6.35],'Otoño y primavera','Pistas de montaña con pendientes fuertes y vadeos en invierno.'],
  ['Sierra de los Filabres (Almería)',[37.25,-2.55],'De octubre a abril','Pistas secas de montaña y ramblas; en verano hace mucho calor.'],
  ['Monegros (Huesca y Zaragoza)',[41.55,-0.20],'Otoño, invierno y primavera','Caminos agrícolas y estepa; con lluvia el barro es muy pegajoso.'],
  ['Maestrazgo (Teruel y Castellón)',[40.50,-0.40],'De abril a noviembre','Pistas ganaderas entre muelas y barrancos.'],
  ['Serranía de Cuenca',[40.25,-1.95],'Primavera y otoño','Parque natural: muchas pistas tienen restricciones, revísalas antes.'],
  ['Pirineo aragonés (Ribagorza y Sobrarbe)',[42.35,0.25],'De junio a octubre','Pistas de alta montaña; nieve en invierno y muchas reguladas en verano.'],
  ['Montes de León (La Cabrera)',[42.25,-6.55],'De mayo a octubre','Pistas de pizarra y vadeos; nieve en invierno.'],
  ['Alentejo (Portugal)',[38.35,-7.80],'De octubre a mayo','Caminos de tierra entre alcornocales; en verano calor y riesgo de incendio.'],
  ['Trás-os-Montes (Portugal)',[41.70,-7.10],'De abril a octubre','Pistas de montaña entre aldeas; vadeos en primavera.']];
function zonesHtml(){ const m=new Date().getMonth()+1;
  return `<h3>Zonas recomendadas</h3><p><small>Zonas con muchas pistas. Pulsa “Ir” para ir allí y cargar sus pistas, y luego “Sugerir circular”. Las descripciones son orientativas.</small></p>
  <div class="list card">${ZONES.map((z,i)=>`<div class="it"><div class="grow"><b>${esc(z[0])}</b><br><small>Mejor época: ${esc(z[2])}. ${esc(z[3])}</small></div><button class="btn sm" data-zone="${i}">Ir</button></div>`).join('')}</div>`; }
async function goZone(i){ const z=ZONES[i]; if (innerWidth<1000) setSheet('closed'); map.setView(z[1], 12); await new Promise(r=>setTimeout(r,700)); loadZone(); }
async function suggest(){
  if (!NET.ways.size) return toast('Primero pulsa “Cargar zona” en el mapa');
  const x=await modal(`<h3>Sugerir ruta circular</h3><p><small>Sale del centro del mapa y vuelve al mismo sitio por las pistas cargadas, sin tramos con prohibición.</small></p>
    <label class="f"><span>Distancia aproximada</span><select id="sgKm"><option value="20">20 km</option><option value="40" selected>40 km</option><option value="70">70 km</option></select></label>
    <label class="f"><span>Dificultad máxima</span><select id="sgLv">${LV.map((l,i)=>`<option value="${i}" ${i===1?'selected':''}>${l.n} (${l.d.toLowerCase()})</option>`).join('')}</select></label>`, [['Cancelar',null],['Buscar',1,'pri']]);
  if (!x) return; toast('Buscando rutas…', 1500); await new Promise(r=>setTimeout(r,50));
  const km=+x.f.sgKm, lv=+x.f.sgLv, keep={...S.settings}; S.settings.maxLv=lv; S.settings.legal='evitar'; S.settings.preferTracks=true;
  const c=map.getCenter(), R=km*1000/7, opts=[];
  for (const [rot,RR] of [0,60,120,180,240,300].flatMap(a=>[[a,R],[a+30,R*.7]])){ const wps=[{lat:c.lat,lng:c.lng}];
    for (const a of [rot, rot+120, rot+240]){ const b=a*rad; wps.push({lat:c.lat+RR*Math.cos(b)/111320, lng:c.lng+RR*Math.sin(b)/(111320*Math.cos(c.lat*rad))}); }
    wps.push({lat:c.lat,lng:c.lng});
    const r={id:uid(), name:'Circular '+km+' km', type:'dia', wps:wps.map(w=>({...w,stage:false})), source:'plan', created:today()};
    buildRoute(r); const s=r.stats; if (!s.total || s.none>s.total*.25 || s.total<km*450 || s.total>km*2000) continue;
    opts.push({r, score:(s.total-s.asph-s.none)/s.total - Math.abs(s.total/1000-km)/km*.5}); }
  S.settings={...S.settings, maxLv:keep.maxLv, legal:keep.legal, preferTracks:keep.preferTracks};
  opts.sort((a,b)=>b.score-a.score); const top=opts.slice(0,3);
  if (!top.length) return modal('<h3>Sin resultados</h3><p>No he encontrado una circular con esas condiciones. Prueba otra distancia o dificultad, mueve el centro del mapa o carga más zona alrededor.</p>', [['Cerrar',null]]);
  const y=await modal(`<h3>Elige una ruta</h3>${top.map((o,i)=>`<div class="card"><b>Opción ${i+1}</b>${statsHtml(o.r)}</div>`).join('')}`, [['Cancelar',null], ...top.map((o,i)=>['Opción '+(i+1), i, 'pri'])]);
  if (!y) return; draft=top[y.v].r; draft.name='Circular '+fmtKm(draft.stats.total); S.active=null; drawRoute(draft); renderRutas(); openTab('rutas'); }

/* ---------- Grupo en directo (cifrado, sin cuentas) ---------- */
const BROKERS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt','wss://test.mosquitto.org:8081'];
const sosOn = () => !!S.sosAt && Date.now()-S.sosAt<3*36e5;
const mqPub = (cl, topic, msg, opt) => new Promise(res=>{ const t=setTimeout(()=>res(false), 6000); cl.publish(topic, msg, opt, e=>{ clearTimeout(t); res(!e); }); });
const LIVE={cl:null, key:null, topic:'', st:'off', timer:null, watch:null, sos:0, seen:{}};
async function deriveKey(code){ const enc=new TextEncoder(); const base=await crypto.subtle.importKey('raw', enc.encode(code.trim().toUpperCase()), 'PBKDF2', false, ['deriveKey','deriveBits']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2', salt:enc.encode('rutas4x4-grupo'), iterations:150000, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2', salt:enc.encode('rutas4x4-tema'), iterations:150000, hash:'SHA-256'}, base, 128);
  return {key, topic:'r4x4g/'+[...new Uint8Array(bits)].map(b=>b.toString(16).padStart(2,'0')).join('')}; }
async function seal(o){ const iv=crypto.getRandomValues(new Uint8Array(12)); const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, LIVE.key, new TextEncoder().encode(JSON.stringify(o))));
  const out=new Uint8Array(12+ct.length); out.set(iv); out.set(ct,12); return out; }
async function unseal(buf){ const u=new Uint8Array(buf); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:u.slice(0,12)}, LIVE.key, u.slice(12)))); }
function liveSet(st){ LIVE.st=st; const e=document.getElementById('lvSt'); if (e) e.outerHTML=liveBadge();
  const ch=$('#grpChip'); ch.hidden=!S.live.code; ch.textContent=st==='on'?'Grupo en directo':st==='conn'?'Conectando grupo…':'Grupo sin conexión'; ch.className='chip'+(st==='on'?'':' off'); }
const liveBadge=()=>`<span id="lvSt" class="st ${LIVE.st==='on'?'ok':LIVE.st==='conn'?'soon':'due'}">${LIVE.st==='on'?'Conectado':LIVE.st==='conn'?'Conectando…':'Sin conexión'}</span>`;
async function liveStart(){ if (!S.live.code) return;
  if (typeof mqtt==='undefined' || !crypto.subtle){ toast('El grupo en directo no funciona en este navegador'); return; }
  liveStop(true); const {key, topic}=await deriveKey(S.live.code); LIVE.key=key; LIVE.topic=topic; let bi=S.live.broker||0;
  const connect=()=>{ liveSet('conn'); let ok=false;
    const cl=mqtt.connect(BROKERS[bi], {clientId:'r4x4_'+S.live.id+'_'+uid().slice(0,4), clean:true, reconnectPeriod:8000, connectTimeout:12000, keepalive:45}); LIVE.cl=cl;
    cl.on('connect', ()=>{ ok=true; S.live.broker=bi; save(); liveSet('on'); cl.subscribe(topic+'/#', {qos:0}); liveTick(); });
    cl.on('message', async (tp, msg)=>{ try { onLive(await unseal(msg)); } catch {} });
    cl.on('offline', ()=>liveSet('off')); cl.on('reconnect', ()=>liveSet('conn')); cl.on('error', ()=>{});
    setTimeout(()=>{ if (!ok && LIVE.cl===cl){ cl.end(true); bi=(bi+1)%BROKERS.length; connect(); } }, 15000); };
  connect(); clearInterval(LIVE.timer); LIVE.timer=setInterval(liveTick, 20000);
  if (S.live.on && navigator.geolocation) LIVE.watch=navigator.geolocation.watchPosition(p=>{ if (p.coords.accuracy>200 && Date.now()-(S.lastPos?.t||0)<120000) return; S.lastPos={p:[p.coords.latitude,p.coords.longitude], t:Date.now(), v:p.coords.speed, acc:p.coords.accuracy}; }, ()=>{}, {enableHighAccuracy:true, maximumAge:10000}); }
function liveStop(keep){ try { LIVE.cl?.end(true); } catch {} LIVE.cl=null; clearInterval(LIVE.timer); if (LIVE.watch!=null) navigator.geolocation.clearWatch(LIVE.watch); LIVE.watch=null; liveSet('off'); if (!keep){ S.live.on=false; save(); } }
// Publica la posición si la compartes o si has pedido ayuda. Devuelve true solo cuando el servidor confirma que la tiene.
async function livePub(){ const cl=LIVE.cl, help=sosOn(); if (!cl?.connected || !(S.live.on || help)) return false; const l=S.lastPos; if (!l?.p) return false;
  return mqPub(cl, LIVE.topic+'/'+S.live.id, await seal({k:'pos', id:S.live.id, n:S.settings.name||'Sin nombre', p:l.p, t:l.t, v:l.v??null, sos:help?S.sosAt:0}), {qos:1, retain:true}); }
async function liveTick(){ const ok=await livePub(); if (ok && SOSV.wait && sosOn()){ SOSV.wait=false; toast('Aviso de SOS enviado al grupo', 6000, true); const e=$('#sosSt'); if (e) e.textContent='Aviso de SOS enviado al grupo'; } }
// Borra del servidor la última posición guardada
async function liveWipe(){ const cl=LIVE.cl; if (cl?.connected) await mqPub(cl, LIVE.topic+'/'+S.live.id, '', {qos:1, retain:true}); }
async function liveSend(o){ if (!LIVE.cl?.connected) return toast('No hay conexión con el grupo'); LIVE.cl.publish(LIVE.topic+'/x', await seal({...o, id:S.live.id, n:S.settings.name||'Sin nombre', t:Date.now()}), {qos:0}); toast('Enviado al grupo'); }
async function onLive(o){ if (!o || o.id===S.live.id) return;
  if (o.k==='pos' && !(Array.isArray(o.p) && o.p.length===2 && o.p.every(Number.isFinite) && Number.isFinite(o.t))) return;
  if (o.k==='pos'){ const i=S.mates.findIndex(m=>m.id===o.id); const m={id:o.id, name:o.n, p:o.p, t:o.t, live:true, sos:o.sos||0};
    const wasSos=i>=0 && S.mates[i].sos; if (i>=0) S.mates[i]=m; else S.mates.push(m); save(); drawMates();
    if (LIVE.fitOnce){ LIVE.fitOnce=false; map.setView(m.p, 14); }
    if (m.sos && m.sos!==wasSos && Date.now()-m.sos<3*36e5){ speak(m.name+' ha pedido ayuda'); try { navigator.vibrate?.([500,200,500,200,500]); } catch {}
      modal(`<h3>${esc(m.name)} pide ayuda</h3><div class="firebox">Posición: ${m.p[0].toFixed(5)}, ${m.p[1].toFixed(5)} · ${esc(new Date(m.t).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}))}</div>`, [['Cerrar',null],['Ver en el mapa',1,'pri']]).then(x=>{ if (x){ map.setView(m.p,15); setSheet('closed'); } }); }
    if (document.querySelector('.pane[data-p=grupo].on') && !$('#sheet').classList.contains('closed')) renderGrupo(); }
  if (o.k==='route' && Date.now()-o.t<6*36e5 && !LIVE.seen[o.t+o.id]){ LIVE.seen[o.t+o.id]=1;
    const x=await modal(`<h3>${esc(o.n)} comparte una ruta</h3><p><b>${esc(o.name)}</b></p>`, [['Ignorar',null],['Añadirla',1,'pri']]); if (x) importCode(o.code); } }
function newCode(){ const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b=crypto.getRandomValues(new Uint8Array(12)); const s=[...b].map(x=>A[x%A.length]).join(''); return s.slice(0,4)+'-'+s.slice(4,8)+'-'+s.slice(8); }
const ago=t=>{ const m=Math.round((Date.now()-t)/6e4); return m<1?'ahora':m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':'hace '+Math.round(m/1440)+' días'; };
function matesHtml(){ const me=S.lastPos?.p;
  return S.mates.length ? S.mates.map((m,i)=>`<div class="it"><div class="grow"><b>${esc(m.name)}</b>${m.sos&&Date.now()-m.sos<3*36e5?' <span class="st due">SOS</span>':''}<br><small>${m.live?'En directo, ':''}${ago(m.t)}${me?' · a '+fmtKm(dist(me,m.p)):''} · ${m.p[0].toFixed(4)}, ${m.p[1].toFixed(4)}</small></div><button class="btn sm" data-go="${i}">Ver</button><button class="btn sm danger" data-rm="${i}">Quitar</button></div>`).join('')
    : '<p><small>Aún no hay posiciones de compañeros.</small></p>'; }

/* ---------- SOS ---------- */
const posAge = l => { const m=Math.round((Date.now()-l.t)/6e4), hh=new Date(l.t).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
  return m<1?'de ahora mismo':m<60?`de hace ${m} min (${hh})`:m<1440?`de hace ${Math.round(m/60)} h (${hh})`:`de hace ${Math.round(m/1440)} día${m>=2160?'s':''} (${new Date(l.t).toLocaleDateString('es-ES',{day:'numeric',month:'short'})}, ${hh})`; };
// Pide una posición nueva y la guarda. Devuelve true si la consigue.
const freshPos = () => new Promise(res=>{ if (!navigator.geolocation) return res(false);
  navigator.geolocation.getCurrentPosition(q=>{ S.lastPos={p:[q.coords.latitude,q.coords.longitude], t:Date.now(), v:q.coords.speed, acc:q.coords.accuracy||null}; save(); res(true); }, ()=>res(false), {enableHighAccuracy:true, timeout:20000, maximumAge:0}); });
const SOSV={open:false, busy:false};
async function sosCancel(){ S.sosAt=0; SOSV.wait=false; saveNow(); const cl=LIVE.cl, l=S.lastPos; let ok=false;
  if (cl?.connected && l){ ok=await mqPub(cl, LIVE.topic+'/'+S.live.id, await seal({k:'pos', id:S.live.id, n:S.settings.name||'Sin nombre', p:l.p, t:l.t, v:null, sos:0}), {qos:1, retain:true}); if (!S.live.on) await liveWipe(); } return ok; }
function sosMsg(){ const l=S.lastPos, pos=l?`${l.p[0].toFixed(5)}, ${l.p[1].toFixed(5)}`:'desconocida';
  return `SOS 4x4: ${S.settings.name||''} necesito ayuda. Posición ${pos}${l?` https://www.openstreetmap.org/?mlat=${l.p[0].toFixed(5)}&mlon=${l.p[1].toFixed(5)} (GPS ${posAge(l)}${l.acc?', ±'+Math.round(l.acc)+' m':''})`:''}. Vehículo: ${S.veh.model}.`; }
function sosDraw(){ const e=$('#sosPos'); if (!e || !SOSV.open) return; const l=S.lastPos, old=l && Date.now()-l.t>3*6e4;
  e.innerHTML = `${l?`<b>${old?'Última posición conocida':'Tu posición'}: ${l.p[0].toFixed(5)}, ${l.p[1].toFixed(5)}</b><br><small>GPS ${esc(posAge(l))}${l.acc?' · precisión ±'+Math.round(l.acc)+' m':''}</small>`:'<b>Sin posición todavía</b>'}
    <br>${SOSV.busy?'Buscando tu posición actual…':old||!l?'<b>No es tu posición actual:</b> no hay señal GPS. Sal a un sitio despejado y pulsa «Actualizar posición».':'Posición actualizada.'}`;
  $('#sosSms').href='sms:?&body='+encodeURIComponent(sosMsg()); }
async function sosFix(){ SOSV.busy=true; sosDraw(); const ok=await freshPos(); SOSV.busy=false; sosDraw(); return ok; }
async function sosSend(){ const say=t=>{ const e=$('#sosSt'); if (e) e.textContent=t; toast(t, 6000, true); }; S.sosAt=Date.now(); saveNow(); const b=$('#sosGrp'); if (b) b.disabled=true;
  say('Enviando el aviso al grupo…'); const ok=await livePub(); if (b) b.disabled=false;
  say(ok ? 'Aviso de SOS enviado al grupo' : !S.lastPos ? 'NO enviado todavía: falta tu posición. Se enviará en cuanto haya GPS.' : 'NO enviado todavía: no hay conexión con el grupo. Se enviará al recuperar cobertura, con la app abierta. Llama al 112.'); SOSV.wait=!ok; }
async function sos(){ SOSV.open=true;
  const w=modal(`<h3>SOS</h3><div class="firebox" id="sosPos"></div><button class="btn sm" type="button" id="sosUp">Actualizar posición</button>
    <p>El 112 funciona con la cobertura de cualquier operador. Un SMS necesita muy poca señal y se envía en cuanto la haya.</p>
    <div class="row"><a class="btn pri" style="display:grid;place-items:center;background:#e03131;border-color:#e03131" href="tel:112">Llamar al 112</a><a class="btn" id="sosSms" style="display:grid;place-items:center" href="sms:">SMS con mi posición</a>${S.live.code?'<button class="btn" type="button" id="sosGrp">Avisar al grupo</button>':''}${sosOn()?'<button class="btn" type="button" id="sosOff">Ya estoy bien: cancelar aviso</button>':''}</div>
    <p id="sosSt" role="status">${sosOn()?'Tienes un aviso de SOS activo para el grupo.':''}</p>
    <p><small>Si no se abre el teléfono, marca el 112 y dicta las coordenadas de arriba.</small></p>
    <h3>Última posición conocida del grupo</h3><div class="list">${matesHtml().replace(/<button[^>]*>[^<]*<\/button>/g,'')}</div>`, [['Copiar mensaje','copy'],['Cerrar',null,'pri']]);
  Promise.resolve().then(()=>Promise.resolve()).then(()=>{ sosDraw(); sosFix(); });
  const x=await w; SOSV.open=false; if (x?.v==='copy') copyText(sosMsg()); }
$('#mBody').addEventListener('click', async e=>{ const id=e.target.id;
  if (id==='sosUp') sosFix(); if (id==='sosGrp') sosSend();
  if (id==='sosOff'){ const ok=await sosCancel();
    e.target.remove(); $('#sosSt').textContent=ok?'Aviso cancelado':'Cancelado en tu móvil, pero sin conexión el grupo puede seguir viéndolo.'; } });
/* ---------- Avisos: comunidad y riesgo meteorológico de incendio ---------- */
async function regionInfo(){ const box=$('#rgn'); if (!box) return; const c=map.getCenter(); box.innerHTML='<small>Buscando la comunidad de la zona del mapa…</small>';
  const q=`[out:json][timeout:25];is_in(${c.lat.toFixed(4)},${c.lng.toFixed(4)})->.a;area.a["boundary"="administrative"]["admin_level"~"^(2|4|6)$"];out tags;`;
  let d=null; for (const u of OVERPASS){ try { const r=await fetch(u,{method:'POST', body:'data='+encodeURIComponent(q), headers:{'Content-Type':'application/x-www-form-urlencoded'}}); if (r.ok){ d=await r.json(); break; } } catch {} }
  if (!d){ box.innerHTML='<small>No se puede saber la comunidad sin conexión.</small>'; return; }
  const by=l=>d.elements.find(e=>e.tags.admin_level===l)?.tags; const ct=by('2'), rg=by('4'), pv=by('6'); const pt=ct?.['ISO3166-1']==='PT';
  const nm=[rg?.['name:es']||rg?.name, pv?.['name:es']||pv?.name].filter(Boolean).join(' · ')||ct?.name||'desconocida';
  box.innerHTML=`<p>Zona del mapa: <b>${esc(nm)}</b></p><a class="btn" style="display:inline-grid;place-items:center" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent((pt?'restrições circulação caminhos florestais ':'restricciones circulación pistas forestales cortes ')+(rg?.name||ct?.name||''))}">Buscar cortes y restricciones de esta zona</a>
  <p><small>No existe un servicio público común con los cortes de pistas de todas las comunidades, así que esto busca los avisos oficiales de la tuya.</small></p>`; }
function fireMeteo(d, i){ const T=d.temperature_2m_max[i], H=d.relative_humidity_2m_min?.[i], W=d.wind_speed_10m_max[i]; let dry=0;
  for (let k=i-1;k>=0 && (d.precipitation_sum[k]||0)<1;k--) dry++;
  const sc=(T>=35?3:T>=30?2:T>=25?1:0)+(H==null?0:H<=15?3:H<=25?2:H<=35?1:0)+(W>=40?2:W>=25?1:0)+(T<20?0:dry>=10?2:dry>=5?1:0);
  const L=sc<=1?['Bajo','okbox']:sc<=3?['Moderado','warnbox']:sc<=5?['Alto','firebox']:sc<=7?['Muy alto','firebox']:['Extremo','firebox'];
  return {lv:L[0], cls:L[1], txt:`Máx. ${Math.round(T)} °C${H!=null?', humedad mínima '+Math.round(H)+' %':''}, viento ${Math.round(W)} km/h, ${dry} días sin llover.`}; }

/* ---------- Otras apps: Wikiloc, OsmAnd, Garmin ---------- */
function appsHtml(){ return `<h3>Wikiloc, OsmAnd y otras apps</h3><div class="card">
  <p><b>Traer una ruta de Wikiloc:</b> en la ruta de Wikiloc pulsa Descargar y elige GPX. ${IOS?'Guárdalo en Archivos y ábrelo aquí con “Importar GPX o KML” (en iPhone no se puede compartir directamente con esta app).':'En el móvil, comparte ese archivo y elige Rutas 4x4 (con la app instalada), o usa “Importar GPX o KML”.'} La app la colorea por tramos y comprueba la normativa.</p>
  <p><b>Llevar una ruta a Wikiloc, OsmAnd o Garmin:</b> abre la ruta y pulsa “Enviar a otra app (GPX)”. En el móvil se abre el menú de compartir; elige la app. En Wikiloc también puedes subirla desde su web con “Subir ruta”.</p>
  <div class="row"><a class="btn" style="display:grid;place-items:center" href="https://www.wikiloc.com" target="_blank" rel="noopener">Abrir Wikiloc</a><a class="btn" style="display:grid;place-items:center" href="https://osmand.net" target="_blank" rel="noopener">Abrir OsmAnd</a></div>
  <p><small>Wikiloc no tiene una conexión abierta para otras apps, por eso el intercambio se hace con archivos GPX, que es su formato.</small></p></div>`; }
async function sharedIn(){ if (!/[?&]shared=1/.test(location.search)) return; history.replaceState(null,'',location.pathname);
  const c=await cacheOpen('r4x4-share'); if (!c) return; for (const k of await c.keys()){ const r=await c.match(k); const name=decodeURIComponent(k.url.split('/').pop()); importText(await r.text(), name); await c.delete(k); }
  openTab('rutas'); }

/* ---------- Grabación de recorridos: guardado continuo, pausa y vuelta por el track ---------- */
const RECK='r4x4.rec';
function simplify(g, tol){ const n=g.length; if (n<3) return g.map((_,i)=>i); const keep=new Uint8Array(n); keep[0]=keep[n-1]=1; const st=[[0,n-1]];
  while (st.length){ const [a,b]=st.pop(); let md=0, mi=-1; for (let i=a+1;i<b;i++){ const d=segDist(g[i],g[a],g[b]); if (d>md){ md=d; mi=i; } }
    if (md>tol && mi>0){ keep[mi]=1; st.push([a,mi],[mi,b]); } }
  const out=[]; for (let i=0;i<n;i++) if (keep[i]) out.push(i); return out; }
function recData(){ return {g:NV.track.slice(), tT:NV.tT.slice(), tE:NV.tE.slice(), brk:NV.brk.slice(), t0:NV.t0, done:NV.done, end:Date.now(), pausedMs:NV.pausedMs}; }
function recSave(force){ if (!NV.on || NV.demo) return; if (!force && Date.now()-(NV.recT||0)<5000) return; NV.recT=Date.now();
  try { localStorage.setItem(RECK, JSON.stringify({t0:NV.t0, g:encPoly(NV.track), tT:NV.tT, tE:NV.tE, brk:NV.brk, pausedMs:NV.pausedMs, done:NV.done, route:NV.back?null:((NV.before?NV.before.r:NV.route)?.id||null), at:Date.now()})); NV.recFull=false; }
  catch { if (!NV.recFull){ NV.recFull=true; toast('Memoria llena: la grabación sigue, pero se perderá si se cierra la app. Termina y guarda el GPX.', 9000, true); speak('Atención: no queda memoria para proteger la grabación'); } } }
function recPending(){ try { const x=JSON.parse(localStorage.getItem(RECK)); return !!(x && x.g && x.done>=50); } catch { return false; } }
function recClear(){ try { localStorage.removeItem(RECK); } catch {} }
function recUi(){ const b=$('#hPause'); if (!b) return; b.textContent=NV.paused?'Seguir':'Pausa'; b.classList.toggle('on', !!NV.paused);
  $('#hRec').textContent = NV.demo ? 'Simulación: no se graba' : NV.paused ? 'Grabación en pausa' : NV.back ? 'Volviendo por tu recorrido · grabando' : 'Grabando'; $('#hRec').classList.toggle('paused', !!NV.paused||NV.demo);
  $('#hBack').classList.toggle('on', !!NV.back); }
async function recResume(){ if (NV.on) return; let x=null; try { x=JSON.parse(localStorage.getItem(RECK)); } catch {} if (!x || !x.g) return;
  const g=decPoly(x.g); if (g.length<3 || x.done<50 || Date.now()-x.at>30*864e5){ recClear(); return; }
  const v=await modal(`<h3>Tienes una grabación sin terminar</h3><p>${fmtKm(x.done)} grabados, empezó el ${esc(new Date(x.t0).toLocaleString('es-ES',{weekday:'long', hour:'2-digit', minute:'2-digit'}))}. No se ha perdido nada: el recorrido se guarda solo mientras conduces.</p>`,
    [['Descartar','del','danger'],['Guardar en el diario','save'],['Seguir grabando',1,'pri']]);
  if (!v) return;
  if (v.v==='del'){ const y=await modal(`<h3>¿Descartar la grabación?</h3><p>Se perderán ${fmtKm(x.done)}. No se puede deshacer.</p>`, [['No, volver',null],['Sí, descartar',1,'danger']]); if (y) recClear(); else return recResume(); return; }
  const rec={g, tT:x.tT||[], tE:x.tE||[], brk:x.brk||[], pausedMs:x.pausedMs||0, t0:x.t0, done:x.done, at:x.at, end:x.t0+((x.tT||[]).at(-1)||0)*1000};
  if (v.v==='save') return saveTripDialog(rec, null);
  const r=x.route ? S.routes.find(z=>z.id===x.route) : null; startNav(r||null, rec); }
function reversedRoute(r){ const x={id:(r.id||uid())+'-rev', name:(r.name||'Ruta')+' (al revés)', type:r.type||'dia', source:'track', geom:r.geom.slice().reverse(), brk:(r.brk||[]).map(b=>r.geom.length-b).reverse(), wps:(r.wps||[]).slice().reverse(), created:r.created||today()}; analyze(x,true); return x; }
async function goBack(){ if (!NV.on || NV.demo) return;
  if (NV.back){ const x=await modal('<p>¿Dejar de volver por tu recorrido?</p>', [['No',null],['Sí, dejar de volver',1,'pri']]); if (!x) return;
    NV.back=false; setNavRoute(null); drawRoute(activeRoute()); recUi(); return; }
  if (NV.track.length<3 || NV.done<60) return toast('Todavía no hay recorrido grabado para volver', 2500, true);
  const x=await modal(`<h3>Volver por donde has venido</h3><p>Te guío de vuelta por tu propio recorrido (${fmtKm(NV.done)}) hasta el punto de salida, con indicaciones y avisos. La grabación sigue.</p>`, [['Cancelar',null],['Volver al inicio',1,'pri']]);
  if (!x) return;
  const sp=simplifyParts(NV.track, NV.brk, 3), g=sp.keep.map(i=>NV.track[i]).reverse();
  const r={id:'vuelta', brk:sp.brk.map(b=>g.length-b).reverse(), name:'Vuelta por tu recorrido', type:'dia', source:'track', geom:g, wps:[], created:today()}; analyze(r,true);
  NV.back=true; NV.before=null; $('#hRoad').classList.remove('on'); setNavRoute(r); recUi(); NV.follow=true; $('#hFollow').classList.add('on'); if (NV.last) camera(NV.last, S.lastPos?.v);
  if (NV.lastRaw) onPos(NV.lastRaw); speak('Vuelta activada. Sigue tu recorrido hasta el punto de salida', true); }
function trkSegs(g, tT, tE, t0, brk){ const cut=[0, ...(brk||[]), g.length]; let o='';
  for (let k=1;k<cut.length;k++){ let q=''; for (let i=cut[k-1];i<cut[k];i++){ const p=g[i];
      q+=`<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}">${tE?.[i]!=null?`<ele>${tE[i]}</ele>`:''}${t0&&tT?.[i]!=null?`<time>${new Date(t0+tT[i]*1000).toISOString()}</time>`:''}</trkpt>\n`; }
    if (q) o+='<trkseg>\n'+q+'</trkseg>'; }
  return o; }
function trackGPX(name, g, tT, tE, t0, brk){
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Rutas 4x4" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(name||'Salida 4x4')}</name></metadata>\n<trk><name>${esc(name||'Salida 4x4')}</name>${trkSegs(g, tT, tE, t0, brk)}</trk>\n</gpx>`; }
$('#hPause').onclick=()=>{ NV.paused=!NV.paused; if (NV.paused) NV.pauseT=Date.now(); else { NV.pausedMs+=Date.now()-NV.pauseT; NV.needBrk=true; } recUi(); recSave(true); speak(NV.paused?'Grabación en pausa':'Grabación reanudada'); };
$('#hBack').onclick=goBack;
$('#hMore').onclick=()=>{ const h=$('#hudB .hudbtns'); h.classList.toggle('more'); $('#hMore').textContent=h.classList.contains('more')?'Menos':'Más'; hudSeg($('#hSeg').innerHTML); };

/* ---------- Golpe o vuelco ----------
   Vuelco: el móvil cambia más de 60° respecto a su postura en el soporte durante 3 s, justo después de ir en marcha, y el coche queda parado.
   Golpe: más de 4 g y el coche se para en los 10 s siguientes. Cuenta atrás de 60 s; si nadie responde, SOS al grupo. Una app web no puede llamar ni mandar SMS sola. */
const CR={on:false, g:null, base:null, t:0, t0:0, tilt:0, hit:0, hitV:0, moved:0, v:null, vt:0, touch:0, timer:null, left:0, open:false, asked:false,
  speed(v, t){ if (v==null) return; CR.v=v; CR.vt=t; if (v>1.5) CR.moved=t; if (CR.hit && t-CR.hit<12000 && v<1 && CR.hitV>4) crashAlarm('un golpe fuerte'); }};
const vLen=a=>Math.hypot(a[0],a[1],a[2]), vAng=(a,b)=>Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/((vLen(a)*vLen(b))||1))))/rad;
function onMotion(e){ const q=e.accelerationIncludingGravity; if (!q || q.x==null) return; const a=[q.x,q.y,q.z], now=Date.now(), dt=CR.t?Math.min(1,(now-CR.t)/1000):.02; CR.t=now; if (!CR.t0) CR.t0=now;
  if (!CR.g){ CR.g=a; CR.base=a; return; }
  const l=e.acceleration, dyn=l && l.x!=null ? Math.hypot(l.x,l.y,l.z) : vLen(a.map((x,i)=>x-CR.g[i]));
  const mix=(o,k)=>o.map((x,i)=>x+(a[i]-x)*k); CR.g=mix(CR.g, 1-Math.exp(-dt/.7));
  if (dyn>40 && (CR.v||0)>=0 && now-CR.vt<8000){ if (!CR.hit || now-CR.hit>12000) CR.hitV=CR.v||0; CR.hit=now; }
  const ang=vAng(CR.g, CR.base); if (ang<35) CR.base=CR.base.map((x,i)=>x+(CR.g[i]-x)*(1-Math.exp(-dt/(now-CR.t0<15000?3:90))));
  if (ang>60){ CR.tilt=CR.tilt||now; if (now-CR.tilt>3000 && CR.tilt-CR.moved<10000 && CR.moved && (CR.v==null || CR.v<1.5 || now-CR.vt>5000) && now-CR.touch>10000) crashAlarm('un vuelco'); if (now-CR.tilt>30000){ CR.base=CR.g; CR.tilt=0; } }
  else CR.tilt=0; }
document.addEventListener('pointerdown', ()=>{ CR.touch=Date.now(); }, true);
// En iPhone hay que pedir permiso para el sensor de movimiento, siempre a partir de un toque
async function crashStart(){ if (!S.settings.crash || CR.on || typeof DeviceMotionEvent==='undefined') return false;
  try { if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission()!=='granted'){ toast('Sin permiso de movimiento: la detección de golpes no está activa.', 5000, true); return false; } } catch { /* sin toque previo iOS no pregunta: se reintenta con el siguiente toque */ if (NV.on && !CR.asked){ CR.asked=true; toast('Toca la pantalla para activar la detección de golpes', 6000, true); addEventListener('click', ()=>{ if (NV.on) crashStart(); }, {once:true}); } else toast('La detección de golpes no está activa: el móvil no da permiso al sensor.', 5000, true); return false; }
  Object.assign(CR, {on:true, g:null, base:null, t:0, t0:0, tilt:0, hit:0, moved:0}); addEventListener('devicemotion', onMotion); return true; }
function crashStop(){ CR.on=false; removeEventListener('devicemotion', onMotion); if (CR.open && !CR.done) crashClose(); }
function beep(){ try { const A=CR.ac=CR.ac||new (window.AudioContext||window.webkitAudioContext)(); A.resume?.(); const o=A.createOscillator(), g=A.createGain(); o.frequency.value=980; g.gain.value=.4; o.connect(g).connect(A.destination); o.start(); o.stop(A.currentTime+.25); } catch {} }
function crashAlarm(what){ if (CR.open || !NV.on) return; Object.assign(CR, {open:true, done:false, hit:0, tilt:0, left:60, end:Date.now()+60000}); $('#crash').hidden=false;
  const grp=S.live.code; $('#crTxt').textContent=`He detectado ${what}. ${grp?'Si no respondes, avisaré a tu grupo con tu posición.':'No tienes grupo creado: no puedo avisar a nadie. Si necesitas ayuda, llama al 112.'}`; $('#crSms').href='sms:?&body='+encodeURIComponent(sosMsg()); $('#crNow').hidden=!grp;
  speak(`He detectado ${what}. ¿Estás bien?`, true); buzz('ban'); clearInterval(CR.timer); const tick=()=>{ CR.left=Math.max(0, Math.ceil((CR.end-Date.now())/1000)); $('#crN').textContent=CR.left; if (CR.left%2===0) beep(); if (CR.left && CR.left%15===0) speak('¿Estás bien? Pulsa Estoy bien', true); if (!CR.left) crashFire(); }; tick(); CR.timer=setInterval(tick, 1000); }
async function crashFire(){ if (CR.done) return; CR.done=true; clearInterval(CR.timer); $('#crN').textContent='SOS'; $('#crNow').hidden=true; const fresh=freshPos();
  if (!S.live.code){ $('#crTxt').textContent='Llama al 112 o manda un SMS con tu posición. No hay grupo al que avisar.'; speak('Llama al 112', true); return; }
  $('#crTxt').textContent='Avisando al grupo…'; await Promise.race([fresh, new Promise(r=>setTimeout(r,6000))]); S.sosAt=Date.now(); saveNow(); const ok=await livePub(); SOSV.wait=!ok; $('#crSms').href='sms:?&body='+encodeURIComponent(sosMsg());
  $('#crTxt').textContent=ok?'Tu grupo ha recibido el aviso con tu posición. Llama también al 112.':'Sin conexión: el aviso al grupo NO ha salido. Se enviará si vuelve la cobertura. Prueba a llamar al 112.'; speak(ok?'Aviso enviado al grupo. Llama también al 112':'No hay conexión. Intenta llamar al 112', true); }
function crashClose(){ CR.open=false; clearInterval(CR.timer); $('#crash').hidden=true; Object.assign(CR, {base:CR.g, tilt:0, hit:0, moved:0}); }
$('#crOk').onclick=async()=>{ const sent=CR.done && sosOn(); crashClose(); speak('De acuerdo. Sigo grabando', true); if (sent) sosCancel(); };
$('#crNow').onclick=crashFire;

/* ---------- Combustible ---------- */
const num=x=>{ const v=parseFloat(String(x??'').replace(',','.')); return v>0?v:0; };
function fuelNeed(st){ const v=S.veh, c=num(v.cons), o=num(v.consOff)||c*1.4; return c ? (st.asph*c+(st.total-st.asph)*o)/1e5 : 0; }
const fuelReady=()=>num(S.veh.tank) && num(S.veh.cons) && S.veh.fuel!=null;
function fuelState(st){ if (!fuelReady() || !st?.total) return null; const need=fuelNeed(st), have=+S.veh.fuel; return {need, have, safe:need*1.25+num(S.veh.tank)*.08, ok:have>=need*1.25+num(S.veh.tank)*.08, dry:have<need}; }
function gasOnRoute(r){ const c=cum(r.geom), st=Math.max(1,Math.floor(r.geom.length/400)), o=[]; for (const p of NET.pois) if (p.k==='gaso'){ let b=Infinity, m=0; for (let i=0;i<r.geom.length;i+=st){ const d=dist(p.p,r.geom[i]); if (d<b){ b=d; m=c[i]; } } if (b<5000) o.push({n:p.t?.name||p.t?.brand||'Gasolinera', d:b, m}); } return o.sort((a,b)=>a.m-b.m).slice(0,3); }
function fuelHtml(r){ const s=r.stats; if (!s?.total) return ''; const f=fuelState(s); if (!f) return '<p><small>¿Te llega el depósito? Rellena capacidad, consumo y nivel en Vehículo.</small> <button class="link" id="rFuel">Ir a Vehículo</button></p>';
  const L=x=>x<10?x.toFixed(1):x.toFixed(0), gas=f.ok?[]:gasOnRoute(r);
  return `<div class="${f.ok?'okbox':'warnbox'}"><b>${f.ok?'El depósito te llega':f.dry?'El depósito NO te llega':'Vas justo de combustible'}.</b> La ruta gasta unos ${L(f.need)} L y llevas unos ${L(f.have)} L${f.ok?'':`; para ir con margen, sal con ${L(f.safe)} L`}.${f.ok?'':gas.length?'<br>Gasolineras cerca: '+gas.map(g=>`${esc(g.n)} (km ${(g.m/1000).toFixed(0)}, a ${fmtKm(g.d)} de la ruta)`).join(' · '):'<br>No hay gasolineras a menos de 5 km de la ruta en los datos cargados.'}</div>`; }
function fuelWarn(r){ const f=fuelState(r.stats); if (f && !f.ok) setTimeout(()=>{ if (NV.route===r){ const t=f.dry?'Atención: el combustible no llega para esta ruta':'Vas justo de combustible para esta ruta'; toast(t, 6000, true); speak(t); } }, 4000); }
function fuelUse(st){ if (!fuelReady()) return; S.veh.fuel=Math.max(0, +S.veh.fuel-fuelNeed(st)); }

/* ---------- Avisos de cercanía: caminos prohibidos, barreras y espacios protegidos (voz y vibración) ---------- */
const VIB={ban:[600,200,600,200,600], area:[300,150,300,150,300], warn:[250,120,250], info:[150]};
function buzz(kind){ if (S.settings.vibrate===false) return; try { navigator.vibrate?.(VIB[kind]||VIB.info); } catch {} }
const PX={cur:null, t:0, p:null, said:new Map(), inA:null, timer:null};
function proxReset(){ PX.t=0; PX.p=null; PX.said.clear(); PX.inA=null; PX.cur=null; }
function proxAlert(key, text, kind, ttl, short){ const last=PX.said.get(key); if (last && Date.now()-last<ttl) return false; PX.said.set(key, Date.now());
  buzz(kind); speak(text, kind==='ban'||kind==='area');
  const e=$('#hProx'); e.hidden=false; e.className='hudalert prox '+kind; e.textContent=short||text; clearTimeout(PX.timer); PX.timer=setTimeout(()=>{ e.hidden=true; }, 15000); return true; }
const fwd=(p, h, m)=>[p[0]+m*Math.cos(h*rad)/111320, p[1]+m*Math.sin(h*rad)/(111320*Math.cos(p[0]*rad))];
const ahead=(p, q, h)=>Math.abs(((brg(p,q)-h+540)%360)-180)<55;
const BARR={gate:'una puerta o portón', chain:'una cadena', lift_gate:'una barrera', swing_gate:'una barrera', bollard:'bolardos', block:'bloques', jersey_barrier:'bloques', fence:'una valla', cattle_grid:'un paso canadiense'};
function proxCheck(p, spd, head){
  if (S.settings.prox===false || (!NET.ways.size && !NET.areas.length)) return;
  if (PX.p && dist(PX.p,p)<12 && Date.now()-PX.t<4000) return; PX.p=p; PX.t=Date.now();
  const moving = spd==null || spd>0.8;
  const cur = NET.ways.size ? matchWay(p, 18) : null;
  PX.cur=cur;
  if (cur){ const lg=cur.c.legal;
    if (lg.s==='no') proxAlert('on'+(cur.vp ? 'vp'+cur.vp.n : cur.id), 'Atención: estás en un camino con prohibición de circular'+(lg.why?': '+lg.why.toLowerCase():'')+'. Da la vuelta si no tienes autorización.', 'ban', 300000, 'Camino prohibido'+(lg.why?': '+lg.why.toLowerCase():''));
    else if (lg.s==='restr') proxAlert('onr'+(cur.vp ? 'vp'+cur.vp.n : lg.why), 'Camino a revisar: '+(lg.why||'comprueba la señal a la entrada')+'.', 'warn', 864e5, 'A revisar: mira la señal')/* una vez por motivo y salida; después queda escrito en el panel */; }
  if (moving && NET.ways.size){ let jb=null, jd=Infinity, bb=null, bd=Infinity;
    for (const [wid,i] of nearby(p,2)){ const w=NET.ways.get(wid); if (!w) continue; const q=w.g[i], id=w.n[i]; const d=dist(p,q); if (d>200 || d<10 || !ahead(p,q,head)) continue;
      if (w.c.legal.s==='no' && w!==cur && (NET.adj.get(id)||[]).some(e=>e.w!==w.id && NET.ways.get(e.w)?.c.legal.s!=='no') && d<jd){ jd=d; jb=id; }
      const br=NET.barriers.get(id); if (br && (!cur || cur.n.includes(id)) && d<bd && br.t.barrier!=='cattle_grid'){ bd=d; bb={id, t:br.t}; } }
    if (!NV.route || NV.off){ let fd=Infinity, fi=null; for (const f of NET.fords){ const d=dist(p,f.p); if (d<200 && d>10 && d<fd && ahead(p,f.p,head) && (!cur || cur.n.includes(f.id) || cur.g.some((q,i)=>i && segDist(f.p,cur.g[i-1],q)<15))){ fd=d; fi=f; } }
      if (fi) proxAlert('f'+fi.id, `A ${fmtD(fd)}, vadeo. Comprueba la profundidad a pie.`, 'info', 6e5, `A ${fmtD(fd)}: vadeo`);
      let sw=null, sd=Infinity; for (const [wid,i] of nearby(p,2)){ const w=NET.ways.get(wid); if (!w || w===cur || (i && i!==w.n.length-1)) continue; const inc=Math.abs(parseFloat(String(w.t.incline||'').replace('%',''))), d=dist(p,w.g[i]);
        if (inc>=15 && d<200 && d>10 && d<sd && ahead(p,w.g[i],head) && (!cur || cur.n.includes(w.n[i]))){ sd=d; sw={w, inc}; } }
      if (sw) proxAlert('s'+sw.w.id, `A ${fmtD(sd)}, pendiente fuerte, del ${Math.round(sw.inc)} por ciento.`, 'warn', 6e5, `A ${fmtD(sd)}: pendiente fuerte (${Math.round(sw.inc)}%)`); }
    if (jb!=null) proxAlert('j'+jb, `A ${fmtD(jd)}, cruce con un camino prohibido a vehículos. No lo tomes.`, 'ban', 600000);
    if (bb) proxAlert('b'+bb.id, `A ${fmtD(bd)} hay ${BARR[bb.t.barrier]||'una barrera'} en el camino${bb.t.access==='no'||bb.t.motor_vehicle==='no'?': no se puede pasar con el coche':''}.`, 'warn', 600000); }
  if (NET.areas.length){ const now=new Set(inAreas(p).map(a=>a.id)), first=PX.inA==null;
    for (const a of NET.areas){ if (!now.has(a.id) || PX.inA?.has(a.id)) continue;
      proxAlert('in'+a.id, `${first?'Estás dentro de':'Entras en'} ${a.nat?'el parque nacional':'un espacio protegido'}: ${a.name}. Circula solo por pistas autorizadas y sin salir del camino.`, a.nat?'ban':'area', 1800000, `${first?'Dentro de':'Entras en'} ${a.name}`); }
    for (const id of PX.inA||[]) if (!now.has(id)){ const a=NET.areas.find(x=>x.id===id); if (a) proxAlert('out'+id, 'Sales de '+a.name+'.', 'info', 1800000); }
    if (moving) for (const a of inAreas(fwd(p, head, 250))) if (!now.has(a.id)) proxAlert('near'+a.id, `A unos 250 metros entras en ${a.nat?'el parque nacional':'el espacio protegido'} ${a.name}.`, a.nat?'ban':'area', 1800000);
    PX.inA=now; } }

/* ---------- Mapas sin conexión: descarga guiada ---------- */
S.offAreas = S.offAreas || [];
const OFFL = {mtn:'Mapa IGN', pnoa:'Ortofoto', ignbase:'IGN Base'}, KB = {mtn:22, pnoa:28, ignbase:18};
const OFF = {on:false, layer:'mtn', z:15, busy:false, stop:false, prevBase:null, shapes:L.layerGroup()};
const gridRange=(b,z)=>{ const n=2**z, y=la=>Math.floor((1-Math.log(Math.tan(la*rad)+1/Math.cos(la*rad))/Math.PI)/2*n);
  return [Math.floor((b[1]+180)/360*n), Math.floor((b[3]+180)/360*n), y(b[2]), y(b[0])]; };
function tilesOfArea(a){ const out=[], z1=Math.min(a.z, BASES[a.layer].offMax);
  if (a.kind!=='route'){ for (let z=9; z<=z1; z++){ const [x0,x1,y0,y1]=gridRange(a.b,z); for (let x=x0;x<=x1;x++) for (let y=y0;y<=y1;y++) out.push([z,x,y]); } return out; }
  const g=decPoly(a.g), seen=new Set();
  for (let z=9; z<=z1; z++){ const n=2**z, r=z<=12?0:1;
    const cells=[]; for (let i=0;i<g.length;i++){ const p=g[i]; cells.push(p); if (i){ const d=dist(g[i-1],p), k=Math.ceil(d/300); for (let j=1;j<k;j++) cells.push([g[i-1][0]+(p[0]-g[i-1][0])*j/k, g[i-1][1]+(p[1]-g[i-1][1])*j/k]); } }
    for (const p of cells){ const [x,,y]=gridRange([p[0],p[1],p[0],p[1]], z); for (let dx=-r;dx<=r;dx++) for (let dy=-r;dy<=r;dy++){ const k=z+'/'+(x+dx)+'/'+(y+dy); if (!seen.has(k)){ seen.add(k); out.push([z,x+dx,y+dy]); } } } }
  return out; }
function dataChunks(b){ const la=b[2]-b[0], lo=b[3]-b[1]; const nx=Math.max(1,Math.ceil(lo/0.45)), ny=Math.max(1,Math.ceil(la/0.45)); const out=[];
  for (let i=0;i<ny;i++) for (let j=0;j<nx;j++) out.push([b[0]+la*i/ny, b[1]+lo*j/nx, b[0]+la*(i+1)/ny, b[1]+lo*(j+1)/nx].map(x=>x.toFixed(4)).join(','));
  return out; }
function routeChunks(g){ const out=[]; let bb=null; const close=()=>{ if (bb) out.push([bb[0]-.01,bb[1]-.01,bb[2]+.01,bb[3]+.01].map(x=>x.toFixed(4)).join(',')); bb=null; };
  for (const p of g){ const nb=bb?[Math.min(bb[0],p[0]),Math.min(bb[1],p[1]),Math.max(bb[2],p[0]),Math.max(bb[3],p[1])]:[p[0],p[1],p[0],p[1]];
    if (bb && (nb[2]-nb[0]+.02)*(nb[3]-nb[1]+.02)>0.2){ close(); bb=[p[0],p[1],p[0],p[1]]; } else bb=nb; }
  close(); return out; }
function frameBounds(){ const f=$('#dlFrame').getBoundingClientRect(), m=map.getContainer().getBoundingClientRect();
  const a=map.containerPointToLatLng([f.left-m.left, f.bottom-m.top]), c=map.containerPointToLatLng([f.right-m.left, f.top-m.top]);
  return [a.lat, a.lng, c.lat, c.lng]; }
function offEstimate(a){ const n=tilesOfArea(a).length; return {n, mb:Math.max(1,Math.round(n*KB[a.layer]/1024))}; }
function offDraw(){ OFF.shapes.clearLayers(); for (const a of S.offAreas){ const st={color:'#2f9e44', weight:2, dashArray:'6 6', fill:false, interactive:false};
    OFF.shapes.addLayer(a.kind==='route' ? L.polyline(decPoly(a.g), {...st, weight:14, opacity:.35, dashArray:null}) : L.rectangle([[a.b[0],a.b[1]],[a.b[2],a.b[3]]], st)); } }
function offListHtml(){ if (!S.offAreas.length) return '<p><small>Todavía no has descargado ninguna zona. Pulsa <b>Descargar una zona</b>, encuadra el mapa y listo: el mapa, las pistas y la normativa quedan guardados en el móvil.</small></p>';
  return `<div class="list card">${S.offAreas.map(a=>`<div class="it"><div class="grow"><b>${esc(a.name)}</b><br><small>${esc(OFFL[a.layer]||'')} · ${a.n} teselas (≈${a.mb} MB) · ${esc(a.date)}${a.fail?` · <span style="color:var(--r)">faltan ${a.fail}</span>`:''}</small></div><button class="btn sm" data-offgo="${a.id}">Ver</button><button class="btn sm" data-offup="${a.id}">Actualizar</button><button class="btn sm danger" data-offdel="${a.id}">Borrar</button></div>`).join('')}</div>`; }
function offRender(){ const e=$('#dlBar'); if (!e) return; requestAnimationFrame(()=>document.documentElement.style.setProperty('--dlb', (e.offsetHeight||300)+'px'));
  if (OFF.busy){ e.innerHTML=`<b>${esc(OFF.phase||'Descargando…')}</b><div class="prog"><i style="width:${OFF.pct||0}%"></i></div><small>${esc(OFF.lab||'')}</small><small>Puedes mover el mapa mientras tanto. No cierres la app.</small><div class="row"><button class="btn danger" id="dlStop">Parar</button></div>`; return; }
  if (OFF.done){ const a=OFF.done; e.innerHTML=`<b>Listo: esta zona ya funciona sin cobertura</b><p><small>${a.n-a.fail} teselas de mapa${a.zones?' · pistas y normativa de '+a.zones+' bloque'+(a.zones>1?'s':''):''}${a.fail?` · ${a.fail} teselas fallidas (pulsa Actualizar más tarde)`:''}.</small></p><label class="f"><span>Nombre de la zona</span><input id="dlName" value="${esc(a.name)}"></label><div class="row"><button class="btn pri" id="dlOk">Hecho</button></div>`; return; }
  const b=frameBounds(), est=offEstimate({b, layer:OFF.layer, z:OFF.z}), big=est.n>15000;
  e.innerHTML=`<b>Descargar para usar sin cobertura</b>
  <p class="dlstep"><span>1</span>Mueve y amplía el mapa hasta que la zona quede dentro del recuadro verde.</p>
  <p class="dlstep"><span>2</span>Elige mapa y detalle, y pulsa Descargar.</p>
  <div class="seg" id="dlLayer">${['mtn','pnoa'].map(k=>`<button data-v="${k}" class="${OFF.layer===k?'on':''}">${OFFL[k]}</button>`).join('')}</div>
  <div class="seg" id="dlZoom" style="margin-top:6px">${[[14,'Normal'],[15,'Alto'],[16,'Máximo']].map(([z,n])=>`<button data-v="${z}" class="${OFF.z===z?'on':''}">${n}</button>`).join('')}</div>
  <p style="margin:8px 0 4px">${big?`<b style="color:var(--r)">La zona es demasiado grande para este detalle (${est.n} teselas). Amplía el mapa o baja el detalle.</b>`:`<b>≈ ${est.mb} MB</b> · ${est.n} teselas de mapa + pistas, normativa y puntos de interés`}</p>
  <div class="row"><button class="btn" id="dlCancel">Cerrar</button><button class="btn pri" id="dlGo" ${big?'disabled':''}>Descargar</button></div>
  ${S.offAreas.length?`<small>${S.offAreas.length} zona${S.offAreas.length>1?'s':''} descargada${S.offAreas.length>1?'s':''} (en verde en el mapa). Las gestionas en Ajustes.</small>`:''}`; }
function offOpen(){ if (NV.on) return toast('Termina la navegación para descargar zonas', 2500, true); OFF.on=true; OFF.done=null; if (innerWidth<1000) setSheet('closed'); openTab('mapa');
  if (map.setBearing) map.setBearing(0); document.body.classList.add('dlmode'); $('#fabOff').classList.add('on'); $('#dl').hidden=false; offDraw(); OFF.shapes.addTo(map); offRender(); setTimeout(offRender, 80); }
function offClose(){ if (OFF.busy) return toast('Pulsa Parar para cancelar la descarga', 2500, true); OFF.on=false; $('#fabOff').classList.remove('on'); document.body.classList.remove('dlmode','dlroute'); $('#dl').hidden=true; map.removeLayer(OFF.shapes); }
map.on('moveend', ()=>{ if (OFF.on && !OFF.busy && !OFF.done) offRender(); });
async function offRun(a, chunks){ const c=await cacheOpen('r4x4-tiles'); if (!c){ toast('Este navegador no permite guardar mapas aquí. Instala la app desde Ajustes.', 5000, true); return null; }
  try { await navigator.storage?.persist?.(); } catch {}
  OFF.busy=true; OFF.stop=false; OFF.full=false; OFF.done=null; OFF.pct=0; offRender();
  const list=tilesOfArea(a), tot=list.length; let done=0, fail=0;
  OFF.phase='Descargando el mapa…';
  const work=async()=>{ while(list.length && !OFF.stop){ const u=tileUrl(a.layer, list.shift());
      try { if (!(await c.match(u))){ let r=null;
          // con CORS el navegador guarda el tamaño real; las respuestas opacas cuentan como varios MB cada una y llenan el espacio enseguida
          if (OFF.cors!==false) try { r=await fetch(u,{mode:'cors'}); if (!r.ok) throw 0; OFF.cors=true; } catch { r=null; if (OFF.cors==null) OFF.cors=false; }
          if (!r) r=await fetch(u,{mode:'no-cors'});
          if (r.type!=='opaque' && !r.ok) throw 0; await c.put(u,r); } }
      catch (e) { fail++; if (e?.name==='QuotaExceededError'){ OFF.stop=true; OFF.full=true; } }
      done++; OFF.pct=Math.round(done/tot*85); OFF.lab=`${done} de ${tot} teselas${fail?' · '+fail+' fallidas':''}`; if (done%20===0 || !list.length) offRender(); } };
  await Promise.all([work(),work(),work(),work(),work(),work()]);
  let zones=0;
  for (let i=0;i<chunks.length && !OFF.stop;i++){ OFF.phase=`Descargando pistas y normativa${chunks.length>1?` (${i+1} de ${chunks.length})`:''}…`; OFF.pct=85+Math.round(i/chunks.length*15); OFF.lab='Puede tardar un poco si el servidor de datos está ocupado'; offRender();
    const {data}=await fetchZone(chunks[i]); if (data){ ingest(data); const z=await storeZone(data, chunks[i]); if (z){ zones++; a.zoneIds=[...new Set([...(a.zoneIds||[]), z.id])]; } } }
  if (zones){ drawNet(); refreshActive(); }
  if (OFF.full) toast('El móvil no deja guardar más mapas aquí: borra alguna zona descargada o baja el detalle.', 6000, true);
  OFF.busy=false; a.n=tot; a.fail=fail+(OFF.stop?list.length:0); a.zones=zones; a.mb=Math.max(1,Math.round(tot*KB[a.layer]/1024)); a.date=today();
  return a; }
function offAutoName(b){ const m=[(b[0]+b[2])/2,(b[1]+b[3])/2]; const ar=NET.areas.find(x=>inAreas(m).includes(x)); if (ar) return ar.name;
  let best=null, bd=Infinity; for (const w of NET.ways.values()){ if (!w.reg) continue; const d=dist(m, w.g[0]); if (d<bd){ bd=d; best=w; } }
  const reg=best && (CCAA[best.reg]?.n || (best.reg==='PT'?'Portugal':''));
  return (reg?'Zona en '+reg:'Zona')+' · '+new Date().toLocaleDateString('es-ES',{day:'numeric', month:'short'}); }
async function offStart(){ const b=frameBounds(); const a={id:uid(), kind:'box', b, layer:OFF.layer, z:OFF.z, name:''};
  const r=await offRun(a, dataChunks(b)); if (!r) return; a.name=offAutoName(b); S.offAreas.push(a); save(); offDraw(); OFF.done=a; offRender();
  buzz('info'); toast(OFF.stop?'Descarga detenida: se guarda lo descargado':'Zona descargada', 3500, true); }
async function offRoute(r){ if (!r?.geom?.length) return; const g=simplify(r.geom, 15).map(i=>r.geom[i]);
  let bb=[90,180,-90,-180]; for (const p of g){ bb=[Math.min(bb[0],p[0]),Math.min(bb[1],p[1]),Math.max(bb[2],p[0]),Math.max(bb[3],p[1])]; }
  const a={id:uid(), kind:'route', g:encPoly(g), b:bb, layer:'mtn', z:16, name:r.name||'Ruta'}; const est=offEstimate(a);
  const x=await modal(`<h3>Descargar el mapa de la ruta</h3><p>Se guarda una franja de unos 2 km alrededor de <b>${esc(a.name)}</b> con el mapa del IGN muy detallado, y las pistas y normativa de la zona.</p><p><b>≈ ${est.mb} MB</b> · ${est.n} teselas</p>`, [['Cancelar',null],['Descargar',1,'pri']]);
  if (!x) return; if (innerWidth<1000) setSheet('closed'); openTab('mapa'); OFF.on=true; document.body.classList.add('dlmode','dlroute'); $('#dl').hidden=false; offDraw(); OFF.shapes.addTo(map);
  const res=await offRun(a, routeChunks(g)); if (!res){ offClose(); return; } S.offAreas.push(a); save(); offDraw(); OFF.done=a; offRender(); buzz('info'); }
async function offGo(id){ const a=S.offAreas.find(x=>x.id===id); if (!a) return; if (innerWidth<1000) setSheet('closed'); openTab('mapa'); offDraw(); OFF.shapes.addTo(map);
  map.fitBounds([[a.b[0],a.b[1]],[a.b[2],a.b[3]]], {padding:[20,20]}); if (BASES[S.settings.base].off===false) setBase(a.layer); setTimeout(()=>{ if (!OFF.on) map.removeLayer(OFF.shapes); }, 6000); }
async function offUpdate(id){ const a=S.offAreas.find(x=>x.id===id); if (!a) return; if (!navigator.onLine) return toast('Necesitas conexión para actualizar', 2500, true);
  openTab('mapa'); OFF.on=true; document.body.classList.add('dlmode','dlroute'); $('#dl').hidden=false; offDraw(); OFF.shapes.addTo(map);
  await offRun(a, a.kind==='route'?routeChunks(decPoly(a.g)):dataChunks(a.b)); save(); OFF.done=a; offRender(); }
async function offDelete(id){ const a=S.offAreas.find(x=>x.id===id); if (!a) return;
  const ok=await modal(`<p>¿Borrar la zona descargada <b>${esc(a.name)}</b>? Lo que compartan otras zonas se mantiene.</p>`, [['Cancelar',null],['Borrar',1,'pri']]); if (!ok) return;
  const others=new Set(); for (const o of S.offAreas) if (o!==a) for (const t of tilesOfArea(o)) others.add(tileUrl(o.layer,t));
  const c=await cacheOpen('r4x4-tiles'); if (c) for (const t of tilesOfArea(a)){ const u=tileUrl(a.layer,t); if (!others.has(u)) try { await c.delete(u); } catch {} }
  const dc=await cacheOpen('r4x4-data'); for (const zid of (a.zoneIds||[]).filter(z=>!S.offAreas.some(o=>o!==a && o.zoneIds?.includes(z)))){ S.zones=S.zones.filter(z=>z.id!==zid); try { await dc?.delete('https://rutas4x4.local/zona/'+zid); } catch {} }
  S.offAreas=S.offAreas.filter(x=>x!==a); save(); offDraw(); renderAjustes(); toast('Zona borrada', 2000, true); }
$('#dl').addEventListener('click', e=>{ const t=e.target.closest('button'); if (!t) return;
  if (t.parentElement.id==='dlLayer'){ OFF.layer=t.dataset.v; offRender(); }
  if (t.parentElement.id==='dlZoom'){ OFF.z=+t.dataset.v; offRender(); }
  if (t.id==='dlCancel') offClose();
  if (t.id==='dlGo') offStart();
  if (t.id==='dlStop') OFF.stop=true;
  if (t.id==='dlOk'){ const n=($('#dlName').value||'').trim(); if (n && OFF.done){ OFF.done.name=n; save(); } OFF.done=null; document.body.classList.remove('dlroute'); offClose(); } });
$('#fabOff').onclick=()=>OFF.on?offClose():offOpen();
async function offQuota(){ try { const q=await navigator.storage?.estimate?.(); const e=document.getElementById('oQuota'); if (q && e) e.textContent=`Espacio usado por la app: ${Math.round((q.usage||0)/1048576)} MB de ${Math.round((q.quota||0)/1048576)} MB disponibles.`; } catch {} }
function netChange(){ const k=S.settings.base;
  if (!navigator.onLine && !BASES[k].off && S.offAreas.length){ OFF.prevBase=k; const c=map.getCenter(); const a=S.offAreas.find(x=>c.lat>=x.b[0]&&c.lat<=x.b[2]&&c.lng>=x.b[1]&&c.lng<=x.b[3])||S.offAreas[0];
    setBase(a.layer); toast('Sin cobertura: uso el mapa descargado ('+OFFL[a.layer]+')', 4000, true); return; }
  if (navigator.onLine && OFF.prevBase){ const p=OFF.prevBase; OFF.prevBase=null; setBase(p); return; }
  if (BASES[k].off) setBase(k); }
addEventListener('online', netChange); addEventListener('offline', netChange); if (!navigator.onLine) netChange();

/* ---------- Arranque ---------- */
drawMates(); drawPois();
if (S.active){ const r=activeRoute(); if (r) drawRoute(r); }
restoreZones();
sharedIn();
setTimeout(recResume, 800);
if (!S.intro && !localStorage.getItem('r4x4.rec')) setTimeout(async()=>{ S.intro=1; save();
  const x=await modal(`<h2 style="margin-top:0">Bienvenido a Rutas 4x4</h2>
  <div class="intro"><p><span class="n">1</span><span><b>Busca tu zona y pulsa «Cargar pistas aquí».</b> Las pistas se colorean por dificultad y en morado las prohibidas.</span></p>
  <p><span class="n">2</span><span><b>Crea una ruta</b> tocando el mapa (pestaña Rutas), impórtala de Wikiloc o pide una circular.</span></p>
  <p><span class="n">3</span><span><b>Pulsa el botón grande de abajo</b> para navegar la ruta o grabar tu recorrido. Te aviso por voz de prohibidos y espacios protegidos.</span></p>
  <p><span class="n">4</span><span><b>Antes de ir sin cobertura</b>, descarga la zona con el botón «Sin conexión».</span></p></div>`, [['Ver la demostración','demo'],['Empezar',1,'pri']]);
  if (x?.v==='demo') loadDemo(); }, 900);
{ const q=new URLSearchParams(location.search).get('seguir');
  if (q){ history.replaceState(null,'',location.pathname); const code=q.trim().toUpperCase();
    if (code!==S.live.code){ const prev = S.live.code && !S.live.follow ? {code:S.live.code, on:!!S.live.on} : S.live.prev||null;
      liveStop?.(); S.live={...S.live, code, on:false, follow:true, prev}; save(); } LIVE.fitOnce=true; setTimeout(()=>{ openTab('grupo'); toast('Siguiendo en vivo al grupo. Las posiciones aparecen en el mapa cuando tengan cobertura.', 5000, true); }, 500); } }
if (S.live.code) liveStart(); else liveSet('off');
if (location.hash==='#debug') window.R4X4DBG={LUG, lugSearch, parseCoords, NET, NV, LIVE, CR, map, idb, gpsCheck, findJump, get S(){ return S; }};
/* Actualización automática: busca versión nueva al abrir, al volver a la app y al recuperar cobertura.
   Nunca recarga mientras se navega, se graba, se planifica o hay una ventana abierta: espera a que termine. */
const UPD={ready:false, reg:null, t:0};
function updApply(){ if (!UPD.ready || NV.on || OFF.busy || draft || !$('#modal').hidden || !$('#finder').hidden || recPending()) return; UPD.ready=false; if (!saveNow()) return; try { sessionStorage.setItem('r4x4.upd','1'); } catch {} location.reload(); }
function updCheck(){ if (!UPD.reg || !navigator.onLine || Date.now()-UPD.t<600000) return; UPD.t=Date.now(); UPD.reg.update().catch(()=>{}); }
if ('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')){
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).then(r=>{ UPD.reg=r; UPD.t=Date.now(); }).catch(()=>{});
  // si esta página ya es la versión nueva (vino de la red), no hace falta recargar
  navigator.serviceWorker.addEventListener('controllerchange', async()=>{ if (!had){ had=true; return; } const ks=await caches.keys(); if (!ks.some(k=>+(k.match(/^r4x4-shell-v(\d+)$/)||[])[1] > +VERSION)) return; UPD.ready=true; updApply(); });
  document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='visible') updCheck(); }); addEventListener('online', updCheck);
  setInterval(()=>{ updCheck(); updApply(); }, 30000); }
if (sessionStorageGet('r4x4.upd')){ sessionStorage.removeItem('r4x4.upd'); toast('App actualizada a la versión '+VERSION, 3500, true); }
setTimeout(()=>{ if (tilesOk===0 && tilesErr===0 && window.self!==window.top) { isPreview=true; if (!sessionStorageGet('pvClosed')) $('#preview').hidden=false; } }, 6000);
}
