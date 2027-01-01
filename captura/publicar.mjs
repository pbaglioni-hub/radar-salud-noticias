// Convierte lo capturado (captura/datos/procesos-XX.json) en noticias y adjudicaciones de la app,
// sin usar IA: textos armados con plantillas en español + inglés. Así la tarea diaria de Claude
// no tiene que buscar ni escribir estas licitaciones (ahorro de tokens).
// Uso: node captura/publicar.mjs [--dias 21]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nombreEspecialidad } from './lib/cardio.mjs';
import { NOMBRES } from './lib/rubros.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATOS = path.join(RAIZ, 'captura', 'datos');
const ARCH = { br: ['noticias-br.json', 'adjudicaciones-br.json'], it: ['noticias-it.json', 'adjudicaciones-it.json'], es: ['noticias-es.json', 'adjudicaciones-es.json'], ar: ['noticias.json', 'adjudicaciones.json'], mx: ['noticias-mx.json', 'adjudicaciones-mx.json'] };
const PAIS_ES = { br: 'Brasil', it: 'Italia', es: 'España', ar: 'Argentina', mx: 'México' };
const ESP_EN = { diabetes: 'diabetes', imagenes: 'diagnostic imaging', cirugia: 'general surgery', tavi: 'TAVI', mitral: 'mitral interventions', tricuspide: 'tricuspid interventions', soporte: 'circulatory support', electrofisiologia: 'electrophysiology', cdi: 'defibrillators / CRT-D', marcapasos: 'pacemakers / CRT-P', valvula_quirurgica: 'cardiac surgery', endoprotesis: 'endografts / aorta', oclusor: 'occluders', stent: 'stents', balon: 'balloons', hemodinamia: 'cath lab supplies' };
const ETAPA_ES = { nueva: 'licita', modificacion: 'modifica la licitación de', plan: 'anuncia la compra de', adjudicacion: 'adjudica', orden_compra: 'firma acta/contrato de', prorroga: 'prorroga el contrato de' };
const ETAPA_EN = { nueva: 'tenders', modificacion: 'amends its tender for', plan: 'announces a future purchase of', adjudicacion: 'awards', orden_compra: 'signs a price-registration/contract for', prorroga: 'extends the contract for' };

const args = process.argv.slice(2);
const DIAS = Number(args.includes('--dias') ? args[args.indexOf('--dias') + 1] : 21);
const hoy = new Date().toISOString().slice(0, 10);
const desde = new Date(Date.now() - DIAS * 86400000).toISOString().slice(0, 10);

const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const escribir = (f, d) => fs.writeFileSync(f, JSON.stringify(d, null, 1) + '\n');
const moneda = (v, m) => (v == null || !Number(v) ? null : m === 'EUR' ? `${Number(v).toLocaleString('es-ES', { maximumFractionDigits: 0 })} €` : `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const fechaDMA = (iso) => (iso ? `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const corto = (t, n = 90) => (t.length > n ? t.slice(0, n - 1).trim() + '…' : t);
const listaEsp = (ids, en) => {
  const u = [...new Set(ids)].map((e) => (en ? ESP_EN[e] || e : (NOMBRES[e]?.es || nombreEspecialidad(e)).replace(/^([A-ZÁÉÍÓÚ])(?=[a-záéíóú])/, (c) => c.toLowerCase())));
  return u.length > 3 ? u.slice(0, 3).join(', ') + (en ? ' and more' : ' y más') : u.join(', ');
};
// Corrige texto con doble codificación (UTF-8 leído como Windows-1252), por ejemplo "SAÃšDE".
const CP1252 = { 0x20ac: 0x80, 0x201a: 0x82, 0x192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x2c6: 0x88, 0x2030: 0x89, 0x160: 0x8a, 0x2039: 0x8b, 0x152: 0x8c, 0x17d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2dc: 0x98, 0x2122: 0x99, 0x161: 0x9a, 0x203a: 0x9b, 0x153: 0x9c, 0x17e: 0x9e, 0x178: 0x9f };
const arreglar = (t) => {
  if (!t || !/Ã|Â/.test(t)) return t;
  const bytes = [];
  for (const ch of t) {
    const c = ch.codePointAt(0);
    if (c < 0x100) bytes.push(c);
    else if (CP1252[c]) bytes.push(CP1252[c]);
    else return t;
  }
  const r = Buffer.from(bytes).toString('utf8');
  return r.includes('\ufffd') ? t : r;
};

// Una noticia por rubro. La cardiovascular conserva el id de siempre; las otras llevan el rubro al final.
function porRubro(p) {
  const grupos = new Map();
  for (const r of p.renglones) {
    const k = r.rubro || 'cardiovascular';
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(r);
  }
  return [...grupos.entries()].map(([rubro, renglones]) => ({ ...p, rubro, renglones, idNoticia: rubro === 'cardiovascular' ? p.id : `${p.id}-${rubro}` }));
}

function noticiaDe(p) {
  const rubro = p.rubro;
  const cardio = rubro === 'cardiovascular';
  const adjEs = (n) => (cardio ? (n === 1 ? 'cardiovascular' : 'cardiovasculares') : NOMBRES[rubro].deEs);
  const adjEn = cardio ? 'cardiovascular' : NOMBRES[rubro].deEn;
  const futuras = p.fechaCierre && p.fechaCierre.slice(0, 10) >= hoy;
  const esps = p.renglones.map((r) => r.especialidad);
  const n = p.renglones.length;
  const parte = p.renglonesTotal > n ? ` (${n} de ${p.renglonesTotal} renglones son ${adjEs(2)})` : ` (${n} ${n === 1 ? 'renglón' : 'renglones'})`;
  const parteEn = p.renglonesTotal > n ? ` (${n} of ${p.renglonesTotal} items are ${adjEn})` : ` (${n} ${n === 1 ? 'item' : 'items'})`;
  const placsp = !p.fuentes.includes('TED') && p.fuentes.includes('PLACSP');
  const fuenteNombre = placsp ? `Plataforma de Contratación del Sector Público – expediente ${p.claves.find((c) => c.startsWith('exp:es:'))?.slice(7) || p.id.replace('es-placsp-', '')}` : p.fuentes.includes('TED') ? `TED (Diario Oficial de la UE) – ${p.claves.find((c) => c.startsWith('ted:'))?.slice(4) || ''}` : `PNCP (Portal Nacional de Contratações Públicas) – ${p.claves.find((c) => c.startsWith('pncp:'))?.slice(5) || ''}`;
  const cierre = futuras ? ` Cierre de ofertas: ${fechaDMA(p.fechaCierre.slice(0, 10))}${p.fechaCierre.length > 10 ? ' ' + p.fechaCierre.slice(11, 16) : ''}.` : '';
  const cierreEn = futuras ? ` Bid deadline: ${fechaDMA(p.fechaCierre.slice(0, 10))}${p.fechaCierre.length > 10 ? ' ' + p.fechaCierre.slice(11, 16) : ''}.` : '';
  p.comprador = arreglar(p.comprador);
  p.titulo = arreglar(p.titulo);
  const sumaRubro = p.renglones.reduce((s, r) => s + (Number(r.valorTotalEstimado) || 0), 0);
  const monto = moneda(p.renglonesTotal > n ? sumaRubro || null : p.montoEstimado, p.moneda);
  if (p.renglonesTotal > n) p.ganadores = [];
  const gan = p.ganadores?.length ? ` Adjudicatarios: ${p.ganadores.slice(0, 8).join(', ')}.` : '';
  const ganEn = p.ganadores?.length ? ` Awarded to: ${p.ganadores.slice(0, 8).join(', ')}.` : '';
  const licitaciones = p.renglones.slice(0, 60).map((r) => {
    const l = {
      numero: `${r.numero} (${placsp ? 'PLACSP ' + p.id.replace('es-placsp-', '') : p.fuentes.includes('TED') ? 'TED ' + (p.claves.find((c) => c.startsWith('ted:'))?.slice(4) || '') : 'PNCP ' + (p.claves.find((c) => c.startsWith('pncp:'))?.slice(5) || '')})`,
      objeto: corto(r.descripcion, 220),
      rubro,
      trad: { en: { objeto: corto(r.descripcion, 220) } },
    };
    const ap = (r.cierre || p.fechaCierre || '').slice(0, 10);
    if (ap && ap >= hoy && ['nueva', 'modificacion'].includes(p.etapa)) {
      l.apertura = ap;
      if (!r.cierre && p.fechaCierre?.length > 10) l.hora = p.fechaCierre.slice(11, 16);
      l.lugar = placsp ? 'PLACSP · cierre de ofertas' : p.fuentes.includes('TED') ? 'TED · cierre de ofertas' : 'PNCP · encerramento das propostas';
    }
    const m = moneda(r.valorTotalEstimado, p.moneda);
    if (m) l.monto = m;
    return l;
  });
  const tituloEs = `${listaEsp(esps).replace(/^./, (c) => c.toUpperCase())}: ${corto(p.comprador || 'comprador público', 70)} ${ETAPA_ES[p.etapa] || 'licita'} ${n} ${n === 1 ? 'renglón' : 'renglones'} ${adjEs(n)}${monto ? ' por ' + monto : ''}`;
  const tituloEn = `${listaEsp(esps, true).replace(/^./, (c) => c.toUpperCase())}: ${corto(p.comprador || 'public buyer', 70)} ${ETAPA_EN[p.etapa] || 'tenders'} ${n} ${adjEn} ${n === 1 ? 'item' : 'items'}${monto ? ' worth ' + monto : ''}`;
  const noticia = {
    id: p.idNoticia,
    nivel: p.etapa === 'plan' ? 'amarillo' : 'amarillo',
    tipo: 'licitacion',
    rubro,
    etapa: p.etapa,
    fecha: p.fechaPublicacion || p.detectado || hoy,
    ambito: p.lugar || PAIS_ES[p.pais],
    organismo: p.comprador || p.organismo || '',
    titulo: tituloEs,
    resumen: `${p.comprador || 'El comprador'} publicó "${corto(p.titulo, 220)}"${parte}. Productos: ${listaEsp(esps)}.${monto ? ' Valor estimado de los renglones ' + adjEs(2) + ': ' + monto + '.' : ''}${cierre}${gan} Detectado automáticamente en ${p.fuentes.join(' y ')}.`,
    accion: futuras ? `Proveedores de ${listaEsp(esps)}: revisar los renglones y los anexos y ofertar antes del ${fechaDMA(p.fechaCierre.slice(0, 10))}.` : `Revisar los renglones y los anexos del proceso.`,
    licitaciones,
    renglones_total: p.renglonesTotal,
    claves: p.claves,
    anexos: p.anexos?.slice(0, 10),
    fuente: { nombre: fuenteNombre, url: p.url },
    automatica: true,
    trad: {
      en: {
        titulo: tituloEn,
        resumen: `${p.comprador || 'The buyer'} published "${corto(p.titulo, 220)}"${parteEn}. Products: ${listaEsp(esps, true)}.${monto ? ' Estimated value of the ' + adjEn + ' items: ' + monto + '.' : ''}${cierreEn}${ganEn} Detected automatically on ${p.fuentes.join(' and ')}.`,
        accion: futuras ? `Suppliers of ${listaEsp(esps, true)}: review the items and attachments and bid before ${fechaDMA(p.fechaCierre.slice(0, 10))}.` : 'Review the items and attachments of the procedure.',
      },
    },
  };
  if (p.fuentes.includes('COMPR.AR')) return deComprar(noticia, p, listaEsp(esps), listaEsp(esps, true));
  if (p.pais === 'mx') return deMexico(noticia, p, listaEsp(esps), listaEsp(esps, true));
  return noticia;
}

// COMPR.AR publica el nombre del proceso, no los renglones: textos sin cantidades.
function deComprar(n, p, esp, espEn) {
  const numero = p.claves.find((c) => c.startsWith('comprar:')).slice(8);
  const dia = fechaDMA(p.fechaCierre?.slice(0, 10));
  const hora = p.fechaCierre?.slice(11, 16) || '';
  const cuando = dia ? `${dia}${hora ? ' a las ' + hora : ''}` : '';
  const Esp = esp.replace(/^./, (c) => c.toUpperCase());
  const EspEn = espEn.replace(/^./, (c) => c.toUpperCase());
  return {
    ...n,
    titulo: `${Esp}: ${corto(p.comprador, 70)} – ${corto(p.titulo, 90)}`,
    resumen: `${p.modalidad} ${numero} en COMPR.AR: "${corto(p.titulo, 220)}".${cuando ? ' Apertura de ofertas: ' + cuando + '.' : ''} Detectada automáticamente; los renglones están en el pliego.`,
    accion: `Buscar el proceso ${numero} en COMPR.AR, revisar el pliego y ofertar antes de la apertura.`,
    licitaciones: [{ numero, objeto: corto(p.titulo, 220), rubro: n.rubro, ...(dia ? { apertura: p.fechaCierre.slice(0, 10), hora, lugar: 'COMPR.AR' } : {}), trad: { en: { objeto: corto(p.titulo, 220) } } }],
    fuente: { nombre: `COMPR.AR – proceso ${numero}`, url: p.url },
    trad: {
      en: {
        titulo: `${EspEn}: ${corto(p.comprador, 70)} – ${corto(p.titulo, 90)}`,
        resumen: `${numero} on COMPR.AR: "${corto(p.titulo, 220)}".${dia ? ' Bid opening: ' + dia + ' ' + hora + '.' : ''} Detected automatically; items are listed in the tender documents.`,
        accion: `Look up process ${numero} on COMPR.AR, review the documents and bid before the opening.`,
      },
    },
  };
}

const mayus = (t) => t.replace(/^./, (c) => c.toUpperCase());
const cuando = (iso, en) => (iso ? `${fechaDMA(iso.slice(0, 10))}${iso.length > 10 ? (en ? ' ' : ' a las ') + iso.slice(11, 16) : ''}` : '');

// México: ComprasMX (partidas leídas en Postor Abierto) y portales estatales.
function deMexico(n, p, esp, espEn) {
  const numero = p.claves[0].slice(p.claves[0].indexOf(':') + 1);
  const portal = p.fuentes[0] === 'ComprasMX' ? 'ComprasMX' : `el portal de compras de ${p.lugar}`;
  const portalEn = p.fuentes[0] === 'ComprasMX' ? 'ComprasMX' : `the ${p.lugar} procurement portal`;
  const k = p.renglones.length;
  const deRubro = n.rubro === 'cardiovascular' ? 'cardiovasculares' : NOMBRES[n.rubro].deEs;
  const deRubroEn = n.rubro === 'cardiovascular' ? 'cardiovascular' : NOMBRES[n.rubro].deEn;
  const parte = p.renglonesTotal > 1 ? ` ${k} de sus ${p.renglonesTotal} partidas ${k === 1 ? 'es' : 'son'} ${k === 1 && n.rubro === 'cardiovascular' ? 'cardiovascular' : deRubro}.` : '';
  const parteEn = p.renglonesTotal > 1 ? ` ${k} of its ${p.renglonesTotal} items ${k === 1 ? 'is' : 'are'} ${deRubroEn}.` : '';
  const c = cuando(p.fechaCierre), cEn = cuando(p.fechaCierre, true);
  return {
    ...n,
    titulo: `${mayus(esp)}: ${corto(p.comprador, 70)} – ${corto(p.titulo, 90)}`,
    resumen: `${mayus((p.modalidad || 'licitación').toLowerCase())} ${numero} en ${portal}: "${corto(p.titulo, 220)}".${parte}${c ? ` Presentación y apertura de propuestas: ${c} (hora local).` : ''} Detectada automáticamente.`,
    accion: `Revisar las partidas y las bases en ${portal} y presentar la propuesta${c ? ` antes del ${c}` : ''}.`,
    licitaciones: p.renglones.slice(0, 60).map((r) => ({ numero: `${numero}${p.renglonesTotal > 1 ? ' – ' + r.numero : ''}`, objeto: corto(r.descripcion, 220), rubro: n.rubro, ...(p.fechaCierre ? { apertura: p.fechaCierre.slice(0, 10), ...(p.fechaCierre.length > 10 ? { hora: p.fechaCierre.slice(11, 16) } : {}) } : {}), lugar: p.fuentes[0] === 'ComprasMX' ? 'ComprasMX' : p.lugar, trad: { en: { objeto: corto(r.descripcion, 220) } } })),
    fuente: { nombre: `Postor Abierto (datos de ${p.fuentes[0] === 'ComprasMX' ? 'ComprasMX' : 'portales estatales'}) – ${numero}`, url: p.url },
    trad: { en: {
      titulo: `${mayus(espEn)}: ${corto(p.comprador, 70)} – ${corto(p.titulo, 90)}`,
      resumen: `Tender ${numero} on ${portalEn}: "${corto(p.titulo, 220)}".${parteEn}${cEn ? ` Bid submission and opening: ${cEn} (local time).` : ''} Detected automatically.`,
      accion: `Review the items and terms on ${portalEn} and submit your bid${cEn ? ` before ${cEn}` : ''}.`,
    } },
  };
}

// PAMI: una noticia por delegación y rubro con todas sus compras abiertas (son muchas y chicas).
function dePami(procesos, manual) {
  const grupos = new Map();
  for (const p of procesos) {
    if (!p.fuentes?.includes('PAMI') || (p.fechaCierre || '').slice(0, 10) < hoy) continue;
    const r = p.renglones[0];
    // Nivel Central: si la tarea diaria ya cargó a mano la compra, no se repite.
    if (p.destino === 'Nivel Central' && manual.includes(r.numero)) continue;
    const k = `${p.destino}|${r.rubro}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(p);
  }
  return [...grupos.entries()].map(([k, ps]) => {
    const [destino, rubro] = k.split('|');
    ps.sort((a, b) => a.fechaCierre.localeCompare(b.fechaCierre) || a.id.localeCompare(b.id));
    const esps = ps.map((p) => p.renglones[0].especialidad);
    const esp = listaEsp(esps), espEn = listaEsp(esps, true);
    const n = ps.length, una = n === 1;
    const ini = cuando(ps[0].fechaCierre), fin = cuando(ps[n - 1].fechaCierre), iniEn = cuando(ps[0].fechaCierre, true), finEn = cuando(ps[n - 1].fechaCierre, true);
    const fechas = una || ini === fin ? `Apertura: ${ini}` : `Aperturas del ${ini} al ${fin}`;
    const fechasEn = una || ini === fin ? `Opening: ${iniEn}` : `Openings from ${iniEn} to ${finEn}`;
    const muestra = ps.slice(0, 3).map((p) => `${p.renglones[0].numero} (${corto(p.titulo, 110)})`).join('; ');
    return {
      id: `ar-pami-${destino.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}-${rubro}`,
      nivel: 'amarillo',
      tipo: 'licitacion',
      rubro,
      etapa: 'nueva',
      fecha: ps.map((p) => p.detectado).sort().pop() || hoy,
      ambito: destino === 'Nivel Central' ? 'Nación' : destino,
      organismo: `PAMI – ${destino}`,
      titulo: `${mayus(esp)}: PAMI ${destino} tiene ${una ? 'una compra abierta' : n + ' compras abiertas'}`,
      resumen: `PAMI (${destino}) tiene en curso ${una ? 'una compra' : n + ' compras'} de ${esp}. ${fechas}. ${una ? 'Objeto' : 'Entre ellas'}: ${muestra}. Detectadas automáticamente en el buscador de compras de PAMI.`,
      accion: 'Buscar el número en el buscador de compras de PAMI, bajar el pliego y cotizar antes de la apertura.',
      licitaciones: ps.map((p) => ({ numero: `${p.modalidad} ${p.renglones[0].numero}`, objeto: corto(p.titulo, 220), rubro, apertura: p.fechaCierre.slice(0, 10), hora: p.fechaCierre.slice(11, 16), lugar: `PAMI ${destino}`, trad: { en: { objeto: corto(p.titulo, 220) } } })),
      renglones_total: n,
      claves: ps.flatMap((p) => p.claves),
      fuente: { nombre: 'PAMI – Prestadores (buscador de compras)', url: ps[0].url },
      automatica: true,
      trad: { en: {
        titulo: `${mayus(espEn)}: PAMI ${destino} has ${una ? 'one open purchase' : n + ' open purchases'}`,
        resumen: `PAMI (${destino}) has ${una ? 'one ongoing purchase' : n + ' ongoing purchases'} for ${espEn}. ${fechasEn}. ${una ? 'Item' : 'Including'}: ${muestra}. Detected automatically in PAMI's purchasing search.`,
        accion: "Look up the number in PAMI's purchasing search, download the documents and quote before the opening.",
      } },
    };
  });
}

// Adjudicaciones con precio por ítem (PNCP trae proveedor y precio homologado por ítem).
function adjudicacionesDe(p) {
  const porProv = new Map();
  for (const r of p.renglones) {
    const a = r.adjudicado;
    if (!a?.proveedor || !(a.valorTotal > 0)) continue;
    const k = `${r.rubro || 'cardiovascular'}|${a.proveedor}`;
    if (!porProv.has(k)) porProv.set(k, []);
    porProv.get(k).push(r);
  }
  const ctrl = p.claves.find((c) => c.startsWith('pncp:'))?.slice(5) || p.id;
  return [...porProv.entries()].map(([clave, rs]) => {
    const rubro = clave.split('|')[0];
    const prov = clave.slice(rubro.length + 1);
    const monto = Math.round(rs.reduce((s, r) => s + r.adjudicado.valorTotal, 0) * 100) / 100;
    const precios = rs
      .filter((r) => r.adjudicado.valorUnitario > 0)
      .map((r) => ({ item: corto(r.descripcion, 120), precio: r.adjudicado.valorUnitario, ...(r.cantidad ? { cantidad: r.cantidad } : {}), trad: { en: { item: corto(r.descripcion, 120) } } }));
    const detalle = rs.map((r) => `${r.numero}: ${r.cantidad ?? '?'} x ${moneda(r.adjudicado.valorUnitario, p.moneda) || '?'} = ${moneda(r.adjudicado.valorTotal, p.moneda)} (${corto(r.descripcion, 80)})`).join('; ');
    return {
      id: `${p.id}${rubro === 'cardiovascular' ? '' : '-' + rubro}-${prov.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').slice(0, 40)}`,
      fecha: rs.map((r) => r.adjudicado.fecha).filter(Boolean).sort().pop() || p.actualizado || hoy,
      ambito: p.lugar || PAIS_ES[p.pais],
      organismo: p.comprador || p.organismo || '',
      procedimiento: `${p.modalidad || 'Compra'} (PNCP ${ctrl})`,
      objeto: corto(p.titulo, 200),
      rubro,
      proveedor: prov,
      monto,
      moneda: p.moneda,
      detalle,
      vence: null,
      ...(precios.length ? { precios } : {}),
      fuente: { nombre: 'PNCP (Portal Nacional de Contratações Públicas)', url: p.url },
      automatica: true,
      trad: { en: { objeto: corto(p.titulo, 200), detalle } },
    };
  });
}

const resumen = {};
// Compras anuladas, revocadas o borradas del portal: no se muestran como licitaciones.
const caida = (p) => /anulad|revogad|exclu/i.test(p.situacion || '');
for (const [pais, [fNot, fAdj]] of Object.entries(ARCH)) {
  const fp = path.join(DATOS, `procesos-${pais}.json`);
  if (!fs.existsSync(fp)) continue;
  const procs = leer(fp).procesos.filter((p) => (p.actualizado || '') >= desde && p.renglones?.length && !caida(p));
  const not = leer(path.join(RAIZ, fNot));
  const adj = leer(path.join(RAIZ, fAdj));
  // Limpieza: noticias/adjudicaciones automáticas cuyo proceso ya no está en la captura (filtro más fino).
  const pami = pais === 'ar' ? dePami(leer(fp).procesos, JSON.stringify(not.noticias.filter((x) => !x.automatica && /PAMI/.test(x.organismo)))) : [];
  const vigentes = new Set([...leer(fp).procesos.filter((p) => !caida(p)).flatMap((p) => porRubro(p).map((g) => g.idNoticia)), ...pami.map((n) => n.id)]);
  const idsProceso = leer(fp).procesos.map((p) => p.id);
  const antesN = not.noticias.length, antesA = adj.adjudicaciones.length;
  not.noticias = not.noticias.filter((x) => !x.automatica || vigentes.has(x.id));
  adj.adjudicaciones = adj.adjudicaciones.filter((x) => !x.automatica || idsProceso.some((id) => x.id.startsWith(id + '-')));
  const borradas = antesN - not.noticias.length + (antesA - adj.adjudicaciones.length);
  const textoNot = JSON.stringify(not.noticias);
  const textoAdj = JSON.stringify(adj.adjudicaciones);
  let nuevas = 0, actualizadas = 0, adjNuevas = 0;
  for (const n of pami) {
    const i = not.noticias.findIndex((x) => x.id === n.id);
    if (i < 0) not.noticias.push(n), nuevas++;
    else if (JSON.stringify(not.noticias[i]) !== JSON.stringify(n)) (not.noticias[i] = n), actualizadas++;
  }
  for (const p of procs) {
    if (p.fuentes.includes('PAMI')) continue;
    for (const g of porRubro(p)) {
    // En los rubros nuevos solo entran licitaciones abiertas (o ya publicadas, para actualizarlas).
    const abierta = g.renglones.some((r) => (r.cierre || g.fechaCierre || '').slice(0, 10) >= hoy);
    // De la plataforma española entran solo abiertas: publica miles de compras chicas ya cerradas.
    if ((g.rubro !== 'cardiovascular' || ['PLACSP', 'COMPR.AR', 'ComprasMX', 'Portal estatal'].includes(g.fuentes.join())) && !abierta && !not.noticias.some((x) => x.id === g.idNoticia)) continue;
    const n = noticiaDe(g);
    const i = not.noticias.findIndex((x) => x.id === n.id);
    if (i >= 0) {
      if (not.noticias[i].automatica && JSON.stringify(not.noticias[i]) !== JSON.stringify(n)) {
        not.noticias[i] = n;
        actualizadas++;
      }
    } else {
      // Duplicado con algo cargado a mano por la tarea diaria: se reconoce por el número TED / PNCP.
      const numeros = p.claves.map((c) => c.replace(/^exp:\w\w:/, 'exp:').split(':').slice(1).join(':')).filter((c) => c.length > 6 && !c.includes('-0000-'));
      if (!numeros.some((c) => textoNot.includes(c))) {
        not.noticias.push(n);
        nuevas++;
      }
    }
    }
    if (p.pais === 'br' && ['adjudicacion', 'orden_compra'].includes(p.etapa)) {
      for (const a of adjudicacionesDe(p)) {
        if (adj.adjudicaciones.some((x) => x.id === a.id)) continue;
        const ctrl = p.claves.find((c) => c.startsWith('pncp:'))?.slice(5);
        if (ctrl && textoAdj.includes(ctrl) && textoAdj.includes(a.proveedor)) continue;
        adj.adjudicaciones.push(a);
        adjNuevas++;
      }
    }
  }
  if (nuevas || actualizadas || borradas) {
    not.noticias.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    not.actualizado = hoy;
    escribir(path.join(RAIZ, fNot), not);
  }
  if (adjNuevas || antesA !== adj.adjudicaciones.length) {
    adj.adjudicaciones.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    adj.actualizado = hoy;
    escribir(path.join(RAIZ, fAdj), adj);
  }
  resumen[pais] = { nuevas, actualizadas, adjNuevas, borradas };
}
console.log('Publicado:', JSON.stringify(resumen));
