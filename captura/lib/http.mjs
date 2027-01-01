// fetch con reintentos, pausa entre llamadas y límite de tiempo.
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function pedir(url, { metodo = 'GET', cuerpo, intentos = 3, pausa = 250, timeout = 45000 } = {}) {
  let ultimo;
  for (let i = 0; i < intentos; i++) {
    await esperar(pausa * (i + 1));
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const r = await fetch(url, {
        method: metodo,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'RadarSalud/1.0 (+https://pbaglioni-hub.github.io/radar-salud-noticias/)' },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (r.status === 204) return null;
      if (r.status === 404) return null;
      // 410: el portal borró ese dato a propósito; no es una caída y no sirve reintentar.
      if (r.status === 410) return { excluida: true };
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const txt = await r.text();
      return txt ? JSON.parse(txt) : null;
    } catch (e) {
      clearTimeout(t);
      ultimo = e;
    }
  }
  throw new Error(`${url.slice(0, 120)} → ${ultimo?.message}`);
}
