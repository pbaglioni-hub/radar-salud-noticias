import json, shutil
P='App.js'; s=open(P).read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(a[:70],s.count(a)); s=s.replace(a,b)
rep("const VISTAS_PRO = ['adjudicaciones', 'aperturas', 'calendario', 'licitaciones', 'panel', 'porVencer'];",
"// Radar Pro: inteligencia de adjudicaciones. Licitaciones: pantalla propia con lista, aperturas y Analizador de pliegos.\nconst VISTAS_PRO = ['adjudicaciones', 'calendario', 'panel', 'porVencer'];\nconst VISTAS_LIC = ['licitaciones', 'aperturas', 'pliegos'];")
rep("const SECCIONES = ['novedades', 'adjudicaciones'];","const SECCIONES = ['novedades', 'licitaciones', 'adjudicaciones'];")
rep("secciones: { novedades: 'Novedades', calendario: 'Calendario', adjudicaciones: 'Radar Pro' },","secciones: { novedades: 'Novedades', calendario: 'Calendario', licitaciones: 'Licitaciones', adjudicaciones: 'Radar Pro' },")
rep("secciones: { novedades: 'Updates', calendario: 'Calendar', adjudicaciones: 'Radar Pro' },","secciones: { novedades: 'Updates', calendario: 'Calendar', licitaciones: 'Tenders', adjudicaciones: 'Radar Pro' },")
rep("panel: 'Panel empresarial', porVencer: 'Por vencer' },","panel: 'Panel empresarial', pliegos: 'Analizador de pliegos (IA)', porVencer: 'Por vencer' },")
rep("panel: 'Business dashboard', porVencer: 'Ending soon' },","panel: 'Business dashboard', pliegos: 'Tender analyzer (AI)', porVencer: 'Ending soon' },")
rep("irLicPro: 'Filtrá las licitaciones por especialidad y dispositivo en Radar Pro ›',","irLicPro: 'Licitaciones por especialidad y dispositivo, aperturas y Analizador de pliegos con IA ›',")
rep("irLicPro: 'Filter tenders by specialty and device in Radar Pro ›',","irLicPro: 'Tenders by specialty and device, openings and AI tender analyzer ›',")
rep("        'Panel empresarial: oportunidades, competidores, contratos por vencer y alertas según tus productos y marcas, con exportación a Excel y PDF',\n",
"        'Panel empresarial: oportunidades, competidores, contratos por vencer y alertas según tus productos y marcas, con exportación a Excel y PDF',\n        'Analizador de pliegos con IA: subí el PDF y obtené requisitos técnicos, documentación, garantías, muestras y plazos, con checklist y matriz de cumplimiento',\n")
rep("        'Business dashboard: opportunities, competitors, contracts ending and alerts for your products and brands, with Excel and PDF export',\n",
"        'Business dashboard: opportunities, competitors, contracts ending and alerts for your products and brands, with Excel and PDF export',\n        'AI tender analyzer: upload the PDF and get technical requirements, documents, guarantees, samples and deadlines, with a checklist and compliance matrix',\n")
rep("  const [vistaPro, setVistaPro] = useState('panel');","  const [vistaPro, setVistaPro] = useState('panel');\n  const [vistaLic, setVistaLic] = useState('licitaciones');")
rep("""                setVistaPro('licitaciones');
                setSeccion('adjudicaciones');""","""                setVistaLic('licitaciones');
                setSeccion('licitaciones');""")
rep("""      {seccion === 'adjudicaciones' ? (
        <Adjudicaciones""","""      {seccion === 'adjudicaciones' || seccion === 'licitaciones' ? (
        <Adjudicaciones
          key={seccion}
          vistas={seccion === 'licitaciones' ? VISTAS_LIC : VISTAS_PRO}""")
rep("""          vista={vistaPro}
          onVista={setVistaPro}""","""          vista={seccion === 'licitaciones' ? vistaLic : vistaPro}
          onVista={seccion === 'licitaciones' ? setVistaLic : setVistaPro}""")
rep("noticias, vista: ver, onVista: setVer, renderNoticia,","noticias, vista: ver, onVista: setVer, vistas = VISTAS_PRO, renderNoticia,")
rep("""              opciones={[...VISTAS_PRO]""","""              opciones={[...vistas]""")
rep("""          opciones={ordenar(VISTAS_PRO.map((k) => ({ valor: k, texto: t.vistasPro[k] })))}""","""          opciones={ordenar(vistas.map((k) => ({ valor: k, texto: t.vistasPro[k] })))}""")
rep("""  const nombreRubro = (k) => (k === 'cardiovascular' ? '♥ ' : '') + t.rubros[k];
  if (ver === 'panel') {""","""  const nombreRubro = (k) => (k === 'cardiovascular' ? '♥ ' : '') + t.rubros[k];
  if (ver === 'pliegos') {
    return (
      <AnalizadorPliegos
        idioma={idioma}
        cabecera={cabecera}
        bottom={insets.bottom}
        fmt={{ fecha: (iso) => formatearFecha(iso, idioma) }}
        selector={
          <View style={styles.filaDesplegables}>
            <Desplegable
              etiqueta={t.ver}
              valor={ver}
              onCambiar={setVer}
              opciones={[...vistas].map((k) => ({ valor: k, texto: t.vistasPro[k] })).sort((x, y) => x.texto.localeCompare(y.texto, idioma))}
            />
          </View>
        }
      />
    );
  }
  if (ver === 'panel') {""")
rep("import { PanelEmpresarial } from './src/panel';","import { PanelEmpresarial } from './src/panel';\nimport { AnalizadorPliegos } from './src/pliegos';")
open(P,'w').write(s)
P='src/config.js'; c=open(P).read()
if 'ANALIZADOR_URL' not in c:
    c+="\n// Analizador de pliegos con IA (Radar Pro): servidor en Railway que llama a la API de Claude.\n// Vacía = el analizador muestra \"todavía no está disponible\".\nexport const ANALIZADOR_URL = '';\n"
    open(P,'w').write(c)
print('ok')
