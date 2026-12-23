// México — compras federales (ComprasMX) y estatales vigentes, vía la API pública de Postor Abierto
// (CC BY 4.0, sin login; docs en postor.com.mx/llms.txt). Se citan las URL HTML de cada procedimiento.
import { clasificar } from '../lib/rubros.mjs';
import { normalizar } from '../lib/cardio.mjs';
import { conReintentos } from '../lib/red.mjs';

const API = 'https://api.postor.com.mx/api/open/v1';
// La búsqueda es por título: con estas palabras se juntan los procesos de salud y después se leen sus partidas.
const TERMINOS = ['medicamento', 'medicamentos', 'medicinas', 'farmacéuticos', 'material de curación', 'curación', 'insumos médicos', 'suministros médicos', 'materiales, accesorios y suministros', 'dispositivos médicos', 'claves', 'consumibles', 'equipo médico', 'instrumental', 'hemodinamia', 'cardiología', 'cardiovascular', 'marcapasos', 'stent', 'endoprótesis', 'osteosíntesis', 'cirugía', 'laparoscopia', 'sutura', 'imagenología', 'imagen', 'rayos x', 'ultrasonido', 'tomografía', 'resonancia', 'mastografía', 'medios de contraste', 'radiología', 'insulina', 'glucosa', 'glucómetro', 'tiras reactivas', 'diabetes', 'escalones sanitarios'];
const CABECERAS = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'User-Agent': 'RadarSalud/1.0 (+https://radarsalud.app)' };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const mcp = (name, args) =>
  conReintentos(async () => {
    await esperar(150);
    const r = await fetch(`${API}/mcp`, { method: 'POST', headers: CABECERAS, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }), signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.text();
    const d = JSON.parse(t.slice(t.indexOf('{')).split('\n')[0]);
    if (d.error || d.result?.isError) throw new Error(`${name}: ${JSON.stringify(d.error || d.result.content).slice(0, 150)}`);
    return d.result.structuredContent;
  });

const hoy = () => new Date().toISOString().slice(0, 10);
// Las fechas de la lista vienen en hora local de México con una "Z" al final.
const local = (f) => (f ? f.slice(0, 16) : null);
// Las de los estados vienen en UTC, con la zona horaria aparte.
const enZona = (f, zona) => (f ? new Date(f).toLocaleString('sv-SE', { timeZone: zona || 'America/Mexico_City' }).slice(0, 16).replace(' ', 'T') : null);
const num = (n) => Number(n).toLocaleString('es-AR');

const COMPRADOR = { IMSS: 'IMSS', 'IMSS-BIENESTAR': 'IMSS-Bienestar', ISSSTE: 'ISSSTE', SEDENA: 'Secretaría de la Defensa Nacional (SEDENA)', SEMAR: 'Secretaría de Marina (SEMAR)', SSA: 'Secretaría de Salud', BIRMEX: 'BIRMEX', PEMEX: 'PEMEX' };
// Estudios o mantenimiento tercerizados: no son compras de productos.
const TERCERIZADO = /subroga|mantenimiento|mtto\b|emision de positrones/;

function aProceso(x, det) {
  const titulo = normalizar(x.nombre_procedimiento);
  if (TERCERIZADO.test(titulo)) return null;
  // Un servicio integral de hemodinamia trae algún insumo suelto de otro rubro: cuenta solo como cardiovascular.
  const soloCardio = clasificar(x.nombre_procedimiento)?.rubro === 'cardiovascular';
  const sinCirugia = /osteosint|neurocirug|reemplazo articular/.test(titulo);
  const items = (det?.lots || []).flatMap((l) => l.items || []);
  const lista = items.length ? items.map((i, k) => ({ numero: `Partida ${k + 1}`, texto: (i.description || i.cucop_description || '').trim(), min: +i.minimum_quantity || +i.requested_quantity || null, max: +i.maximum_quantity || null })) : [{ numero: 'Partida única', texto: x.nombre_procedimiento }];
  const renglones = [];
  for (const i of lista) {
    const cl = clasificar(i.texto);
    if (!cl || (soloCardio && cl.rubro !== 'cardiovascular') || (sinCirugia && cl.rubro === 'cirugia')) continue;
    const cant = i.min ? ` (${num(i.min)}${i.max && i.max !== i.min ? ` a ${num(i.max)}` : ''})` : '';
    renglones.push({ numero: i.numero, descripcion: i.texto.slice(0, 380) + cant, especialidad: cl.especialidad, rubro: cl.rubro, cierre: x.fecha_apertura?.slice(0, 10) || null });
  }
  if (!renglones.length) return null;
  const numero = x.numero_procedimiento.toUpperCase();
  return {
    id: `mx-comprasmx-${numero.toLowerCase()}`,
    pais: 'mx',
    fuentes: ['ComprasMX'],
    claves: [`comprasmx:${numero}`],
    titulo: x.nombre_procedimiento.replace(/[“”"]/g, '').slice(0, 500),
    comprador: COMPRADOR[x.siglas] || (x.dependencia || x.siglas || '').replace(/^\w+ - /, ''),
    lugar: 'México',
    modalidad: x.tipo_procedimiento,
    situacion: x.estatus,
    fechaPublicacion: x.fecha_publicacion?.slice(0, 10) || null,
    fechaCierre: local(x.fecha_apertura),
    moneda: 'MXN',
    url: x.postor_url,
    renglonesTotal: lista.length,
    renglones,
    anexos: [],
    ganadores: [],
    etapa: 'nueva',
  };
}

export async function capturar(store, { log = console.log } = {}) {
  const vig = new Map();
  for (const q of TERMINOS) {
    let cursor;
    for (let p = 0; p < 8; p++) {
      const s = await mcp('buscarProcedimientos', { q, section: 'vigente', ...(cursor ? { cursor } : {}) });
      for (const x of s.resultados || []) if (!x.fecha_apertura || x.fecha_apertura.slice(0, 10) >= hoy()) vig.set(x.numero_procedimiento, x);
      cursor = s.siguiente_cursor;
      if (!s.hay_mas || !cursor) break;
    }
  }
  if (!vig.size) throw new Error('ninguna compra vigente (¿cambió la API?)');
  let cambios = 0, fallas = 0;
  for (const x of vig.values()) {
    const det = await mcp('obtenerProcedimiento', { numero: x.numero_procedimiento }).catch((e) => (log(`ComprasMX ${x.numero_procedimiento}: ${e.message}`), fallas++, null));
    const p = aProceso(x, det?.datos);
    if (p && store.guardar(p)) cambios++;
  }
  // Portales estatales: solo título, sin partidas.
  const est = new Map();
  for (const q of TERMINOS) {
    const s = await mcp('buscarLicitacionesEstatales', { q, status: 'vigente' });
    for (const x of s.data || []) est.set(x.id, x);
  }
  for (const x of est.values()) {
    const cl = clasificar(x.title);
    const cierre = enZona(x.openingAt, x.sourceTimeZone);
    if (!cl || !cierre || cierre.slice(0, 10) < hoy()) continue;
    const estado = (x.html_url.match(/licitaciones-estatales\/([^/]+)/)?.[1] || '').replace(/-/g, ' ').replace(/(^| )(?!de )\w/g, (c) => c.toUpperCase());
    const p = {
      id: `mx-estatal-${x.id}`,
      pais: 'mx',
      fuentes: ['Portal estatal'],
      claves: [`estatalmx:${x.procedureNumber}`],
      titulo: x.title.slice(0, 500),
      comprador: x.buyerName || `Gobierno de ${estado}`,
      lugar: estado || 'México',
      modalidad: x.method,
      fechaPublicacion: x.publishedAt?.slice(0, 10) || null,
      fechaCierre: cierre,
      moneda: 'MXN',
      url: x.html_url,
      renglonesTotal: 1,
      renglones: [{ numero: 'Objeto', descripcion: x.title.slice(0, 400), especialidad: cl.especialidad, rubro: cl.rubro, cierre: cierre.slice(0, 10) }],
      anexos: [],
      ganadores: [],
      etapa: 'nueva',
    };
    if (store.guardar(p)) cambios++;
  }
  log(`México: ${vig.size} compras federales y ${est.size} estatales vigentes revisadas, ${cambios} de los rubros de Radar nuevas o cambiadas`);
  if (fallas > vig.size / 4) throw new Error(`no se pudo leer el detalle de ${fallas} de ${vig.size} compras`);
}
