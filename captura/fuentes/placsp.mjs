// España — datos abiertos de la Plataforma de Contratación del Sector Público (feed ATOM/CODICE, sin login).
// Cubre compras que no llegan a TED. El feed puede publicarse con varios días de atraso: se lee desde la
// última entrada ya procesada (estado.placsp.hasta), no desde "hoy".
import { normalizar } from '../lib/cardio.mjs';
import { clasificar } from '../lib/rubros.mjs';

const FEED = 'https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom';

const des = (s) => String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();
// Contenido de la primera etiqueta <pref:nombre ...>…</pref:nombre>, sea cual sea el prefijo.
const tag = (x, n) => x?.match(new RegExp(`<[\\w-]+:${n}(?:\\s[^>]*)?>([\\s\\S]*?)</[\\w-]+:${n}>`))?.[1];
const todos = (x, n) => [...(x || '').matchAll(new RegExp(`<[\\w-]+:${n}(?:\\s[^>]*)?>([\\s\\S]*?)</[\\w-]+:${n}>`, 'g'))].map((m) => m[1]);
const txt = (x, n) => des(tag(x, n));

const ETAPA = { PRE: 'plan', PUB: 'nueva', EV: 'nueva', ADJ: 'adjudicacion', RES: 'adjudicacion' };
// Solo compras de salud: CPV de insumos y equipos médicos o farmacéuticos, o comprador sanitario.
const CPV_SALUD = /^(331|336)/;
const COMPRADOR_SALUD = /salud|sanitari|sanidad|hospital|osakidetza|sergas|sescam|sespa|ingesa|mutua/;

async function bajar(url) {
  let ultimo;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'RadarSalud/1.0 (+https://radarsalud.app)' }, signal: AbortSignal.timeout(420000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) {
      ultimo = e;
    }
  }
  throw new Error(`PLACSP ${url.split('/').pop()} → ${ultimo?.message}`);
}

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

export async function capturar(store, { dias = 3, log = console.log, maxArchivos = 60, maxMinutos = 60 } = {}) {
  const previo = store.estado.placsp?.hasta;
  const inicio = Date.now();
  let url = FEED, desde = previo, hasta = null, archivos = 0, revisadas = 0, cambios = 0, completo = false;
  const procesos = [];
  while (url && archivos < maxArchivos && Date.now() - inicio < maxMinutos * 60000) {
    const xml = await bajar(url);
    archivos++;
    const tope = xml.match(/<updated>([^<]+)</)?.[1];
    if (!hasta) {
      hasta = tope;
      // Primera corrida: retroceder `dias` desde lo último publicado.
      if (!desde) desde = new Date(Date.parse(tope) - dias * 86400000).toISOString();
    }
    const entradas = xml.split('<entry>').slice(1);
    for (const e of entradas) {
      const u = e.match(/<updated>([^<]+)</)?.[1];
      if (Date.parse(u) <= Date.parse(desde)) {
        completo = true;
        continue;
      }
      revisadas++;
      const p = aProceso(e);
      if (p) procesos.push(p);
    }
    log(`PLACSP archivo ${archivos}: ${entradas.length} entradas, ${procesos.length} procesos de Radar acumulados`);
    if (completo) break;
    url = des(xml.match(/<link href="([^"]*)" rel="next"/)?.[1]) || null;
  }
  // El feed va de lo más nuevo a lo más viejo: se guarda al revés para que quede el último estado.
  const vistos = new Map();
  for (const p of procesos) if (!vistos.has(p.id)) vistos.set(p.id, p);
  for (const p of [...vistos.values()].reverse()) if (store.guardar(p)) cambios++;
  const atraso = hasta ? Math.floor((Date.now() - Date.parse(hasta)) / 86400000) : null;
  store.estado.placsp = { hasta, atrasoDias: atraso, archivos, completo };
  log(`PLACSP: ${revisadas} entradas revisadas, ${cambios} procesos nuevos o cambiados, datos hasta ${hasta} (${atraso} días de atraso)`);
  if (!completo) throw new Error(`lectura incompleta: se cortó tras ${archivos} archivos`);
}
