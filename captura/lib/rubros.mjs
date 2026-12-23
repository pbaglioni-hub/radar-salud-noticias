// Clasificador de renglones para todos los rubros que captura Radar (ES / PT / IT).
// Primero cardiovascular (lib/cardio.mjs); si no, diabetes, diagnóstico por imágenes y cirugía general.
import { clasificarRenglon as clasificarCardio, normalizar } from './cardio.mjs';

const SERVICIO = /prestac\w* (de )?servic|servicos? (de |medicos )?(\w+ )?(exames|laudos|diagnost)|credenciamento|servicio de (informes|diagnostico|alimentac)|manutenc|mantenimiento|manutenzion|locacao de imove|readecuac|refaccion|remodelac|obra civil|acondicionamiento|reforma de/;
const AJENO = /odont|dental|dentar|veterinar|fisioterap|limpeza|limpieza|lavadora|autoclave|alimentac|alimentaria|formula infantil|sapato|calcado/;

const REGLAS = [
  {
    id: 'diabetes',
    re: /freestyle|minimed|dexcom|guardian sensor|accu.?chek|\bmmt.?\d{3,4}\b|gliptin|gliflozin|glutid|glimepirid|pioglitazon|insulin(?!\w*\s*resist)|glic[ea]mia|glucemi|glucomet|glicosimet|glucosimet|lancet|diabet|(sensor|monitor\w*|tir[ae]s?|fitas?|strisc\w*|medidor\w*)[^.;]{0,50}(gluc[oe]s|glicos|glicem)|(gluc[oe]sa?|glicose)[^.;]{0,30}(capilar|en sangre|no sangue)|hemoglobina (glicada|glicosilada|glicata)|hba1c|metformin|dapaglifloz|empaglifloz|semaglutid|liraglutid|gliclazid|glibenclamid/,
    fuera: /aliment|dieta|nutric(?!ion por via)|calcad|sapato|soro glicosado|solucao (de )?glicose|solucion (de )?glucosa|teste de gravidez|test de embarazo|anticuerpos|factor de crecimiento|hormona de crecimiento/,
  },
  {
    id: 'imagenes',
    re: /tomograf|reson[ae]ncia magnetica|resonancia magnetica|risonanza magnetica|ecograf|ecografo|ultrassonograf|ultrassom diagnost|ultrasonograf|mamograf|mammograf|\brayos x\b|\braios? x\b|\braio-x\b|\braggi x\b|radiograf|radiolog|fluoroscop|arco (en|a|de) c\b|densitometr|gamm?a ?camara|pet.?ct|(medio|meio|mezzo)s? de? ?(di )?contra[sa]t|gadolin|gadoter|gadobutrol|iohexol|iopamidol|iodixanol|ioversol|iomeprol|\bpacs\b/,
    fuera: new RegExp(`${SERVICIO.source}|pelvis|acetabul|osteosint|protesis de|coherencia optica|reactivos y medios`),
  },
  {
    id: 'cirugia',
    re: /sutur|grapadora|grapas quirurg|grampeador|grampo\w* cirurg|suturatric|stapler|laparoscop|laparoscopi|\btroca(r|rte|ter)e?s?\b|electrobistur|eletrobistur|elettrobisturi|\bbisturi|electrocirug|eletrocirurg|elettrochirurg|(malla|tela|rete)[^.;]{0,30}(hernia|ernia|polipropilen|quirurg|cirurg|chirurg)|instrumental (quirurgico|cirurgico)|instrumentos cirurgicos|strumentario chirurgico|mesa (quirurgica|cirurgica|de operac)|tavol\w operator|lamparas? (quirurgic|cialitic)|foco cirurgico|scialitic|clipador|ligaclip|clip\w* de ligadur|hemostatico absorvivel|hemostatico absorbible|emostatic\w* (topic|riassorbibil)|(sella|selagem)\w*[^.;]{0,15}(vasos|vasi)|robot\w*[^.;]{0,20}(quirurg|cirurg|chirurg)|(cirurgia|cirugia|chirurgia) (robotica|geral|general|generale)/,
    fuera: /neurocir|neurochir|oftalm|ortop|artroplast|quadril|joelho|cadera|rodilla|artroscop|kirschner|para hueso|osteosint|hombro|menisc|maluc|anclaje|anclatge/,
  },
];

export const NOMBRES = {
  diabetes: { es: 'Diabetes', en: 'Diabetes', deEs: 'de diabetes', deEn: 'diabetes' },
  imagenes: { es: 'Diagnóstico por imágenes', en: 'Diagnostic imaging', deEs: 'de diagnóstico por imágenes', deEn: 'imaging' },
  cirugia: { es: 'Cirugía general', en: 'General surgery', deEs: 'de cirugía general', deEn: 'general surgery' },
};

// Devuelve { rubro, especialidad } o null.
export function clasificar(texto, contexto = '') {
  const cardio = clasificarCardio(texto, contexto);
  if (cardio) return { rubro: 'cardiovascular', especialidad: cardio };
  const t = normalizar(texto);
  if (!t || AJENO.test(t)) return null;
  for (const r of REGLAS) {
    if (r.re.test(t) && !r.fuera.test(t)) return { rubro: r.id, especialidad: r.id };
  }
  return null;
}
