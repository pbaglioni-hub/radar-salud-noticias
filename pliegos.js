// Analizador de pliegos con IA (Radar Pro).
// La empresa sube el PDF del pliego; el servidor (Claude) extrae requisitos técnicos, documentación,
// garantías, muestras y plazos. Acá se arma el checklist y la matriz de cumplimiento ítem por ítem,
// que se guardan en el teléfono y se pueden exportar a PDF.
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ANALIZADOR_URL } from './config';

const ELECTRICO = '#1E63FF';
const TINTA = '#14213D';
const GRIS = '#5C6475';
const ROJO = '#D7263D';
const VERDE = '#2BA84A';
const AMBAR = '#E08E0B';
const CLAVE = 'radar:pliegos';

const TX = {
  es: {
    titulo: 'Analizador de pliegos',
    lema: 'Subí el PDF del pliego y la IA saca los requisitos técnicos, la documentación, las garantías, las muestras y los plazos. Con eso arma tu checklist y la matriz de cumplimiento ítem por ítem.',
    subir: 'Subir pliego (PDF)',
    analizando: 'Analizando el pliego… puede tardar uno o dos minutos. No cierres la app.',
    leyendo: 'Leyendo el archivo…',
    mios: 'Pliegos analizados',
    vacio: 'Todavía no analizaste ningún pliego.',
    uso: (u, l) => `Usaste ${u} de ${l} análisis este mes.`,
    aviso: 'La IA puede omitir o malinterpretar requisitos. Revisá siempre el pliego original y sus circulares antes de presentar la oferta.',
    tabs: { plazos: 'Resumen y plazos', checklist: 'Checklist', matriz: 'Matriz de cumplimiento' },
    fechas: 'Fechas y plazos',
    documentacion: 'Documentación',
    garantias: 'Garantías',
    muestras: 'Muestras',
    causales: 'Causales de descalificación',
    observaciones: 'Observaciones',
    obligatorio: 'Obligatorio',
    listos: (a, b) => `${a} de ${b} listos`,
    cumple: 'Cumple',
    parcial: 'Parcial',
    noCumple: 'No cumple',
    nota: 'Nota (marca, modelo, cómo lo cumplimos…)',
    resumenMatriz: (c, p, n, s) => `${c} cumple · ${p} parcial · ${n} no cumple · ${s} sin revisar`,
    sinRequisitos: 'El análisis no encontró requisitos técnicos por ítem.',
    exportar: 'Exportar PDF',
    borrar: 'Borrar',
    borrarPregunta: '¿Borrar este análisis del teléfono?',
    cancelar: 'Cancelar',
    volver: '‹ Pliegos',
    ref: 'ref.',
    truncado: 'El pliego es muy largo y el análisis puede estar incompleto: revisá las últimas secciones a mano.',
    errores: {
      sin_pro: 'El analizador es parte de Radar Pro. Tu suscripción no figura activa.',
      limite: 'Llegaste al límite de análisis de este mes. Se renueva el mes que viene.',
      archivo_grande: 'El PDF es muy grande (máximo 30 MB). Probá con el pliego sin anexos de planos o imágenes.',
      no_es_pdf: 'El archivo no es un PDF válido.',
      red: 'No se pudo conectar con el servidor. Revisá tu conexión e intentá de nuevo.',
      config: 'El analizador todavía no está disponible.',
      otro: 'No se pudo analizar el pliego. Intentá de nuevo en unos minutos.',
    },
    pdfTitulo: 'Análisis de pliego — Radar Regulatorio de Salud',
    estado: 'Estado',
    requisito: 'Requisito',
    item: 'Ítem',
    hecho: 'Hecho',
    pendiente: 'Pendiente',
  },
  en: {
    titulo: 'Tender document analyzer',
    lema: 'Upload the tender PDF and AI extracts the technical requirements, required documents, guarantees, samples and deadlines. It then builds your checklist and an item-by-item compliance matrix.',
    subir: 'Upload tender (PDF)',
    analizando: 'Analyzing the document… it can take one or two minutes. Keep the app open.',
    leyendo: 'Reading the file…',
    mios: 'Analyzed tenders',
    vacio: 'You have not analyzed any tender yet.',
    uso: (u, l) => `You used ${u} of ${l} analyses this month.`,
    aviso: 'AI can miss or misread requirements. Always check the original document and its amendments before bidding.',
    tabs: { plazos: 'Summary & deadlines', checklist: 'Checklist', matriz: 'Compliance matrix' },
    fechas: 'Dates and deadlines',
    documentacion: 'Documents',
    garantias: 'Guarantees',
    muestras: 'Samples',
    causales: 'Grounds for disqualification',
    observaciones: 'Notes',
    obligatorio: 'Mandatory',
    listos: (a, b) => `${a} of ${b} done`,
    cumple: 'Complies',
    parcial: 'Partial',
    noCumple: 'Does not comply',
    nota: 'Note (brand, model, how we comply…)',
    resumenMatriz: (c, p, n, s) => `${c} comply · ${p} partial · ${n} do not · ${s} not reviewed`,
    sinRequisitos: 'The analysis found no item-level technical requirements.',
    exportar: 'Export PDF',
    borrar: 'Delete',
    borrarPregunta: 'Delete this analysis from the phone?',
    cancelar: 'Cancel',
    volver: '‹ Tenders',
    ref: 'ref.',
    truncado: 'The document is very long and the analysis may be incomplete: check the last sections manually.',
    errores: {
      sin_pro: 'The analyzer is part of Radar Pro. Your subscription is not active.',
      limite: 'You reached this month’s analysis limit. It resets next month.',
      archivo_grande: 'The PDF is too large (30 MB max). Try the document without drawing or image annexes.',
      no_es_pdf: 'The file is not a valid PDF.',
      red: 'Could not reach the server. Check your connection and try again.',
      config: 'The analyzer is not available yet.',
      otro: 'The document could not be analyzed. Try again in a few minutes.',
    },
    pdfTitulo: 'Tender analysis — Health Regulatory Radar',
    estado: 'Status',
    requisito: 'Requirement',
    item: 'Item',
    hecho: 'Done',
    pendiente: 'Pending',
  },
};

const arr = (x) => (Array.isArray(x) ? x : []);

// Ítems del checklist: documentación, garantías, muestras y plazos.
function itemsChecklist(a, x) {
  const out = [];
  arr(a.documentacion).forEach((d, i) => out.push({ k: `d${i}`, grupo: x.documentacion, titulo: d.documento, meta: [d.obligatorio ? x.obligatorio : null, d.momento, d.detalle, d.referencia && `${x.ref} ${d.referencia}`].filter(Boolean).join(' · ') }));
  arr(a.garantias).forEach((g, i) => out.push({ k: `g${i}`, grupo: x.garantias, titulo: [g.tipo, g.valor].filter(Boolean).join(': '), meta: [g.forma, g.plazo, g.referencia && `${x.ref} ${g.referencia}`].filter(Boolean).join(' · ') }));
  arr(a.muestras).forEach((m, i) => out.push({ k: `m${i}`, grupo: x.muestras, titulo: m.detalle, meta: [m.plazo, m.lugar, m.referencia && `${x.ref} ${m.referencia}`].filter(Boolean).join(' · ') }));
  arr(a.fechas).forEach((f, i) => out.push({ k: `f${i}`, grupo: x.fechas, titulo: f.evento, meta: [f.fecha, f.hora, f.detalle, f.referencia && `${x.ref} ${f.referencia}`].filter(Boolean).join(' · ') }));
  return out;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function exportarPDF(p, x) {
  const a = p.analisis;
  const checks = itemsChecklist(a, x);
  const est = { c: x.cumple, p: x.parcial, n: x.noCumple };
  const html = `<html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Helvetica;font-size:11px;color:#14213D;padding:24px}
    h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:18px 0 6px;color:#1E63FF}
    table{width:100%;border-collapse:collapse} td,th{border:1px solid #DCE1EA;padding:5px;vertical-align:top;text-align:left}
    th{background:#EAF0FF} .ok{color:#2BA84A;font-weight:700} .no{color:#D7263D;font-weight:700} .pa{color:#E08E0B;font-weight:700}
    .nota{color:#5C6475;font-size:10px;margin-top:16px}</style></head><body>
    <h1>${esc(a.titulo || p.nombre)}</h1>
    <div>${esc([a.organismo, a.numero].filter(Boolean).join(' · '))}</div>
    <p>${esc(a.resumen)}</p>
    <h2>${x.tabs.checklist}</h2>
    <table><tr><th>${x.item}</th><th></th><th>${x.estado}</th></tr>
    ${checks.map((c) => `<tr><td><b>${esc(c.grupo)}</b>: ${esc(c.titulo)}</td><td>${esc(c.meta)}</td><td class="${p.marcas?.[c.k] ? 'ok' : 'pa'}">${p.marcas?.[c.k] ? x.hecho : x.pendiente}</td></tr>`).join('')}
    </table>
    <h2>${x.tabs.matriz}</h2>
    <table><tr><th>${x.item}</th><th>${x.requisito}</th><th>${x.estado}</th><th>${x.nota.split(' (')[0]}</th></tr>
    ${arr(a.requisitos_tecnicos).map((r, i) => { const m = p.matriz?.[i] || {}; const cl = m.e === 'c' ? 'ok' : m.e === 'n' ? 'no' : m.e === 'p' ? 'pa' : ''; return `<tr><td>${esc([r.renglon, r.item].filter(Boolean).join(' · '))}</td><td>${esc(r.requisito)}${r.referencia ? ` <i>(${x.ref} ${esc(r.referencia)})</i>` : ''}</td><td class="${cl}">${m.e ? est[m.e] : '—'}</td><td>${esc(m.nota || '')}</td></tr>`; }).join('')}
    </table>
    ${arr(a.causales_descalificacion).length ? `<h2>${x.causales}</h2><ul>${arr(a.causales_descalificacion).map((c) => `<li>${esc(c.causal)}${c.referencia ? ` (${x.ref} ${esc(c.referencia)})` : ''}</li>`).join('')}</ul>` : ''}
    <div class="nota">${x.aviso}</div></body></html>`;
  const Print = require('expo-print');
  const { uri } = await Print.printToFileAsync({ html });
  await Share.share({ url: uri, title: x.pdfTitulo }, { subject: x.pdfTitulo });
}

function Chip({ texto, activo, color, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, activo && { backgroundColor: color, borderColor: color }]}>
      <Text style={[s.chipTexto, activo && { color: '#fff' }]}>{texto}</Text>
    </Pressable>
  );
}

function Detalle({ p, x, onCambiar, onVolver, onBorrar }) {
  const [tab, setTab] = useState('checklist');
  const a = p.analisis || {};
  const checks = useMemo(() => itemsChecklist(a, x), [p.id]);
  const hechos = checks.filter((c) => p.marcas?.[c.k]).length;
  const reqs = arr(a.requisitos_tecnicos);
  const cuenta = { c: 0, p: 0, n: 0 };
  reqs.forEach((_, i) => { const e = p.matriz?.[i]?.e; if (e) cuenta[e] += 1; });
  const marcar = (k) => onCambiar({ ...p, marcas: { ...(p.marcas || {}), [k]: !p.marcas?.[k] } });
  const estado = (i, e) => onCambiar({ ...p, matriz: { ...(p.matriz || {}), [i]: { ...(p.matriz?.[i] || {}), e: p.matriz?.[i]?.e === e ? null : e } } });
  const nota = (i, t) => onCambiar({ ...p, matriz: { ...(p.matriz || {}), [i]: { ...(p.matriz?.[i] || {}), nota: t } } });
  let grupoAnterior = null;

  return (
    <View>
      <Pressable onPress={onVolver} hitSlop={8}><Text style={s.volver}>{x.volver}</Text></Pressable>
      <Text style={s.nombre}>{a.titulo || p.nombre}</Text>
      <Text style={s.meta}>{[a.organismo, a.numero, a.objeto].filter(Boolean).join(' · ')}</Text>
      {p.truncado ? <Text style={[s.aviso, { color: AMBAR }]}>{x.truncado}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 10 }}>
        {['checklist', 'matriz', 'plazos'].map((k) => <Chip key={k} texto={x.tabs[k]} activo={tab === k} color={ELECTRICO} onPress={() => setTab(k)} />)}
      </ScrollView>

      {tab === 'plazos' ? (
        <>
          {a.resumen ? <Text style={s.parrafo}>{a.resumen}</Text> : null}
          <Text style={s.grupo}>{x.fechas}</Text>
          {arr(a.fechas).map((f, i) => (
            <View key={i} style={s.fila}>
              <Text style={s.filaTitulo}>{f.evento}</Text>
              <Text style={s.meta}>{[f.fecha, f.hora, f.detalle, f.referencia && `${x.ref} ${f.referencia}`].filter(Boolean).join(' · ')}</Text>
            </View>
          ))}
          {arr(a.causales_descalificacion).length ? (
            <>
              <Text style={[s.grupo, { color: ROJO }]}>⚠︎ {x.causales}</Text>
              {arr(a.causales_descalificacion).map((c, i) => (
                <View key={i} style={s.fila}>
                  <Text style={s.filaTitulo}>{c.causal}</Text>
                  {c.referencia ? <Text style={s.meta}>{x.ref} {c.referencia}</Text> : null}
                </View>
              ))}
            </>
          ) : null}
          {arr(a.observaciones).length ? (
            <>
              <Text style={s.grupo}>{x.observaciones}</Text>
              {arr(a.observaciones).map((o, i) => <Text key={i} style={s.parrafo}>• {o}</Text>)}
            </>
          ) : null}
        </>
      ) : null}

      {tab === 'checklist' ? (
        <>
          <View style={s.barra}><View style={[s.barraLlena, { width: `${checks.length ? (100 * hechos) / checks.length : 0}%` }]} /></View>
          <Text style={s.meta}>{x.listos(hechos, checks.length)}</Text>
          {checks.map((c) => {
            const cab = c.grupo !== grupoAnterior ? <Text style={s.grupo}>{c.grupo}</Text> : null;
            grupoAnterior = c.grupo;
            const ok = !!p.marcas?.[c.k];
            return (
              <View key={c.k}>
                {cab}
                <Pressable onPress={() => marcar(c.k)} style={s.fila}>
                  <View style={[s.check, ok && { backgroundColor: VERDE, borderColor: VERDE }]}>{ok ? <Text style={s.tilde}>✓</Text> : null}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.filaTitulo, ok && { color: GRIS, textDecorationLine: 'line-through' }]}>{c.titulo}</Text>
                    {c.meta ? <Text style={s.meta}>{c.meta}</Text> : null}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </>
      ) : null}

      {tab === 'matriz' ? (
        <>
          <Text style={s.meta}>{x.resumenMatriz(cuenta.c, cuenta.p, cuenta.n, reqs.length - cuenta.c - cuenta.p - cuenta.n)}</Text>
          {reqs.length ? reqs.map((r, i) => {
            const m = p.matriz?.[i] || {};
            return (
              <View key={i} style={s.req}>
                <Text style={s.reqItem}>{[r.renglon, r.item].filter(Boolean).join(' · ')}</Text>
                <Text style={s.filaTitulo}>{r.requisito}</Text>
                {r.referencia ? <Text style={s.meta}>{x.ref} {r.referencia}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <Chip texto={x.cumple} activo={m.e === 'c'} color={VERDE} onPress={() => estado(i, 'c')} />
                  <Chip texto={x.parcial} activo={m.e === 'p'} color={AMBAR} onPress={() => estado(i, 'p')} />
                  <Chip texto={x.noCumple} activo={m.e === 'n'} color={ROJO} onPress={() => estado(i, 'n')} />
                </View>
                <TextInput style={s.input} placeholder={x.nota} placeholderTextColor="#9AA3B5" value={m.nota || ''} onChangeText={(t) => nota(i, t)} multiline />
              </View>
            );
          }) : <Text style={s.meta}>{x.sinRequisitos}</Text>}
        </>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        <Pressable onPress={() => exportarPDF(p, x).catch(() => {})} style={[s.boton, { flex: 1 }]}><Text style={s.botonTexto}>{x.exportar}</Text></Pressable>
        <Pressable onPress={onBorrar} style={[s.boton, { backgroundColor: '#fff', borderWidth: 1, borderColor: ROJO }]}><Text style={[s.botonTexto, { color: ROJO }]}>{x.borrar}</Text></Pressable>
      </View>
      <Text style={s.aviso}>{x.aviso}</Text>
    </View>
  );
}

export function AnalizadorPliegos({ idioma, cabecera, selector, fmt, bottom = 0 }) {
  const x = TX[idioma] || TX.es;
  const [lista, setLista] = useState([]);
  const [abierto, setAbierto] = useState(null);
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState('');
  const [uso, setUso] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(CLAVE).then((v) => v && setLista(JSON.parse(v))).catch(() => {});
  }, []);
  const guardar = (nueva) => {
    setLista(nueva);
    AsyncStorage.setItem(CLAVE, JSON.stringify(nueva)).catch(() => {});
  };

  const subir = async () => {
    setError('');
    if (!ANALIZADOR_URL) return setError(x.errores.config);
    try {
      const DocumentPicker = require('expo-document-picker');
      const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
      if (r.canceled || !r.assets?.[0]) return;
      const archivo = r.assets[0];
      if (archivo.size && archivo.size > 30 * 1024 * 1024) return setError(x.errores.archivo_grande);
      setEstado('leyendo');
      const FS = require('expo-file-system/legacy');
      const pdf = await FS.readAsStringAsync(archivo.uri, { encoding: FS.EncodingType.Base64 });
      const Purchases = require('react-native-purchases').default;
      const usuario = await Purchases.getAppUserID();
      setEstado('analizando');
      let resp;
      try {
        resp = await fetch(`${ANALIZADOR_URL}/analizar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario, idioma, nombre: archivo.name, pdf }) });
      } catch {
        throw new Error('red');
      }
      const data = await resp.json().catch(() => ({}));
      if (data.uso) setUso(data.uso);
      if (!resp.ok || !data.analisis) throw new Error(data.error || 'otro');
      const nuevo = { id: String(Date.now()), nombre: archivo.name, fecha: new Date().toISOString().slice(0, 10), analisis: data.analisis, truncado: !!data.truncado, marcas: {}, matriz: {} };
      guardar([nuevo, ...lista].slice(0, 30));
      setAbierto(nuevo.id);
    } catch (e) {
      setError(x.errores[e.message] || x.errores.otro);
    } finally {
      setEstado(null);
    }
  };

  const p = lista.find((q) => q.id === abierto);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 + bottom }} keyboardShouldPersistTaps="handled">
      {cabecera}
      {selector}
      <View style={{ paddingHorizontal: 16 }}>
        {p ? (
          <Detalle
            p={p}
            x={x}
            onVolver={() => setAbierto(null)}
            onCambiar={(q) => guardar(lista.map((y) => (y.id === q.id ? q : y)))}
            onBorrar={() =>
              Alert.alert(x.borrar, x.borrarPregunta, [
                { text: x.cancelar, style: 'cancel' },
                { text: x.borrar, style: 'destructive', onPress: () => { guardar(lista.filter((y) => y.id !== p.id)); setAbierto(null); } },
              ])
            }
          />
        ) : (
          <>
            <View style={s.tarjeta}>
              <Text style={s.sello}>PRO · IA</Text>
              <Text style={s.titulo}>{x.titulo}</Text>
              <Text style={s.parrafo}>{x.lema}</Text>
              <Pressable onPress={subir} disabled={!!estado} style={({ pressed }) => [s.boton, { marginTop: 12 }, (pressed || estado) && { opacity: 0.7 }]}>
                {estado ? <ActivityIndicator color="#fff" /> : <Text style={s.botonTexto}>{x.subir}</Text>}
              </Pressable>
              {estado ? <Text style={[s.meta, { marginTop: 8 }]}>{estado === 'leyendo' ? x.leyendo : x.analizando}</Text> : null}
              {error ? <Text style={[s.meta, { color: ROJO, marginTop: 8 }]}>{error}</Text> : null}
              {uso ? <Text style={[s.meta, { marginTop: 8 }]}>{x.uso(uso.usados, uso.limite)}</Text> : null}
            </View>
            <Text style={s.grupo}>{x.mios}</Text>
            {lista.length ? lista.map((q) => {
              const checks = itemsChecklist(q.analisis || {}, x);
              const hechos = checks.filter((c) => q.marcas?.[c.k]).length;
              return (
                <Pressable key={q.id} onPress={() => setAbierto(q.id)} style={s.fila}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.filaTitulo} numberOfLines={2}>{q.analisis?.titulo || q.nombre}</Text>
                    <Text style={s.meta} numberOfLines={1}>{[q.analisis?.organismo, fmt ? fmt.fecha(q.fecha) : q.fecha, x.listos(hechos, checks.length)].filter(Boolean).join(' · ')}</Text>
                  </View>
                  <Text style={{ color: ELECTRICO, fontSize: 20 }}>›</Text>
                </Pressable>
              );
            }) : <Text style={s.meta}>{x.vacio}</Text>}
            <Text style={s.aviso}>{x.aviso}</Text>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  tarjeta: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E3E8F0', marginTop: 4 },
  sello: { alignSelf: 'flex-start', backgroundColor: ELECTRICO, color: '#fff', fontWeight: '800', fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  titulo: { fontSize: 22, fontWeight: '800', color: TINTA, marginTop: 8 },
  nombre: { fontSize: 20, fontWeight: '800', color: TINTA, marginTop: 6 },
  parrafo: { fontSize: 15, color: TINTA, lineHeight: 21, marginTop: 6 },
  meta: { fontSize: 13, color: GRIS, marginTop: 2 },
  grupo: { fontSize: 15, fontWeight: '800', color: ELECTRICO, marginTop: 16, marginBottom: 4 },
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E3E8F0' },
  filaTitulo: { fontSize: 15, fontWeight: '700', color: TINTA },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#B8C1D3', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tilde: { color: '#fff', fontWeight: '900' },
  barra: { height: 8, borderRadius: 4, backgroundColor: '#E3E8F0', overflow: 'hidden', marginTop: 4 },
  barraLlena: { height: 8, backgroundColor: VERDE },
  req: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginTop: 10, borderWidth: 1, borderColor: '#E3E8F0' },
  reqItem: { fontSize: 12, fontWeight: '800', color: ELECTRICO, textTransform: 'uppercase', marginBottom: 2 },
  chip: { borderWidth: 1, borderColor: '#DCE1EA', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#fff' },
  chipTexto: { fontSize: 14, color: TINTA, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#DCE1EA', borderRadius: 10, padding: 10, marginTop: 8, fontSize: 14, color: TINTA, minHeight: 40 },
  boton: { backgroundColor: ELECTRICO, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  botonTexto: { color: '#fff', fontWeight: '800', fontSize: 15 },
  volver: { color: ELECTRICO, fontSize: 16, fontWeight: '700', marginTop: 4 },
  aviso: { fontSize: 12, color: GRIS, marginTop: 16, fontStyle: 'italic' },
});
