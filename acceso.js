/* Rutas 4x4 — puerta de acceso. La app viaja cifrada en app.enc.json; cada código personal abre su propia copia de la llave.
   Funciona sin conexión: el código se comprueba en el móvil. No toca los datos guardados (rutas, fotos, vehículo). */
(() => {
const K = 'r4x4.acceso', VER = document.currentScript.dataset.v;
const el = document.getElementById('acceso'), msg = document.getElementById('acMsg'), form = document.getElementById('acForm'), inp = document.getElementById('acCode'), btn = document.getElementById('acBtn');
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), to64 = u => btoa(String.fromCharCode(...u));
// Se admite en minúsculas, con espacios o sin guiones, y se corrigen las letras que se confunden con números
const norm = s => s.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const read = () => { try { return JSON.parse(localStorage.getItem(K)); } catch { return null; } };
const write = v => { try { localStorage.setItem(K, JSON.stringify(v)); } catch {} };
let pack;
const getPack = async () => { if (pack) return pack; const r = await fetch('app.enc.json?v=' + VER); if (!r.ok) throw new Error('red'); return pack = await r.json(); };
async function derive(code, p){ const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:b64(p.salt), iterations:p.iter}, k, 512)); }
const open = async (key, box) => new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(box.iv)}, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']), b64(box.d)));
// Devuelve el código de la app, o null si este código no está en la lista
async function unlock(bits, p){ const box = p.keys[to64(bits.slice(0, 16))]; if (!box) return null; const kek = bits.slice(32), src = new TextDecoder().decode(await open(await open(kek, box), p.app));
  if (box.u) window.R4X4USERS = JSON.parse(new TextDecoder().decode(await open(kek, box.u))); // solo el dueño: contraseñas para dar de alta
  return src; }
function start(src){ el.remove(); const s = document.createElement('script'); s.textContent = src; document.body.append(s); }
const ask = t => { msg.textContent = t || ''; form.hidden = false; btn.disabled = false; btn.textContent = 'Entrar'; };
const NET = 'No se ha podido abrir la app. La primera vez hace falta conexión: compruébala y vuelve a intentarlo.';
form.addEventListener('submit', async e => { e.preventDefault(); const code = norm(inp.value); if (!code) return ask('Escribe tu contraseña.');
  btn.disabled = true; btn.textContent = 'Comprobando…'; msg.textContent = '';
  let src, bits, p; try { p = await getPack(); } catch { return ask(NET); }
  try { bits = await derive(code, p); src = await unlock(bits, p); } catch { return ask('Este navegador no puede abrir la app. Actualízalo o usa Safari o Chrome.'); }
  if (!src) return ask('Esa contraseña no es válida. Revísala o pide una nueva.');
  write({code, salt:p.salt, iter:p.iter, bits:to64(bits)}); start(src); });
(async () => { const s = read(); if (!s) return ask();
  let src, p; try { p = await getPack(); } catch { return ask(NET); }
  try { const same = s.salt === p.salt && s.iter === p.iter, bits = same ? b64(s.bits) : await derive(s.code, p); src = await unlock(bits, p);
    if (src && !same) write({code:s.code, salt:p.salt, iter:p.iter, bits:to64(bits)}); } catch {}
  if (src) start(src); else ask('Tu contraseña ya no es válida. Tus rutas siguen guardadas en este móvil: pide una nueva para volver a entrar.'); })();
})();
