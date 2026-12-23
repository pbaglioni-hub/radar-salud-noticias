// Argentina — PAMI: buscador público de compras en curso (nivel central, UGL/delegaciones y efectores propios).
// Un solo pedido por nivel trae todo lo abierto. publicar.mjs agrupa las compras chicas por delegación y rubro.
import { clasificar } from '../lib/rubros.mjs';
import { conReintentos, limpio } from '../lib/red.mjs';

const BASE = 'https://prestadores.pami.org.ar/';
const NIVELES = [
  { par: 1, nombre: 'Nivel Central', url: `${BASE}result.php?c=7-5&par=1` },
  { par: 2, nombre: null, url: `${BASE}result.php?c=7-5&par=2` },
  { par: 3, nombre: null, url: `${BASE}result.php?c=7-5&par=3` },
];

const bajar = (par) =>
  conReintentos(async () => {
    const r = await fetch(`${BASE}includes/compras.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'RadarSalud/1.0 (+https://radarsalud.app)' },
      body: `accion=search()&tipo_compra=0&destino_compra=0&num_compra=&desc_compra=&fecha_ant=&fecha_post=&estado_compra=1&par=${par}`,
      signal: AbortSignal.timeout(120000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.text();
  });

// Pliegos pegados como descripción: queda solo el rubro y el objeto.
const acortar = (t) => t.replace(/^PLIEGO DE BASES Y CONDICIONES PARTICULARES\s*/i, '').replace(/^LA PRESENTE TIENE COMO OBJETO ADQUIRIR INSUMOS MÉDICOS PARA PERSONAS AFILIADAS AL INSSJP, CONSISTENTE EN\s*/i, '').replace(/^SE SOLICITA PRESUPUESTO COMPULSA ABREVIADA\s*/i, '').replace(/^(La presente COMPULSA ABREVIADA|El presente trámite) tiene por objeto la adquisición de\s*/i, '').replace(/,?\s*SEG[UÚ]N LAS CARACTER[IÍ]STICAS DETALLADAS EN EL PLIEGO[\s\S]*$/i, '').replace(/\bI+\.\s*PRESENTACI[OÓ]N DE OFERTAS[\s\S]*$/i, '').trim();

export function filas(html) {
  return [...html.matchAll(/<tr(?:\s[^>]*)?>([\s\S]*?)<\/tr>/g)]
    .map((m) => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => limpio(c[1])))
    .map((c) => {
      const i = c.findIndex((x) => /^EX-/i.test(x));
      const f = c.findIndex((x) => /^\d\d\/\d\d\/\d{4} \d\d:\d\d/.test(x));
      return i < 2 || f < 0 ? null : { numero: c[0], tipo: c[1], destino: i > 2 ? c[2] : null, expediente: c[i].replace(/\s+/g, ''), detalle: acortar(c[i + 1]), fecha: c[f] };
    })
    .filter(Boolean);
}

export async function capturar(store, { log = console.log } = {}) {
  let revisados = 0, cambios = 0;
  for (const n of NIVELES) {
    const lista = filas(await bajar(n.par));
    if (!lista.length) throw new Error(`nivel ${n.par}: la lista vino vacía (¿cambió la página?)`);
    for (const f of lista) {
      revisados++;
      const cl = clasificar(f.detalle);
      if (!cl) continue;
      const [d, m, a] = f.fecha.slice(0, 10).split('/');
      const cierre = `${a}-${m}-${d}T${f.fecha.slice(11, 16)}`;
      const destino = n.nombre || f.destino;
      const p = {
        id: `ar-pami-${f.expediente.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${f.numero.replace(/\D+/g, '-')}`,
        pais: 'ar',
        fuentes: ['PAMI'],
        claves: [`pami:${f.expediente}:${f.numero}`],
        titulo: f.detalle.slice(0, 500),
        comprador: `PAMI – ${destino}`,
        destino,
        lugar: n.par === 1 ? 'Nación' : destino,
        modalidad: f.tipo,
        fechaCierre: cierre,
        moneda: 'ARS',
        url: n.url,
        renglonesTotal: 1,
        renglones: [{ numero: f.numero, descripcion: f.detalle.slice(0, 400), especialidad: cl.especialidad, rubro: cl.rubro, cierre: cierre.slice(0, 10) }],
        anexos: [],
        ganadores: [],
        etapa: 'nueva',
      };
      if (store.guardar(p)) cambios++;
    }
  }
  log(`PAMI: ${revisados} compras en curso revisadas, ${cambios} de los rubros de Radar nuevas o cambiadas`);
}
