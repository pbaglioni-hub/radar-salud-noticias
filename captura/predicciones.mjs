// Genera "Próximas compras" (predicciones-XX.json) a partir de las adjudicaciones cargadas.
// - base "vencimiento": el contrato tiene fecha de fin -> la recompra se espera entre 120 días antes y 30 después.
// - base "patron": sin fecha de fin -> se espera una recompra anual alrededor del aniversario de la adjudicación.
// Las predicciones que no generó este script (id sin prefijo "pred-auto-") se conservan tal cual.
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PAISES = { ar: '', mx: '-mx', br: '-br', cl: '-cl', es: '-es', it: '-it' };
const LUGAR = { ar: 'Argentina', mx: 'México', br: 'Brasil', cl: 'Chile', es: 'España', it: 'Italia' };
const OCULTOS = new Set(['oncologia']);
const DIA = 86400000;
const EQUIPO = /\b(equipo|equipos|equipment|angiograf|angiograph|monitor|tomograf|resonador|resonancia magnetica|ecograf|rayos x|incubadora|mantenimiento|maintenance|apparecchiatur|attrezzatur|manutenzion)/;

const hoy = new Date(process.env.HOY || new Date().toISOString().slice(0, 10));
const iso = d => new Date(d).toISOString().slice(0, 10);
const mas = (fecha, dias) => iso(new Date(fecha).getTime() + dias * DIA);
const leer = f => { try { return JSON.parse(fs.readFileSync(path.join(RAIZ, f), 'utf8')); } catch { return null; } };
const lista = (d, k) => (Array.isArray(d) ? d : (d?.[k] || []));
const fechaOk = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const normal = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

let total = 0;
for (const [pais, suf] of Object.entries(PAISES)) {
  const adj = lista(leer(`adjudicaciones${suf}.json`), 'adjudicaciones');
  const archivo = `predicciones${suf}.json`;
  const previo = leer(archivo) || { predicciones: [] };
  const manuales = lista(previo, 'predicciones').filter(p => !String(p.id || '').startsWith('pred-auto-'));
  const yaCubiertas = new Set(manuales.map(p => p.adjudicacionId).filter(Boolean));
  const hoyIso = iso(hoy);

  // Agrupa compras del mismo comprador y objeto para detectar patrón de varios años.
  const grupos = new Map();
  for (const a of adj) {
    if (!a || OCULTOS.has(a.rubro) || !fechaOk(a.fecha) || yaCubiertas.has(a.id)) continue;
    const k = `${normal(a.organismo)}|${normal(a.objeto).slice(0, 60)}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(a);
  }

  const nuevas = [];
  for (const compras of grupos.values()) {
    compras.sort((x, y) => y.fecha.localeCompare(x.fecha));
    const u = compras[0];
    const años = [...new Set(compras.map(c => c.fecha.slice(0, 4)))].sort();
    let base, desde, hasta, confianza;
    if (fechaOk(u.vence)) {
      base = 'vencimiento';
      desde = mas(u.vence, -120);
      hasta = mas(u.vence, 30);
      confianza = 'alta';
    } else {
      // Los equipos no se recompran todos los años: sin fecha de fin no se predicen.
      if (EQUIPO.test(normal(`${u.objeto} ${u.trad?.es?.objeto || ''}`))) continue;
      // Recompra anual estimada: aniversario de la última adjudicación ± 60 días (si ya pasó, el siguiente).
      let aniv = mas(u.fecha, 365);
      while (mas(aniv, 60) < hoyIso) aniv = mas(aniv, 365);
      if ((new Date(aniv) - new Date(u.fecha)) / DIA > 550) continue; // compra muy vieja: no se predice
      base = 'patron';
      desde = mas(aniv, -60);
      hasta = mas(aniv, 60);
      confianza = años.length >= 2 ? 'media' : 'baja';
    }
    if (hasta < hoyIso) continue;
    if (desde < hoyIso && base === 'vencimiento') desde = hoyIso;
    const esIngles = !!u.trad?.es?.objeto; // archivos viejos con texto principal en inglés
    const objEs = esIngles ? u.trad.es.objeto : u.objeto;
    const objEn = esIngles ? u.objeto : (u.trad?.en?.objeto || u.objeto);
    nuevas.push({
      id: `pred-auto-${u.id}`,
      pais,
      comprador: u.organismo,
      lugar: u.ambito && !/^(federal|nacional|national)$/i.test(u.ambito) ? u.ambito : LUGAR[pais],
      productoId: u.rubro || 'otros',
      producto: objEs,
      producto_en: objEn,
      rubro: u.rubro || 'otros',
      base,
      confianza,
      desde,
      hasta,
      años,
      ultima: {
        fecha: u.fecha,
        proveedor: u.proveedor,
        monto: typeof u.monto === 'number' ? u.monto : null,
        moneda: u.moneda || null,
        vence: fechaOk(u.vence) ? u.vence : null,
        objeto: objEs,
        ref: u.procedimiento || u.id,
      },
      historial: compras.slice(0, 5).map(c => ({ fecha: c.fecha, proveedor: c.proveedor, monto: typeof c.monto === 'number' ? c.monto : null })),
      url: u.fuente?.url || null,
      adjudicacionId: u.id,
      fuente: 'Radar · adjudicaciones',
    });
  }

  const todas = [...manuales.filter(p => (p.hasta || '') >= hoyIso), ...nuevas]
    .sort((x, y) => x.desde.localeCompare(y.desde));
  fs.writeFileSync(path.join(RAIZ, archivo), JSON.stringify({ actualizado: hoyIso, predicciones: todas }, null, 1) + '\n');
  total += todas.length;
  console.log(`${pais}: ${manuales.length} previas, ${nuevas.length} automáticas -> ${todas.length} vigentes`);
}
console.log('total', total);
