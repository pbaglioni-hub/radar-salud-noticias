// España e Italia — TED (Tenders Electronic Daily), API v3 sin login.
// Lotes = renglones. Une aviso previo, convocatoria, corrección y adjudicación por procedure-identifier.
import { pedir } from '../lib/http.mjs';
import { normalizar } from '../lib/cardio.mjs';
import { clasificar } from '../lib/rubros.mjs';
const normalizarCorto = (t) => normalizar(t).replace(/\blot(e|to)?\b|\bcod\b|[^a-z]/g, '');

const URL = 'https://api.ted.europa.eu/v3/notices/search';
const PAISES = { it: { iso: 'ITA', idioma: 'ita' }, es: { iso: 'ESP', idioma: 'spa' } };
const CPV = ['33182000', '33182100', '33182200', '33182210', '33182220', '33182240', '33182300', '33141210', '33111720',
  // diabetes
  '33124131', '33615000',
  // diagnóstico por imágenes
  '33111000', '33112000', '33113000', '33115000', '33696800',
  // cirugía general
  '33141120', '33162000', '33169000', '33161000'];
const TERMINOS = {
  it: ['emodinamica', 'stent', 'pacemaker', 'defibrillatori', 'valvole cardiache', 'TAVI', 'elettrofisiologia', 'ablazione', 'endoprotesi', 'cardiochirurgia', 'occlusore', 'angiografo', 'cardiologia interventistica', 'elettrostimolazione',
    'diabete', 'glicemia', 'insulina', 'tomografo', 'risonanza magnetica', 'ecografi', 'mammografo', 'mezzi di contrasto', 'suture', 'suturatrici', 'laparoscopia', 'elettrobisturi'],
  es: ['hemodinámica', 'stent', 'marcapasos', 'desfibrilador', 'válvula cardíaca', 'TAVI', 'electrofisiología', 'ablación', 'endoprótesis', 'cardiología intervencionista', 'cirugía cardiaca', 'oclusor',
    'diabetes', 'glucosa', 'insulina', 'tomógrafo', 'resonancia magnética', 'ecógrafo', 'mamógrafo', 'contraste radiológico', 'suturas', 'grapadoras', 'laparoscopia', 'electrocirugía'],
};
const CAMPOS = ['publication-number', 'publication-date', 'notice-type', 'buyer-name', 'buyer-city', 'notice-title', 'title-proc', 'title-lot', 'description-lot', 'identifier-lot', 'main-classification-lot', 'estimated-value-lot', 'deadline-receipt-tender-date-lot', 'winner-name', 'result-value-lot', 'procedure-identifier', 'internal-identifier-proc'];

// Clasificación por CPV cuando el texto del lote no alcanza.
const POR_CPV = { '33182100': 'cdi', '33182200': 'marcapasos', '33182210': 'marcapasos', '33182240': 'marcapasos', '33182220': 'valvula_quirurgica', '33182300': 'valvula_quirurgica', '33141210': 'balon', '33111720': 'hemodinamia', '33182000': 'hemodinamia',
  '33124131': 'diabetes', '33615000': 'diabetes', '33111000': 'imagenes', '33112000': 'imagenes', '33113000': 'imagenes', '33115000': 'imagenes', '33696800': 'imagenes', '33141120': 'cirugia', '33162000': 'cirugia', '33169000': 'cirugia', '33161000': 'cirugia' };
const NUEVOS = ['diabetes', 'imagenes', 'cirugia'];
const porCpv = (c) => (POR_CPV[c] ? { rubro: NUEVOS.includes(POR_CPV[c]) ? POR_CPV[c] : 'cardiovascular', especialidad: POR_CPV[c] } : null);

const elegir = (dict, idioma) => {
  if (!dict) return '';
  if (typeof dict === 'string') return dict;
  const v = dict[idioma] || dict.eng || dict.spa || dict.ita || Object.values(dict)[0];
  return Array.isArray(v) ? v : v || '';
};
const lista = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

function etapaDe(tipo) {
  if (/^can|^veat/.test(tipo)) return 'adjudicacion';
  if (/^corr/.test(tipo)) return 'modificacion';
  if (/^pin-only|^pin-buyer|^pin-rtl|^pmc/.test(tipo)) return 'plan';
  if (/^compl/.test(tipo)) return 'orden_compra';
  return 'nueva';
}

async function buscar(query, log) {
  const avisos = [];
  for (let page = 1; page <= 10; page++) {
    const d = await pedir(URL, { metodo: 'POST', cuerpo: { query, fields: CAMPOS, limit: 100, page } }).catch((e) => (log(`TED: ${e.message}`), null));
    const n = d?.notices || [];
    avisos.push(...n);
    if (n.length < 100) break;
  }
  return avisos;
}

function aProceso(av, pais) {
  const { idioma } = PAISES[pais];
  const ids = lista(av['identifier-lot']);
  const titulos = lista(elegir(av['title-lot'], idioma));
  const descs = lista(elegir(av['description-lot'], idioma));
  const cpvs = lista(av['main-classification-lot']);
  const valores = lista(av['estimated-value-lot']);
  const cierres = lista(av['deadline-receipt-tender-date-lot']);
  const tituloProc = elegir(av['title-proc'], idioma) || '';
  const total = Math.max(ids.length, titulos.length, 1);
  const renglones = [];
  for (let i = 0; i < total; i++) {
    const texto = `${titulos[i] || ''} ${descs[i] || ''}`;
    let cl = clasificar(texto, tituloProc);
    // El CPV solo decide si el lote no tiene texto útil (por ejemplo "Lote 2: Cód. 11253") y el proceso no es de otra área.
    const sinTexto = normalizarCorto(texto).length < 6;
    if (!cl && porCpv(cpvs[i]) && (sinTexto || clasificar(tituloProc))) cl = porCpv(cpvs[i]);
    if (!cl && total === 1) cl = clasificar(tituloProc);
    if (!cl) continue;
    renglones.push({
      numero: `Lote ${String(ids[i] || i + 1).replace(/^LOT-0*/, '')}`,
      descripcion: (titulos[i] || descs[i] || tituloProc).trim().slice(0, 400),
      especialidad: cl.especialidad,
      rubro: cl.rubro,
      cpv: cpvs[i] || null,
      valorTotalEstimado: valores[i] != null ? Number(valores[i]) : null,
      cierre: (cierres[i] || '').slice(0, 10) || null,
    });
  }
  if (!renglones.length) return null;
  const pub = av['publication-number'];
  const ganadores = lista(elegir(av['winner-name'], idioma) || av['winner-name']?.eng).flat().filter(Boolean);
  const proc = {
    id: `${pais}-ted-${av['procedure-identifier'] || pub}`,
    pais,
    fuentes: ['TED'],
    claves: [`ted:${pub}`, av['procedure-identifier'] ? `tedproc:${av['procedure-identifier']}` : null, av['internal-identifier-proc'] ? `exp:${pais}:${String(av['internal-identifier-proc']).trim()}` : null].filter(Boolean),
    titulo: (tituloProc || String(elegir(av['notice-title'], idioma))).trim().slice(0, 500),
    comprador: lista(elegir(av['buyer-name'], idioma))[0] || null,
    lugar: lista(elegir(av['buyer-city'], idioma))[0] || null,
    modalidad: av['notice-type'],
    fechaPublicacion: (av['publication-date'] || '').slice(0, 10),
    fechaCierre: cierres.filter(Boolean).sort()[0]?.slice(0, 10) || null,
    montoEstimado: valores.reduce((s, v) => s + (Number(v) || 0), 0) || null,
    moneda: 'EUR',
    url: `https://ted.europa.eu/${pais === 'it' ? 'it' : 'es'}/notice/-/detail/${pub}`,
    renglonesTotal: total,
    renglones,
    anexos: [{ titulo: `Aviso TED ${pub} (PDF)`, tipo: 'aviso', url: `https://ted.europa.eu/${pais === 'it' ? 'it' : 'es'}/notice/${pub}/pdf` }],
    ganadores,
    etapa: etapaDe(av['notice-type'] || ''),
  };
  if (proc.etapa === 'adjudicacion') {
    const res = lista(av['result-value-lot']);
    proc.detalleCambio = `Adjudicación publicada en TED ${pub}${ganadores.length ? ': ' + ganadores.slice(0, 6).join(', ') : ''}${res.length ? ` (valor ${res.map(Number).reduce((a, b) => a + b, 0).toLocaleString('es')} EUR)` : ''}`;
  } else if (proc.etapa === 'modificacion') proc.detalleCambio = `Corrección publicada en TED ${pub}`;
  return proc;
}

// Procesos 1-4: captura, aviso como anexo, adjudicaciones/correcciones del mismo procedimiento, claves comunes.
export async function capturar(store, { dias = 3, log = console.log } = {}) {
  const desde = new Date(Date.now() - dias * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
  for (const [pais, { iso }] of Object.entries(PAISES)) {
    const vistos = new Map();
    const consultas = [`buyer-country=${iso} AND publication-date>=${desde} AND classification-cpv IN (${CPV.join(' ')})`, ...TERMINOS[pais].map((t) => `buyer-country=${iso} AND publication-date>=${desde} AND FT~"${t}"`)];
    for (const q of consultas) for (const av of await buscar(q, log)) vistos.set(av['publication-number'], av);
    // Orden cronológico: primero la convocatoria, después la adjudicación del mismo procedimiento.
    const avisos = [...vistos.values()].sort((a, b) => (a['publication-date'] || '').localeCompare(b['publication-date'] || ''));
    let cambios = 0;
    for (const av of avisos) {
      const proc = aProceso(av, pais);
      if (proc && store.guardar(proc)) cambios++;
    }
    log(`TED ${iso}: ${vistos.size} avisos revisados, ${cambios} procesos de los rubros de Radar nuevos o cambiados`);
  }
}
