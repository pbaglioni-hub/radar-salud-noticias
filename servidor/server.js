// Analizador de pliegos con IA — servidor de Radar Regulatorio de Salud (Radar Pro).
// La app manda el PDF del pliego; el servidor verifica en RevenueCat que el usuario tenga Radar Pro,
// controla el cupo mensual, le pide a Claude que extraiga requisitos, documentación, garantías,
// muestras y plazos, y devuelve el análisis en JSON.
//
// Variables de entorno (se cargan en Railway, nunca en el código):
//   ANTHROPIC_API_KEY  clave de la API de Anthropic (obligatoria)
//   REVENUECAT_SECRET  clave secreta de RevenueCat (sk_...) para verificar Radar Pro (obligatoria en producción)
//   MODELO             modelo de Claude (por defecto claude-sonnet-5-5)
//   LIMITE_MENSUAL     análisis por usuario y por mes (por defecto 10)
//   SIN_VERIFICAR=1    solo para pruebas locales: no consulta RevenueCat ni el cupo
import http from 'node:http';
import { extractText, getDocumentProxy } from 'unpdf';

const PORT = Number(process.env.PORT || 3000);
const MODELO = process.env.MODELO || 'claude-sonnet-5-5';
const LIMITE = Number(process.env.LIMITE_MENSUAL || 10);
const ENTITLEMENT = process.env.ENTITLEMENT || 'pro';
const MAX_BYTES = 45 * 1024 * 1024; // cuerpo JSON (el PDF va en base64)
const MAX_PDF = 30 * 1024 * 1024;

const PROMPT = (idioma) => `Sos un analista experto en compras públicas de productos médicos (licitaciones de hospitales y organismos de salud de Argentina, México, Brasil, Chile, Colombia y España).
Te paso el pliego de una licitación. Extraé TODO lo que una empresa proveedora necesita para presentar una oferta válida y no ser descalificada.

Reglas:
- Usá solo lo que dice el pliego. No inventes nada. Si un dato no figura, usá null.
- En "referencia" indicá dónde está en el pliego (página, artículo, cláusula, anexo o renglón), tal como aparezca.
- Las fechas en formato YYYY-MM-DD cuando el pliego da día, mes y año; si no, copiá el texto tal cual en "detalle".
- Requisitos técnicos: uno por cada exigencia verificable de cada renglón/ítem/lote (medidas, materiales, certificaciones, registro sanitario, vida útil, compatibilidad, capacitación, servicio técnico, etc.).
- Documentación: cada papel, formulario, declaración jurada, certificado, poder, constancia o inscripción que se pide, indicando si es obligatorio y en qué momento se presenta (con la oferta, para la adjudicación, con la entrega).
- Garantías: de mantenimiento de oferta, de cumplimiento de contrato, de impugnación, de calidad o técnica, con porcentaje o monto, forma de constitución y plazo.
- Muestras: qué muestras, cuántas, dónde y hasta cuándo entregarlas.
- Plazos: consultas, visita, presentación y apertura de ofertas, entrega, vigencia de la oferta, duración del contrato, pago.
- Causales de descalificación o rechazo de la oferta que menciona el pliego.
- Escribí todos los textos en ${idioma === 'en' ? 'inglés' : 'español'}, breves y concretos.

Respondé SOLO con un objeto JSON válido (sin texto antes ni después, sin bloques de código) con esta forma exacta:
{
 "titulo": string|null, "organismo": string|null, "numero": string|null, "objeto": string|null,
 "resumen": string,
 "fechas": [{"evento": string, "fecha": "YYYY-MM-DD"|null, "hora": string|null, "detalle": string|null, "referencia": string|null}],
 "requisitos_tecnicos": [{"renglon": string|null, "item": string, "requisito": string, "referencia": string|null}],
 "documentacion": [{"documento": string, "detalle": string|null, "obligatorio": boolean, "momento": string|null, "referencia": string|null}],
 "garantias": [{"tipo": string, "valor": string|null, "forma": string|null, "plazo": string|null, "referencia": string|null}],
 "muestras": [{"detalle": string, "plazo": string|null, "lugar": string|null, "referencia": string|null}],
 "causales_descalificacion": [{"causal": string, "referencia": string|null}],
 "observaciones": [string]
}`;

function responder(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    const partes = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > MAX_BYTES) {
        reject(Object.assign(new Error('archivo_grande'), { status: 413 }));
        req.destroy();
        return;
      }
      partes.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(partes)));
    req.on('error', reject);
  });
}

const mesActual = () => new Date().toISOString().slice(0, 7).replace('-', '');

async function verificarPro(usuario) {
  if (process.env.SIN_VERIFICAR === '1') return { ok: true, usados: 0 };
  const secreto = process.env.REVENUECAT_SECRET;
  if (!secreto) return { ok: false, status: 500, error: 'servidor_sin_configurar' };
  const r = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(usuario)}`, {
    headers: { Authorization: `Bearer ${secreto}` },
  });
  if (!r.ok) return { ok: false, status: 403, error: 'sin_pro' };
  const s = (await r.json()).subscriber || {};
  const ent = (s.entitlements || {})[ENTITLEMENT];
  const activo = ent && (!ent.expires_date || new Date(ent.expires_date) > new Date());
  if (!activo) return { ok: false, status: 403, error: 'sin_pro' };
  const attr = (s.subscriber_attributes || {})[`pliegos_${mesActual()}`];
  const usados = Number(attr?.value || 0);
  if (usados >= LIMITE) return { ok: false, status: 429, error: 'limite', usados };
  return { ok: true, usados };
}

async function sumarUso(usuario, usados) {
  if (process.env.SIN_VERIFICAR === '1') return;
  await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(usuario)}/attributes`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.REVENUECAT_SECRET}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ attributes: { [`pliegos_${mesActual()}`]: { value: String(usados + 1) } } }),
  }).catch(() => {});
}

// Si el PDF tiene texto, se manda el texto (más barato); si es un escaneo, se manda el PDF entero.
async function prepararContenido(pdf) {
  let paginas = 0;
  let texto = '';
  try {
    const doc = await getDocumentProxy(new Uint8Array(pdf));
    const r = await extractText(doc, { mergePages: false });
    paginas = r.totalPages;
    texto = r.text.map((t, i) => `[Página ${i + 1}]\n${t}`).join('\n\n');
  } catch {
    // PDF raro: que Claude lo lea directo.
  }
  const util = texto.replace(/\[Página \d+\]/g, '').replace(/\s+/g, ' ').trim().length;
  if (paginas && util / paginas >= 300) {
    return { modo: 'texto', paginas, bloque: { type: 'text', text: `PLIEGO (texto extraído del PDF, ${paginas} páginas):\n\n${texto.slice(0, 900000)}` } };
  }
  return { modo: 'pdf', paginas, bloque: { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf.toString('base64') } } };
}

function sacarJSON(txt) {
  const limpio = txt.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(limpio);
  } catch {
    const i = limpio.indexOf('{');
    const j = limpio.lastIndexOf('}');
    if (i >= 0 && j > i) return JSON.parse(limpio.slice(i, j + 1));
    throw new Error('respuesta_invalida');
  }
}

async function analizar(pdf, idioma) {
  const { modo, paginas, bloque } = await prepararContenido(pdf);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 280000);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 16000,
        messages: [{ role: 'user', content: [bloque, { type: 'text', text: PROMPT(idioma) }] }],
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      console.error('Anthropic', r.status, JSON.stringify(data).slice(0, 500));
      throw Object.assign(new Error('ia_error'), { status: 502 });
    }
    const texto = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    const analisis = sacarJSON(texto);
    console.log(`ok modo=${modo} paginas=${paginas} in=${data.usage?.input_tokens} out=${data.usage?.output_tokens}`);
    return { analisis, modo, paginas, truncado: data.stop_reason === 'max_tokens' };
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET') return responder(res, 200, { ok: true, servicio: 'radar-pliegos', modelo: MODELO, limite: LIMITE });
    if (req.method !== 'POST' || !req.url.startsWith('/analizar')) return responder(res, 404, { error: 'no_encontrado' });
    if (!process.env.ANTHROPIC_API_KEY) return responder(res, 500, { error: 'servidor_sin_configurar' });

    const cuerpo = JSON.parse((await leerCuerpo(req)).toString('utf8'));
    const usuario = String(cuerpo.usuario || '').slice(0, 200);
    const idioma = cuerpo.idioma === 'en' ? 'en' : 'es';
    if (!usuario || !cuerpo.pdf) return responder(res, 400, { error: 'faltan_datos' });
    const pdf = Buffer.from(cuerpo.pdf, 'base64');
    if (pdf.length > MAX_PDF) return responder(res, 413, { error: 'archivo_grande' });
    if (pdf.subarray(0, 5).toString() !== '%PDF-') return responder(res, 400, { error: 'no_es_pdf' });

    const v = await verificarPro(usuario);
    if (!v.ok) return responder(res, v.status, { error: v.error, usados: v.usados, limite: LIMITE });

    const r = await analizar(pdf, idioma);
    await sumarUso(usuario, v.usados);
    return responder(res, 200, { ...r, uso: { usados: v.usados + 1, limite: LIMITE } });
  } catch (e) {
    console.error(e);
    return responder(res, e.status || 500, { error: e.message === 'archivo_grande' ? 'archivo_grande' : e.status ? e.message : 'error_interno' });
  }
});
server.requestTimeout = 300000;
server.headersTimeout = 310000;
server.listen(PORT, () => console.log(`radar-pliegos escuchando en ${PORT} (modelo ${MODELO}, límite ${LIMITE}/mes)`));
