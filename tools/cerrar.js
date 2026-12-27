/* Prepara la versión privada de la app: cifra app.js y pone delante la pantalla de código.
   Uso:  node tools/cerrar.js <códigos.json> <carpeta de salida>
         node tools/cerrar.js --nuevos 20 <códigos.json>     crea códigos (o añade más a los que hay)
   El archivo de códigos es secreto: nunca se sube al repositorio.
   Para anular a alguien, borra su entrada. Al cambiar códigos hay que subir también el número de versión. */
const fs = require('fs'), path = require('path'), C = require('crypto');
const ROOT = path.join(__dirname, '..'), ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', ITER = 600000; // sin I, L, O ni U: se confunden
const norm = s => s.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const code = () => [...Array(3)].map(() => [...Array(4)].map(() => ABC[C.randomInt(32)]).join('')).join('-');
const inRepo = f => !path.relative(ROOT, path.resolve(f)).startsWith('..');
const die = m => { console.error(m); process.exit(1); };
const seal = (key, data) => { const iv = C.randomBytes(12), c = C.createCipheriv('aes-256-gcm', key, iv); return {iv:iv.toString('base64'), d:Buffer.concat([c.update(data), c.final(), c.getAuthTag()]).toString('base64')}; };

if (process.argv[2] === '--nuevos'){ const n = +process.argv[3], f = process.argv[4]; if (!(n > 0) || !f) die('Uso: node tools/cerrar.js --nuevos 20 códigos.json'); if (inRepo(f)) die('Guarda los códigos fuera del repositorio.');
  const j = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {salt:C.randomBytes(16).toString('base64'), codes:[]};
  for (let i = 0; i < n; i++) j.codes.push({name:'', code:code()});
  fs.writeFileSync(f, JSON.stringify(j, null, 1)); console.log(j.codes.length + ' códigos en ' + f); process.exit(0); }

const [, , codesFile, out] = process.argv; if (!codesFile || !out) die('Uso: node tools/cerrar.js códigos.json carpeta');
if (inRepo(codesFile) || inRepo(out)) die('Los códigos y la carpeta de salida tienen que estar fuera del repositorio.');
if (fs.existsSync(out) && fs.readdirSync(out).length) die('La carpeta de salida no está vacía.');
const {salt, codes} = JSON.parse(fs.readFileSync(codesFile, 'utf8')); if (!codes.length) die('No hay ningún código: nadie podría entrar.');
const src = fs.readFileSync(path.join(ROOT, 'app.js')), ver = src.toString().match(/const VERSION='(\d+)'/)[1];
const swap = (s, a, b) => { if (s.split(a).length !== 2) die('No encuentro una sola vez: ' + a); return s.replace(a, () => b); };

const master = C.randomBytes(32), keys = {};
for (const {code} of codes){ const bits = C.pbkdf2Sync(norm(code), Buffer.from(salt, 'base64'), ITER, 64, 'sha256'); keys[bits.subarray(0, 16).toString('base64')] = seal(bits.subarray(32), master); }
fs.mkdirSync(out, {recursive:true});
for (const f of ['.nojekyll', 'app.css', 'acceso.js', 'icon-192.png', 'icon-512.png', 'icon.svg', 'manifest.webmanifest', 'lugares', 'vp', 'vendor']) fs.cpSync(path.join(ROOT, f), path.join(out, f), {recursive:true});
fs.writeFileSync(path.join(out, 'app.enc.json'), JSON.stringify({salt, iter:ITER, keys, app:seal(master, src)}));
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = swap(html, '<body>', `<body>
<div id="acceso"><div class="acBox"><img src="icon-192.png" alt="" width="84" height="84"><h1>Rutas 4x4</h1>
<form id="acForm" action="#" hidden><label for="acCode">Escribe tu código de acceso</label><input id="acCode" type="text" placeholder="XXXX-XXXX-XXXX" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false"><button id="acBtn" class="btn pri">Entrar</button><small>Solo te lo pedirá la primera vez. Si no tienes código, pídeselo a quien te pasó la app.</small></form>
<p id="acMsg" role="status">Abriendo…</p></div></div>`);
html = swap(html, `<script src="app.js?v=${ver}"></script>`, `<script src="acceso.js?v=${ver}" data-v="${ver}"></script>`);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'sw.js'), swap(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), "'app.js?v=' + VER", "'acceso.js?v=' + VER, 'app.enc.json?v=' + VER"));
console.log(`Versión ${ver} cifrada para ${codes.length} códigos en ${out}`);
