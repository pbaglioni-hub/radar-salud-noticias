// fetch de texto con reintentos: para portales que cortan conexiones sueltas.
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
export async function conReintentos(fn, { intentos = 5, pausa = 3000 } = {}) {
  let ultimo;
  for (let i = 0; i < intentos; i++) {
    if (i) await esperar(pausa * i);
    try {
      return await fn();
    } catch (e) {
      ultimo = e;
    }
  }
  const causa = ultimo?.cause?.code || ultimo?.cause?.message;
  throw new Error(`${ultimo?.message}${causa ? ` (${causa})` : ''}`);
}
export const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü', deg: '°', ordm: 'º', ordf: 'ª' };
export const des = (s) => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, e) => ENT[e] ?? m);
export const limpio = (s) => des(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
