// Clasificador de renglones cardiovasculares (ES / PT / IT / EN).
// Decide, renglón por renglón, si un producto es cardiovascular y de qué especialidad.

export function normalizar(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ');
}

// Orden = prioridad: el primero que coincide define la especialidad del renglón.
export const ESPECIALIDADES = [
  { id: 'tavi', nombre: 'TAVI', re: /\btavi\b|\btavr\b|transcat\w*[^.;]{0,40}aort|aort\w*[^.;]{0,40}transcat|percutan\w*[^.;]{0,30}valv\w* aort|\bsapien\b|\bevolut\b|corevalve|\bacurate\b|\bnavitor\b|\bmyval\b|(allegra|portico)[^.;]{0,30}(valv|tavi|aort)/ },
  { id: 'mitral', nombre: 'Intervencionismo mitral', re: /mitraclip|pascal\b|tendyne|intrepid|\bteer\b[^.;]{0,30}mitral|mitral[^.;]{0,40}(clip|teer|borde a borde|borda a borda|edge.to.edge|percutan|transcat)|clip mitral/ },
  { id: 'tricuspide', nombre: 'Intervencionismo tricuspídeo', re: /triclip|evoque|tricvalve|tricusp\w*[^.;]{0,40}(clip|teer|edge.to.edge|borde a borde|percutan|transcat|reparac|reparo|riparazion|sostituz|reemplazo)/ },
  { id: 'soporte', nombre: 'Soporte circulatorio', re: /\becmo\b|ossigenazione extracorporea|oxigenacion por membrana|oxigenacao por membrana|membrane oxygenat|impella|assistenza ventricolare|asistencia ventricular|assistencia ventricular|ventricular assist|\blvad\b|contrapulsa|contropulsa|intra-?aorti\w* (balloon|pallone)|balon intraaortic|balao intra-?aortic|cardiosave|cardiohelp|rotaflow|heartmate|oxigenador|ossigenator|oxygenator|circulacao extracorporea|circulacion extracorporea|circolazione extracorporea/ },
  { id: 'electrofisiologia', nombre: 'Electrofisiología', re: /electrofisiol|eletrofisiol|elettrofisiol|electrophysiol|(ablac|ablaz|ablation)\w*[^.;]{0,40}(cateter|catheter|catetere|arritm|aritm|fibrila|flutter|radiofrequ|radiofrecu|crio|cryo|venas pulmonar|veias pulmonar|vene polmonar|endolumin|venos)|(cateter|catheter|catetere)[^.;]{0,30}(ablac|ablaz|ablation)|crioabla|cryoabla|campo pulsado|pulsed field|elettroanatom|eletroanatom|electroanatom|\bcarto\b|ensite|rhythmia|farapulse|arctic front|transeptal|transsettal/ },
  { id: 'cdi', nombre: 'Desfibriladores / CRT-D', re: /cardiodesfibril|cardioversor.desfibril|desfibrilador implant|defibrillatore impiant|defibrillator implant|implantable cardioverter|\b(cdi|dai|icd)\b[^.;]{0,30}(implant|desfibril|defibril|cardio|bicamer|unicamer|tricamer)|s-icd|crt-?d\b|resincroniz\w*[^.;]{0,20}desfibril|biventricular[^.;]{0,20}(defibril|desfibril)/ },
  { id: 'marcapasos', nombre: 'Marcapasos / CRT-P', re: /marcapas|marca-?passo|pacemaker|stimolator\w* cardiac|pace-?maker|leadless|\bmicra\b[^.;]{0,20}(av|vr|leadless|marca|pace)|\baveir\b|crt-?p\b|resincroniz|ressincroniz|resynchron|eletrodo[^.;]{0,20}(marca|estimul|endocard)|electrodo[^.;]{0,20}(marcapas|estimul|endocard)|elettrocatetere/ },
  { id: 'valvula_quirurgica', nombre: 'Cirugía cardiovascular', re: /\bprotes\w* (valv|aortic|mitral|tricusp|cardiac)|\bprotesi\w* (valv|aortic|mitral|tricusp|cardiac)|anillo\w* (mitral|tricusp)|anel\w* (mitral|tricusp)|anell\w* (mitral|tricusp)|conducto valvulado|condotto valvolato|tubo valvulado|protese valv|protesis valv|protesi valv|prosthetic heart valve|valvula cardiaca (mecanica|biologica)|valvola cardiaca (meccanica|biologica)|valva cardiaca (mecanica|biologica)|anel (de )?anuloplast|anillo (de )?anuloplast|anello (per )?anuloplast|annuloplast|enxerto vascular|injerto vascular|\bprotese vascular|\bprotesis vascular|\bprotesi vascolar|vascular graft|cardiochirurg|cirurgia cardiaca|cirugia cardiaca|cardiac surgery|perceval|inspiris|on-x/ },
  { id: 'endoprotesis', nombre: 'Endoprótesis / aorta', re: /endoprot(?!\w*\s+coronar)|endograft|stent.?graft|stent recoberto|stent cubierto|stent ricopert|covered stent|\bevar\b|\btevar\b/ },
  { id: 'oclusor', nombre: 'Oclusores', re: /oclusor|occlusor|occluder|orejuela|auricula esquerda|appendage|auricola sinistra|septo (atrial|interatrial|ventricular)|forame oval|foramen oval|forame ovale|ductus|canal arterial|watchman|amulet|amplatzer/ },
  { id: 'stent', nombre: 'Stents', re: /endoprot\w*\s+coronar|\bstent|farmacologico[^.;]{0,20}stent|drug.eluting|\bdes\b[^.;]{0,20}(stent|coronar)|xience|synergy|onyx|resolute|orsiro|ultimaster/ },
  { id: 'balon', nombre: 'Balones', re: /balao[^.;]{0,30}(angioplast|dilata|coronar|valvopl|farmac|cort)|balon[^.;]{0,30}(angioplast|dilata|coronar|valvulopl|farmac|liberador|corte)|pallon\w*[^.;]{0,30}(angioplast|dilata|coronar|medicat)|angioplasty balloon|cateter balao|cateter balon|catetere a palloncino|drug.coated balloon|\bdcb\b|scoring|cutting balloon|litotri\w*[^.;]{0,20}(intravasc|coronar)|shockwave|valvoplast|valvuloplast/ },
  { id: 'hemodinamia', nombre: 'Hemodinamia', re: /hemodinam|emodinam|cardiologia intervencion|cardiologia interventistic|cateter guia|cateter-guia|catetere guida|guiding catheter|cateter diagnostic\w*[^.;]{0,30}(coronar|angiogr|pigtail|judkins)|cateter (de )?angiograf|catetere angiograf|judkins|pigtail[^.;]{0,30}(angiogr|diagnost|ventricul)|(introdutor|introductor|introduttor)\w*[^.;]{0,25}(vascul|vascol|arteri|hemostat|emostat|valvulad|valvolat|femoral|radial|percutan|transept|transett|cardiac)|introducer sheath|fio.guia[^.;]{0,30}(coronar|0[.,]014|angioplast|hidrofil)|guia[^.;]{0,20}0[.,]014|filo guida|guidewire[^.;]{0,20}0[.,]014|aterectom|atherectom|rotablator|\bivus\b|\boct\b intravasc|\bffr\b|reserva fraccional|microcatet|angiograf|angiogra/ },
];

// Productos que comparten palabras pero NO son cardiovasculares.
// Nunca cardiovascular, aunque diga "femoral" o "vascular" (prótesis de cadera, rodilla, columna, odontología, ojos).
const DURO = /debito cardiac|gasto cardiac|monitor\w*[^.;]{0,25}(hemodinam|cardiac|debito)|esofag|biliar|ureter|traque|duodenal|colon\w*|enteral|gastrost|cardioversor|desfibrilador extern|\bdea\b|monitor\w*[^.;]{0,20}desfibril|eletrocardiograf|electrocardiograf|elettrocardiograf|\becg\b|bisturi|bomba de infus|infusion pump|pompa infusion|torneira|enoxaparin|heparin|manutenc|mantenimiento|manutenzion|drenagem|drenaje|drenaggio|caneta|artroplast|quadril|joelho|cadera|rodilla|ginocchio|\banca\b|ombro|hombro|spalla|coluna|columna|vertebr|odont|dental|oftalm|intraocular|osteossint|osteosint|osteosint/;
const EXCLUIR = /monitor\w*[^.;]{0,25}hemodinam|monitoriza\w*[^.;]{0,25}hemodinam|parametros hemodinam|debito cardiac|gasto cardiac|sinais vitais|signos vitales|multiparamet|anestes|artroplast|quadril|joelho|cadera|rodilla|ginocchio|\banca\b|femur|tibia\b|ombro|hombro|spalla|uretral|uretera|uretrale|uteretal|ureteral|esofag|acalasia|uterin|nelaton|intracran|cerebral|neuroradio|retriever|retriver|coiling|\bcoils?\b|ginecol|ostetr|post-?partum|colecist|hemodialis|dialis|terapia renal|venoso central|cateter central|cvc\b|picc\b|cateter venoso|venoclise|vesical|uretral|foley|urolog|ureter|nefrostom|biliar|endoscop|gastr|traque|aspiracao|aspiracion|aspirazione|oxigenoterap|nasal|ortoped|ortopet|traumat|coluna|columna|odont|dental|oftalm|intraocular|mamar|maxilo|craneo|cranio|neuro|ventriculoperitoneal|derivacao|cateter epidural|epidural|perifer\w* venos|venosa perifer|jelco|scalp|seringa|jeringa|siringa|equipo (de )?soro|insulina/;

// Para "stent" y "balón" hay usos no cardiovasculares (biliar, ureteral, esofágico...).
// Contexto del proceso (título general): si es de otra especialidad, el renglón tiene que decir explícitamente algo cardiovascular.
const OTRA_AREA = /anestes|neurolog|neurocien|ortop|artroplast|quadril|joelho|cadera|rodilla|limpeza|limpieza|higien|lixo|escritorio|alimentic|generos aliment|urologendoscop|oftalm|oculist|ginecol|ostetr|gastroenter|digestiv|neuroradiol|neurochir|neurocir|otorin|odont|ortoped|dermat|pneumolog|broncoscop|fisioterap|riabilit|rehabilit/;
const EXPLICITO = /coronar|cardi|aort|valv|arteri|femoral|iliac|poplit|tibial|vascol|vascular|hemodinam|emodinam|tavi|tavr|marcapas|pacemaker|desfibril|defibril|ablac|ablaz/;

export function clasificarRenglon(texto, contexto = '') {
  const t = normalizar(texto);
  if (!t) return null;
  if (contexto && OTRA_AREA.test(normalizar(contexto)) && !EXPLICITO.test(t)) return null;
  if (DURO.test(t)) return null;
  if (EXCLUIR.test(t)) {
    // Solo dejamos pasar si dice explícitamente coronario/cardíaco/vascular.
    if (!/coronar|cardi|vascular|vascol|aort|valv|arteri|femoral|iliac|poplit/.test(t)) return null;
  }
  for (const e of ESPECIALIDADES) if (e.re.test(t)) return e.id;
  return null;
}

// Sirve para decidir si vale la pena bajar los renglones de un proceso.
const RE_SALUD = /saude|salud|sanit|hospital|ospedal|clinic|medic|cirurg|chirurg|opme|ortese|protese|protesis|protesi|insumo|material medic|materiais medic|dispositiv|cardi|hemodin|emodin|uti\b|uci\b|fundo municipal de saude|secretaria (municipal |estadual |de estado )?(de )?saude|ebserh|consorcio intermunicipal de saude|azienda sanitaria|asl\b|asst|aou\b|irccs|servicio de salud|osakidetza|ics\b/;
export function esDeSalud(...textos) {
  return RE_SALUD.test(normalizar(textos.join(' ')));
}

export function nombreEspecialidad(id) {
  return ESPECIALIDADES.find((e) => e.id === id)?.nombre || id;
}
