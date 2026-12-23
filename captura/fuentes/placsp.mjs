// España — datos abiertos de la Plataforma de Contratación del Sector Público (feeds ATOM/CODICE, sin login):
// el de los organismos alojados en la plataforma y el de las autonomías con portal propio (Madrid, Andalucía, País Vasco…).
// Cubre compras que no llegan a TED. El feed puede publicarse con varios días de atraso: se lee desde la
// última entrada ya procesada (estado.placsp.hasta), no desde "hoy".
import { normalizar } from '../lib/cardio.mjs';
import { clasificar } from '../lib/rubros.mjs';
import { conReintentos, des as desc } from '../lib/red.mjs';

const des = (s) => desc(desc(s)).replace(/\s+/g, ' ').trim();

const SIND = 'https://contrataciondelsectorpublico.gob.es/sindicacion';
const UA = { 'User-Agent': 'RadarSalud/1.0 (+https://radarsalud.app)' };

// Contenido de la primera etiqueta <pref:nombre ...>…</pref:nombre>, sea cual sea el prefijo.
const tag = (x, n) => x?.match(new RegExp(`<[\\w-]+:${n}(?:\\s[^>]*)?>([\\s\\S]*?)</[\\w-]+:${n}>`))?.[1];
const todos = (x, n) => [...(x || '').matchAll(new RegExp(`<[\\w-]+:${n}(?:\\s[^>]*)?>([\\s\\S]*?)</[\\w-]+:${n}>`, 'g'))].map((m) => m[1]);
const txt = (x, n) => des(tag(x, n));

const ETAPA = { PRE: 'plan', PUB: 'nueva', EV: 'nueva', ADJ: 'adjudicacion', RES: 'adjudicacion' };
// Solo compras de salud: CPV de insumos y equipos médicos o farmacéuticos, o comprador sanitario.
const CPV_SALUD = /^(331|336)/;
const COMPRADOR_SALUD = /salud|sanitari|sanidad|hospital|osakidetza|sergas|sescam|sespa|ingesa|mutua/;

const bajar = (url) =>
  conReintentos(async () => {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(1500000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.text();
    if (!t.trimEnd().endsWith('</feed>')) throw new Error('archivo cortado');
    return t;
  }, { intentos: 3 });

export function aProceso(entrada) {
  const carpeta = tag(entrada, 'ContractFolderStatus');
  if (!carpeta) return null;
  const estado = txt(carpeta, 'ContractFolderStatusCode');
  const etapa = ETAPA[estado];
  if (!etapa) return null;
  const parte = tag(carpeta, 'LocatedContractingParty');
  const comprador = txt(tag(tag(parte, 'Party'), 'PartyName'), 'Name') || null;
  const sinLotes = carpeta.replace(/<[\w-]+:ProcurementProjectLot[\s>][\s\S]*?<\/[\w-]+:ProcurementProjectLot>/g, '');
  const proyecto = tag(sinLotes, 'ProcurementProject');
  const titulo = txt(proyecto, 'Name');
  const lotes = todos(carpeta, 'ProcurementProjectLot');
  const cpvsProc = todos(proyecto, 'ItemClassificationCode').map(des);
  const cpvs = [...cpvsProc, ...lotes.flatMap((l) => todos(l, 'ItemClassificationCode').map(des))];
  const salud = cpvs.some((c) => CPV_SALUD.test(c)) || (COMPRADOR_SALUD.test(normalizar(comprador)) && cpvs.some((c) => /^(33|38)/.test(c)));
  if (!salud) return null;

  const plazo = tag(carpeta, 'TenderSubmissionDeadlinePeriod');
  const cierre = txt(plazo, 'EndDate').slice(0, 10);
  const hora = txt(plazo, 'EndTime').slice(0, 5);
  const items = lotes.length ? lotes : [proyecto];
  const renglones = [];
  items.forEach((l, i) => {
    const p = lotes.length ? tag(l, 'ProcurementProject') : l;
    const desc = txt(p, 'Name');
    const cl = clasificar(desc, titulo) || (items.length === 1 ? clasificar(titulo) : null);
    if (!cl) return;
    renglones.push({
      numero: `Lote ${lotes.length ? txt(l, 'ID') || i + 1 : 1}`,
      descripcion: (desc || titulo).slice(0, 400),
      especialidad: cl.especialidad,
      rubro: cl.rubro,
      cpv: des(tag(p, 'ItemClassificationCode')) || null,
      valorTotalEstimado: Number(txt(tag(p, 'BudgetAmount'), 'TaxExclusiveAmount')) || null,
      cierre: cierre || null,
    });
  });
  if (!renglones.length) return null;

  const id = des(entrada.match(/<id>([^<]*)<\/id>/)?.[1]).split('/').pop();
  const url = des(entrada.match(/<link href="([^"]*)"/)?.[1]);
  const expediente = txt(carpeta, 'ContractFolderID');
  const ganadores = [...new Set(todos(carpeta, 'WinningParty').map((w) => txt(tag(w, 'PartyName'), 'Name')).filter(Boolean))];
  const publicadas = todos(carpeta, 'IssueDate').map(des).filter(Boolean).sort();
  return {
    id: `es-placsp-${id}`,
    pais: 'es',
    fuentes: ['PLACSP'],
    claves: [`placsp:${id}`, expediente ? `exp:es:${expediente}` : null].filter(Boolean),
    titulo: titulo.slice(0, 500),
    comprador,
    lugar: txt(tag(parte, 'PostalAddress'), 'CityName') || null,
    modalidad: estado,
    fechaPublicacion: publicadas[0]?.slice(0, 10) || (entrada.match(/<updated>([^<]{10})/)?.[1] ?? null),
    fechaCierre: cierre ? (hora ? `${cierre}T${hora}` : cierre) : null,
    montoEstimado: Number(txt(tag(proyecto, 'BudgetAmount'), 'TaxExclusiveAmount')) || null,
    moneda: 'EUR',
    url,
    renglonesTotal: items.length,
    renglones,
    anexos: [],
    ganadores,
    etapa,
    ...(etapa === 'adjudicacion' ? { detalleCambio: `Adjudicación publicada en PLACSP${ganadores.length ? ': ' + ganadores.slice(0, 6).join(', ') : ''}` } : {}),
  };
}

// Dirección del archivo siguiente y fecha de publicación, leyendo solo el comienzo del archivo.
const cabecera = (url) =>
  conReintentos(async () => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 60000);
    try {
      const r = await fetch(url, { headers: UA, signal: ctrl.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      let s = '';
      const dec = new TextDecoder();
      for await (const c of r.body) {
        s += dec.decode(c, { stream: true });
        if (s.includes('<entry>') || s.length > 30000) break;
      }
      ctrl.abort();
      return { publicado: s.match(/<updated>([^<]+)</)?.[1], sig: des(s.match(/<link href="([^"]*)" rel="next"/)?.[1]) || null };
    } finally {
      clearTimeout(t);
    }
  });

// Cada conexión baja muy lento, pero el portal admite muchas a la vez: se arma la lista y se baja en paralelo.
async function leerFeed(store, { nombre, url, clave, dias, log, maxArchivos = 120, tandas = [10, 4] }) {
  const previo = store.estado[clave]?.hasta;
  const lista = [];
  let hasta = null, desde = previo ? Date.parse(previo) : null, sig = url, completo = false;
  while (sig && lista.length < maxArchivos) {
    const c = await cabecera(sig);
    if (!c.publicado) throw new Error(`${nombre}: archivo sin fecha (¿cambió el formato?)`);
    if (!hasta) {
      hasta = c.publicado;
      if (!desde) desde = Date.parse(hasta) - Math.max(dias, 25) * 86400000; // primera corrida
    }
    if (Date.parse(c.publicado) <= desde) {
      completo = true;
      break;
    }
    lista.push({ u: sig, publicado: c.publicado });
    sig = c.sig;
  }
  if (!sig) completo = true;
  const procesos = new Map();
  const fallidos = [];
  let revisadas = 0;
  // De la más vieja a la más nueva; lo que falla se reintenta en una segunda tanda con menos conexiones.
  const leidos = new Set();
  for (const paralelo of tandas) {
  fallidos.length = 0;
  const cola = lista.filter((x) => !leidos.has(x.u)).reverse();
  await Promise.all(
    Array.from({ length: Math.min(paralelo, cola.length) }, async () => {
      while (cola.length) {
        const { u } = cola.shift();
        try {
          const xml = await bajar(u);
          for (const e of xml.split('<entry>').slice(1)) {
            const act = e.match(/<updated>([^<]+)</)?.[1];
            if (Date.parse(act) <= desde) continue;
            revisadas++;
            const p = aProceso(e);
            if (p && (!procesos.has(p.id) || procesos.get(p.id).act < act)) procesos.set(p.id, { act, p });
          }
          leidos.add(u);
        } catch (e) {
          fallidos.push(e.message);
        }
      }
    }),
  );
  if (!fallidos.length) break;
  log(`${nombre}: ${fallidos.length} archivos fallaron con ${paralelo} conexiones (${fallidos[0]})`);
  }
  let cambios = 0;
  for (const { p } of [...procesos.values()].sort((a, b) => a.act.localeCompare(b.act))) if (store.guardar(p)) cambios++;
  const ok = completo && !fallidos.length;
  const atraso = Math.floor((Date.now() - Date.parse(hasta)) / 86400000);
  // Si algo falló, la próxima corrida sigue desde el último archivo leído sin huecos.
  let avance = previo ?? null;
  if (completo) for (const x of [...lista].reverse()) {
    if (!leidos.has(x.u)) break;
    avance = x.publicado;
  }
  store.estado[clave] = { hasta: ok ? hasta : avance, atrasoDias: atraso, archivos: lista.length, completo: ok };
  log(`${nombre}: ${lista.length} archivos, ${revisadas} entradas revisadas, ${cambios} procesos nuevos o cambiados, datos hasta ${hasta} (${atraso} días de atraso)`);
  if (!ok) throw new Error(`${nombre}: lectura incompleta (${fallidos.length} de ${lista.length} archivos fallaron${completo ? '' : ', quedaron más viejos sin leer'})`);
}

export const capturarEstado = (store, { dias = 3, log = console.log } = {}) => leerFeed(store, { nombre: 'PLACSP', url: `${SIND}/sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom`, clave: 'placsp', dias, log });
export const capturarAutonomias = (store, { dias = 3, log = console.log } = {}) => leerFeed(store, { nombre: 'PLACSP autonomías', url: `${SIND}/sindicacion_1044/PlataformasAgregadasSinMenores.atom`, clave: 'placspAutonomias', dias, log });
