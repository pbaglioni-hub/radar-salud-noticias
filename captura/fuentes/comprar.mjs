// Argentina — COMPR.AR, lista pública "procesos con apertura próxima" (ASP.NET, sin login).
// La lista trae el nombre del proceso (no los renglones) y no hay enlace directo a cada uno.
import { clasificar } from '../lib/rubros.mjs';
import { conReintentos } from '../lib/red.mjs';

const BASE = 'https://comprar.gob.ar/';
export const LISTA = `${BASE}Compras.aspx?qs=W1HXHGHtH10=`;
const GRILLA = 'ctl00$CPH1$GridListaPliegosAperturaProxima';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const des = (s) => String(s).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, e) => ENT[e] ?? m);
const limpio = (s) => des(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const galletas = new Map();
// COMPR.AR corta conexiones sueltas: cada pedido se reintenta.
const pedirHtml = (url, cuerpo) => conReintentos(() => pedirUna(url, cuerpo));
async function pedirUna(url, cuerpo) {
  let actual = url, body = cuerpo;
  for (let salto = 0; salto < 6; salto++) {
    const r = await fetch(actual, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'RadarSalud/1.0 (+https://radarsalud.app)',
        Connection: 'close',
        Cookie: [...galletas].map(([k, v]) => `${k}=${v}`).join('; '),
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      body,
      signal: AbortSignal.timeout(90000),
    });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const i = kv.indexOf('=');
      galletas.set(kv.slice(0, i), kv.slice(i + 1));
    }
    if (r.status >= 300 && r.status < 400) {
      actual = new URL(r.headers.get('location'), actual).href;
      body = undefined;
      continue;
    }
    if (!r.ok) throw new Error(`COMPR.AR HTTP ${r.status}`);
    return r.text();
  }
  throw new Error('COMPR.AR: demasiadas redirecciones');
}

export function filas(html) {
  const tabla = html.match(/<table[^>]*id="ctl00_CPH1_GridListaPliegosAperturaProxima"[\s\S]*/)?.[0] || '';
  return [...tabla.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
    .map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => limpio(c[1])))
    .filter((c) => c.length >= 7 && /^\S+-\S+-\w+\d\d$/.test(c[0]));
}

function aProceso([numero, nombre, tipo, apertura, estado, unidad]) {
  const comprador = unidad.replace(/^[\d/]+ - /, '');
  const cl = clasificar(nombre, comprador);
  if (!cl) return null;
  const f = apertura.match(/(\d\d)\/(\d\d)\/(\d{4})(?: (\d\d:\d\d))?/);
  const cierre = f ? `${f[3]}-${f[2]}-${f[1]}${f[4] ? 'T' + f[4] : ''}` : null;
  return {
    id: `ar-comprar-${numero.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    pais: 'ar',
    fuentes: ['COMPR.AR'],
    claves: [`comprar:${numero}`],
    titulo: nombre.slice(0, 500),
    comprador,
    lugar: null,
    modalidad: tipo,
    situacion: estado,
    fechaCierre: cierre,
    moneda: 'ARS',
    url: LISTA,
    renglonesTotal: 1,
    renglones: [{ numero: numero, descripcion: nombre.slice(0, 400), especialidad: cl.especialidad, rubro: cl.rubro, cierre: cierre?.slice(0, 10) || null }],
    anexos: [],
    ganadores: [],
    etapa: 'nueva',
  };
}

export async function capturar(store, { log = console.log, maxPaginas = 150 } = {}) {
  await pedirHtml(`${BASE}Default.aspx`);
  let html = await pedirHtml(LISTA);
  let pagina = 1, revisados = 0, cambios = 0, completo = false;
  const vistos = new Set();
  while (pagina <= maxPaginas) {
    const nuevas = filas(html).filter((c) => !vistos.has(c[0]));
    for (const c of nuevas) {
      vistos.add(c[0]);
      revisados++;
      const p = aProceso(c);
      if (p && store.guardar(p)) cambios++;
    }
    if (!html.includes(`&#39;Page$${pagina + 1}&#39;`)) {
      completo = true;
      break;
    }
    const form = new URLSearchParams();
    for (const m of html.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
      const name = m[0].match(/name="([^"]+)"/)?.[1];
      if (name) form.set(name, des(m[0].match(/value="([^"]*)"/)?.[1] || ''));
    }
    pagina++;
    form.set('__EVENTTARGET', GRILLA);
    form.set('__EVENTARGUMENT', `Page$${pagina}`);
    html = await pedirHtml(LISTA, form.toString());
  }
  log(`COMPR.AR: ${revisados} procesos abiertos revisados en ${pagina} páginas, ${cambios} de los rubros de Radar nuevos o cambiados`);
  if (!revisados) throw new Error('la lista vino vacía (¿cambió la página?)');
  if (!completo) throw new Error(`lectura incompleta: se cortó en la página ${pagina}`);
}
