import sys
P='src/fichas.js'; s=open(P).read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(a[:60],s.count(a)); s=s.replace(a,b)
# textos
rep("""    verFicha: 'Ver ficha ›',
  },
  en: {""","""    verFicha: 'Ver ficha ›',
    paraOfertar: 'Precio para ofertar',
    paraOfertarAyuda: 'Lo que pagaron los compradores en licitaciones resueltas',
    ultimoGanador: 'Último precio ganador',
    zonaGanadora: 'Zona de precio ganador',
    zonaAyuda: 'La mitad de las adjudicaciones cayó en este rango',
    ganadores: 'Quién ganó y a cuánto',
    oferentes: (n) => `${n} ${n === 1 ? 'oferente' : 'oferentes'}`,
    ofertasPerdedoras: 'Ofertas que no ganaron',
    marca: 'marca',
    fieles: 'Compradores fieles',
    fielesAyuda: 'Hospitales que le adjudican casi siempre al mismo proveedor',
    fidelidad: (p, g, t) => `${p}: ${g} de ${t} procesos (${Math.round((100 * g) / t)}%)`,
    proveedorHabitual: 'Proveedor habitual',
    ultimaCompra: 'Última compra',
    ultimaCompraIgual: 'Última compra similar',
  },
  en: {""")
rep("""    verFicha: 'View profile ›',
  },
};""","""    verFicha: 'View profile ›',
    paraOfertar: 'Price to bid',
    paraOfertarAyuda: 'What buyers paid in awarded tenders',
    ultimoGanador: 'Last winning price',
    zonaGanadora: 'Winning price zone',
    zonaAyuda: 'Half of the awards fell in this range',
    ganadores: 'Who won and at what price',
    oferentes: (n) => `${n} ${n === 1 ? 'bidder' : 'bidders'}`,
    ofertasPerdedoras: 'Bids that did not win',
    marca: 'brand',
    fieles: 'Loyal buyers',
    fielesAyuda: 'Hospitals that almost always award to the same supplier',
    fidelidad: (p, g, t) => `${p}: ${g} of ${t} processes (${Math.round((100 * g) / t)}%)`,
    proveedorHabitual: 'Usual supplier',
    ultimaCompra: 'Last purchase',
    ultimaCompraIgual: 'Last similar purchase',
  },
};""")
# precios: marca + ofertas perdedoras
rep("""        cantidad: p.cantidad,
        moneda: a.moneda || '',""","""        cantidad: p.cantidad,
        marca: p.marca || a.marca || null,
        moneda: a.moneda || '',""")
rep("""  return out.sort((x, y) => (y.fecha || '').localeCompare(x.fecha || ''));
}
""","""  return out.sort((x, y) => (y.fecha || '').localeCompare(x.fecha || ''));
}

// Ofertas que no ganaron (campo opcional "ofertas" de cada adjudicación).
export function ofertasPerdedoras(adjudicaciones, idioma) {
  const out = [];
  const vistos = new Set();
  for (const a of adjudicaciones) {
    (a.ofertas || []).forEach((o, i) => {
      if (o.gano || typeof o.precio !== 'number') return;
      const k = `${a.procedimiento || a.id}|${o.proveedor}|${o.item || ''}|${o.precio}`;
      if (vistos.has(k)) return;
      vistos.add(k);
      out.push({ clave: `${a.id}|o${i}`, item: tr(o, 'item', idioma) || o.item || tr(a, 'objeto', idioma), itemOriginal: o.item || a.objeto, precio: o.precio, moneda: a.moneda || '', marca: o.marca || null, proveedor: o.proveedor, organismo: a.organismo, fecha: a.fecha, adj: a });
    });
  }
  return out;
}

const procesoDe = (a) => norm(a.procedimiento || a.id).replace(/\\s*[-–—]\\s*(pre)?adjudicaci[oó]n.*$/, '').trim();

// Fidelidad: en qué proporción de sus procesos un comprador le adjudica al mismo proveedor.
export function fidelidadDe(contratos) {
  const procesos = new Map();
  contratos.forEach((a) => {
    const p = procesoDe(a);
    if (!procesos.has(p)) procesos.set(p, new Set());
    procesos.get(p).add(claveProveedor(a.proveedor));
  });
  const total = procesos.size;
  if (total < 2) return null;
  const cuenta = {};
  const nombre = {};
  contratos.forEach((a) => (nombre[claveProveedor(a.proveedor)] = a.proveedor));
  procesos.forEach((set) => set.forEach((k) => (cuenta[k] = (cuenta[k] || 0) + 1)));
  const [k, g] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
  return { proveedor: nombre[k], ganados: g, total, share: g / total };
}

export function calcularFieles(adjudicaciones) {
  const porComprador = new Map();
  adjudicaciones.forEach((a) => {
    if (organismoMultiple(a.organismo)) return;
    const k = claveOrganismo(a.organismo);
    if (!k) return;
    if (!porComprador.has(k)) porComprador.set(k, { organismo: nombreOrganismo(a.organismo), contratos: [] });
    porComprador.get(k).contratos.push(a);
  });
  return [...porComprador.values()]
    .map((c) => ({ ...c, fid: fidelidadDe(c.contratos) }))
    .filter((c) => c.fid && c.fid.share >= 0.6)
    .sort((a, b) => b.fid.share - a.fid.share || b.fid.total - a.fid.total);
}

// Para una apertura: la última adjudicación del mismo comprador (si es posible, del mismo producto).
export function ultimaCompraDe(adjudicaciones, organismo, objetoLic) {
  const k = claveOrganismo(organismo);
  if (!k) return null;
  const delComprador = adjudicaciones.filter((a) => claveOrganismo(a.organismo) === k && /^\\d{4}-\\d{2}-\\d{2}$/.test(a.fecha)).sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (!delComprador.length) return null;
  const todos = [...PRODUCTOS, ...VALVULAS.flatMap((v) => v.dispositivos)];
  const objL = { titulo: objetoLic || '', resumen: '', licitaciones: [] };
  const prods = todos.filter((p) => coincideProducto(objL, p.id)).map((p) => p.id);
  const igual = prods.length
    ? delComprador.find((a) => prods.some((id) => coincideProducto({ titulo: `${a.objeto} ${(a.precios || []).map((p) => p.item).join(' ')}`, resumen: a.detalle || '', licitaciones: [] }, id)))
    : null;
  return { a: igual || delComprador[0], similar: !!igual };
}
""")
# percentiles en estadisticas
rep("""    return { moneda, min: o[0], mediana: m, max: o[o.length - 1], n: o.length };""","""    const q = (p) => { const i = (o.length - 1) * p; const lo = Math.floor(i); return o[lo] + (o[Math.min(lo + 1, o.length - 1)] - o[lo]) * (i - lo); };
    return { moneda, min: o[0], mediana: m, max: o[o.length - 1], q1: q(0.25), q3: q(0.75), n: o.length };""")
# Ficha comprador: proveedor habitual + oferentes en contratos
rep("""    return { contratos, proveedores: Object.entries(provs).sort((a, b) => b[1] - a[1]), lics, aps };""","""    return { contratos, proveedores: Object.entries(provs).sort((a, b) => b[1] - a[1]), lics, aps, fid: fidelidadDe(contratos) };""")
rep("""              <Encabezado titulo={x.proveedores}>
                {datos.proveedores.length""","""              <Encabezado titulo={x.proveedores}>
                {datos.fid && datos.fid.share >= 0.5 ? (
                  <View style={f.aviso}>
                    <Text style={f.avisoTitulo}>{x.proveedorHabitual}</Text>
                    <Text style={f.avisoTexto}>{x.fidelidad(datos.fid.proveedor, datos.fid.ganados, datos.fid.total)}</Text>
                  </View>
                ) : null}
                {datos.proveedores.length""")
rep("""                <Fila
                  key={p.clave}
                  titulo={`${p.item}: ${fmt.monto(p.precio, p.moneda)}`}
                  meta={[p.cantidad ? x.unidades(p.cantidad) : null, ficha.tipo === 'proveedor' ? p.organismo : p.proveedor, fmt.fecha(p.fecha)].filter(Boolean).join(' · ')}
                />""","""                <Fila
                  key={p.clave}
                  titulo={`${p.item}: ${fmt.monto(p.precio, p.moneda)}`}
                  meta={[p.marca ? `${x.marca} ${p.marca}` : null, p.cantidad ? x.unidades(p.cantidad) : null, ficha.tipo === 'proveedor' ? p.organismo : p.proveedor, fmt.fecha(p.fecha)].filter(Boolean).join(' · ')}
                />""")
rep("""                    meta={[fmt.fecha(a.fecha), ficha.tipo === 'proveedor' ? a.organismo : a.proveedor, typeof a.monto === 'number' ? fmt.monto(a.monto, a.moneda) : null].filter(Boolean).join(' · ')}""","""                    meta={[fmt.fecha(a.fecha), ficha.tipo === 'proveedor' ? a.organismo : a.proveedor, typeof a.monto === 'number' ? fmt.monto(a.monto, a.moneda) : null, a.marca ? `${x.marca} ${a.marca}` : null, typeof a.oferentes === 'number' ? x.oferentes(a.oferentes) : null].filter(Boolean).join(' · ')}""")
# SeccionPrecios: precio para ofertar
rep("""export function SeccionPrecios({ precios, idioma, fmt, onFicha, Seccion, estilos }) {
  const x = TXF[idioma];
  const [producto, setProducto] = useState(null);
  const productos = useMemo(() => productosConPrecio(precios), [precios]);
  const lista = useMemo(() => filtrarPrecios(precios, producto), [precios, producto]);
  const stats = useMemo(() => estadisticas(lista), [lista]);
  return (
    <Seccion titulo={x.precios}>
      <Text style={estilos.sub}>{x.preciosAyuda}</Text>""","""export function SeccionPrecios({ precios, perdedoras = [], idioma, fmt, onFicha, Seccion, estilos }) {
  const x = TXF[idioma];
  const [producto, setProducto] = useState(null);
  const productos = useMemo(() => productosConPrecio(precios), [precios]);
  const lista = useMemo(() => filtrarPrecios(precios, producto), [precios, producto]);
  const perdidas = useMemo(() => filtrarPrecios(perdedoras, producto), [perdedoras, producto]);
  const stats = useMemo(() => estadisticas(lista), [lista]);
  const ultimo = lista[0];
  return (
    <Seccion titulo={x.paraOfertar}>
      <Text style={estilos.sub}>{x.paraOfertarAyuda}</Text>""")
rep("""      {lista.length ? (
        <>
          {stats.map((st) => (""","""      {lista.length ? (
        <>
          {ultimo ? (
            <View style={f.aviso}>
              <Text style={f.avisoTitulo}>{x.ultimoGanador}</Text>
              <Text style={f.avisoGrande}>{fmt.monto(ultimo.precio, ultimo.moneda)}</Text>
              <Text style={f.avisoTexto} numberOfLines={3}>
                {[ultimo.item, ultimo.marca ? `${x.marca} ${ultimo.marca}` : null, ultimo.proveedor, ultimo.organismo, fmt.fecha(ultimo.fecha)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ) : null}
          {stats.filter((st) => st.n >= 3).map((st) => (
            <View key={`z${st.moneda}`} style={[f.aviso, { backgroundColor: '#EAF7EE' }]}>
              <Text style={[f.avisoTitulo, { color: '#1E7B3A' }]}>{x.zonaGanadora}</Text>
              <Text style={[f.avisoGrande, { color: '#1E7B3A' }]}>
                {fmt.monto(Math.round(st.q1 * 100) / 100, st.moneda)} – {fmt.monto(Math.round(st.q3 * 100) / 100, st.moneda)}
              </Text>
              <Text style={f.avisoTexto}>{x.zonaAyuda} ({st.n})</Text>
            </View>
          ))}
          <Text style={[estilos.sub, { marginTop: 6 }]}>{x.preciosAyuda}</Text>
          {stats.map((st) => (""")
rep("""          {lista.slice(0, 12).map((p) => (
            <Fila
              key={p.clave}
              titulo={`${p.item}: ${fmt.monto(p.precio, p.moneda)}`}
              meta={[p.cantidad ? x.unidades(p.cantidad) : null, p.proveedor, p.organismo, fmt.fecha(p.fecha)].filter(Boolean).join(' · ')}
              onPress={() => onFicha({ tipo: 'proveedor', nombre: p.proveedor })}
            />
          ))}
        </>""","""          <Text style={[estilos.sub, { marginTop: 6 }]}>{x.ganadores}</Text>
          {lista.slice(0, 12).map((p) => (
            <Fila
              key={p.clave}
              titulo={`${p.item}: ${fmt.monto(p.precio, p.moneda)}`}
              meta={[p.marca ? `${x.marca} ${p.marca}` : null, p.cantidad ? x.unidades(p.cantidad) : null, p.proveedor, p.organismo, fmt.fecha(p.fecha), typeof p.adj.oferentes === 'number' ? x.oferentes(p.adj.oferentes) : null].filter(Boolean).join(' · ')}
              onPress={() => onFicha({ tipo: 'proveedor', nombre: p.proveedor })}
            />
          ))}
          {perdidas.length ? (
            <>
              <Text style={[estilos.sub, { marginTop: 10 }]}>{x.ofertasPerdedoras}</Text>
              {perdidas.slice(0, 8).map((p) => (
                <Fila
                  key={p.clave}
                  punto={GRIS}
                  titulo={`${p.item}: ${fmt.monto(p.precio, p.moneda)}`}
                  meta={[p.marca ? `${x.marca} ${p.marca}` : null, p.proveedor, p.organismo, fmt.fecha(p.fecha)].filter(Boolean).join(' · ')}
                  onPress={() => onFicha({ tipo: 'proveedor', nombre: p.proveedor })}
                />
              ))}
            </>
          ) : null}
        </>""")
rep("""  statTexto: { fontSize: 12, color: GRIS, marginTop: 2 },
});""","""  statTexto: { fontSize: 12, color: GRIS, marginTop: 2 },
  aviso: { backgroundColor: '#EAF0FF', borderRadius: 12, padding: 12, marginVertical: 6 },
  avisoTitulo: { fontSize: 12, fontWeight: '800', color: ELECTRICO, textTransform: 'uppercase', letterSpacing: 0.4 },
  avisoGrande: { fontSize: 20, fontWeight: '800', color: ELECTRICO, marginTop: 4 },
  avisoTexto: { fontSize: 13, color: TINTA, marginTop: 4 },
});""")
open(P,'w').write(s)

P='src/panel.js'; s=open(P).read()
rep("import { Ficha, SeccionPrecios, TXF, calcularCompradores, preciosDe } from './fichas';","import { Ficha, SeccionPrecios, TXF, calcularCompradores, calcularFieles, ofertasPerdedoras, preciosDe, ultimaCompraDe } from './fichas';")
rep("""  return { aps, aps30, nuevas, adj, competidores, porVencer, porVencer90, alertas, alertas30, precios, compradores, idioma };""","""  const perdedoras = ofertasPerdedoras(adjudicaciones, idioma).filter((pr) =>
    coincidePerfil({ titulo: `${pr.itemOriginal} ${pr.item}`, resumen: pr.adj.objeto || '', licitaciones: [] }, `${pr.proveedor} ${pr.itemOriginal} ${pr.item}`, perfil)
  );
  const fieles = calcularFieles(adjudicaciones.filter((a) => coincidePerfil(objAdj(a), `${a.proveedor} ${a.objeto} ${a.detalle || ''}`, perfil)));

  return { aps, aps30, nuevas, adj, competidores, porVencer, porVencer90, alertas, alertas30, precios, perdedoras, compradores, fieles, idioma };""")
rep("""                    <View style={{ flex: 1 }}>
                      <Text style={s.filaTitulo} numberOfLines={2}>{tr(a.lic, 'objeto', idioma) || tr(a.noticia, 'titulo', idioma)}</Text>
                      <Text style={s.filaMeta} numberOfLines={1}>{[a.noticia.organismo, a.lic.numero, x.enDias(dias)].filter(Boolean).join(' · ')}</Text>
                    </View>""","""                    <View style={{ flex: 1 }}>
                      <Text style={s.filaTitulo} numberOfLines={2}>{tr(a.lic, 'objeto', idioma) || tr(a.noticia, 'titulo', idioma)}</Text>
                      <Text style={s.filaMeta} numberOfLines={1}>{[a.noticia.organismo, a.lic.numero, x.enDias(dias)].filter(Boolean).join(' · ')}</Text>
                      {(() => {
                        const u = ultimaCompraDe(adjudicaciones, a.noticia.organismo, a.lic.objeto);
                        return u ? (
                          <Text style={[s.filaMeta, { color: ELECTRICO }]} numberOfLines={2}>
                            {(u.similar ? xf.ultimaCompraIgual : xf.ultimaCompra) + ': ' + [u.a.proveedor, typeof u.a.monto === 'number' ? fmt.monto(u.a.monto, u.a.moneda) : null, fmt.fecha(u.a.fecha)].filter(Boolean).join(' · ')}
                          </Text>
                        ) : null;
                      })()}
                    </View>""")
rep("""        <SeccionPrecios precios={d.precios} idioma={idioma} fmt={fmt} onFicha={setFicha} Seccion={Seccion} estilos={s} />""","""        <SeccionPrecios precios={d.precios} perdedoras={d.perdedoras} idioma={idioma} fmt={fmt} onFicha={setFicha} Seccion={Seccion} estilos={s} />

        <Seccion titulo={xf.fieles}>
          <Text style={s.sub}>{xf.fielesAyuda}</Text>
          {d.fieles.length
            ? d.fieles.slice(0, 8).map((c) => (
                <Pressable key={c.organismo} onPress={() => setFicha({ tipo: 'comprador', nombre: c.organismo })} style={({ pressed }) => [s.fila, pressed && { opacity: 0.8 }]}>
                  <View style={[s.punto, { backgroundColor: c.fid.share >= 0.8 ? '#D7263D' : '#E08E0B' }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.filaTitulo} numberOfLines={2}>{c.organismo}</Text>
                    <Text style={s.filaMeta} numberOfLines={2}>{xf.fidelidad(c.fid.proveedor, c.fid.ganados, c.fid.total)}</Text>
                  </View>
                  <Text style={s.seccionAccion}>›</Text>
                </Pressable>
              ))
            : vacio}
        </Seccion>""")
open(P,'w').write(s)
print('ok')
