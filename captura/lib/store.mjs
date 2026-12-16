// Guardado de procesos en JSON (uno por país) + índice global de claves para detectar duplicados.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'datos');
fs.mkdirSync(DIR, { recursive: true });

const leer = (f, def) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  } catch {
    return def;
  }
};
const escribir = (f, d) => fs.writeFileSync(path.join(DIR, f), JSON.stringify(d, null, 1) + '\n');

export const hoy = () => new Date().toISOString().slice(0, 10);

export class Store {
  constructor() {
    this.paises = {};
    this.claves = leer('claves.json', {});
    this.estado = leer('estado.json', {});
    this.cambios = [];
  }
  pais(p) {
    if (!this.paises[p]) this.paises[p] = leer(`procesos-${p}.json`, { actualizado: null, procesos: [] });
    return this.paises[p];
  }
  // Busca un proceso existente por cualquiera de sus claves (duplicados entre portales).
  buscar(claves) {
    for (const c of claves) {
      const ref = this.claves[c];
      if (ref) {
        const proc = this.pais(ref.pais).procesos.find((x) => x.id === ref.id);
        if (proc) return proc;
      }
    }
    return null;
  }
  // Inserta o actualiza. Devuelve 'nuevo' | 'actualizado' | null (sin cambios).
  guardar(nuevo) {
    const existente = this.buscar(nuevo.claves);
    if (!existente) {
      nuevo.historial = [{ fecha: hoy(), etapa: nuevo.etapa, detalle: 'Detectado' }];
      nuevo.detectado = hoy();
      nuevo.actualizado = hoy();
      this.pais(nuevo.pais).procesos.push(nuevo);
      this.indexar(nuevo);
      this.cambios.push({ tipo: 'nuevo', pais: nuevo.pais, id: nuevo.id, etapa: nuevo.etapa });
      return 'nuevo';
    }
    const antes = JSON.stringify(firma(existente));
    const etapaAntes = existente.etapa;
    // Combina claves, renglones y datos nuevos sin perder lo anterior.
    existente.claves = [...new Set([...existente.claves, ...nuevo.claves])];
    existente.renglonesTotal = Math.max(existente.renglonesTotal || 0, nuevo.renglonesTotal || 0);
    for (const k of ['titulo', 'comprador', 'lugar', 'fechaCierre', 'montoEstimado', 'moneda', 'url', 'modalidad', 'situacion']) {
      if (nuevo[k] != null && nuevo[k] !== '') existente[k] = nuevo[k];
    }
    if (nuevo.renglones?.length) {
      const porNum = new Map(existente.renglones.map((r) => [r.numero, r]));
      for (const r of nuevo.renglones) porNum.set(r.numero, { ...porNum.get(r.numero), ...r });
      existente.renglones = [...porNum.values()].sort((a, b) => String(a.numero).localeCompare(String(b.numero), 'es', { numeric: true }));
    }
    if (nuevo.anexos?.length) {
      const urls = new Set(existente.anexos.map((a) => a.url));
      for (const a of nuevo.anexos) if (!urls.has(a.url)) existente.anexos.push(a);
    }
    if (nuevo.ganadores?.length) existente.ganadores = [...new Set([...(existente.ganadores || []), ...nuevo.ganadores])];
    if (rangoEtapa(nuevo.etapa) >= rangoEtapa(etapaAntes)) existente.etapa = nuevo.etapa;
    if (nuevo.fuentes) existente.fuentes = [...new Set([...(existente.fuentes || []), ...nuevo.fuentes])];
    this.indexar(existente);
    if (JSON.stringify(firma(existente)) === antes) return null;
    const detalle = nuevo.detalleCambio || (existente.etapa !== etapaAntes ? `Pasa a ${existente.etapa}` : 'Datos actualizados');
    existente.historial.push({ fecha: hoy(), etapa: existente.etapa, detalle });
    existente.actualizado = hoy();
    this.cambios.push({ tipo: 'actualizado', pais: existente.pais, id: existente.id, etapa: existente.etapa, detalle });
    return 'actualizado';
  }
  indexar(p) {
    for (const c of p.claves) this.claves[c] = { pais: p.pais, id: p.id };
  }
  abiertos(pais, fuente) {
    return this.pais(pais).procesos.filter((p) => p.fuentes?.includes(fuente) && !['orden_compra'].includes(p.etapa));
  }
  cerrar() {
    for (const [p, d] of Object.entries(this.paises)) {
      d.actualizado = hoy();
      d.procesos.sort((a, b) => (b.actualizado || '').localeCompare(a.actualizado || ''));
      escribir(`procesos-${p}.json`, d);
    }
    escribir('claves.json', this.claves);
    escribir('estado.json', this.estado);
    // Novedades de esta corrida: lo que la tarea diaria tiene que convertir en noticias.
    const previas = leer('novedades.json', { corridas: [] });
    previas.corridas.unshift({ fecha: new Date().toISOString(), cambios: this.cambios });
    previas.corridas = previas.corridas.slice(0, 14);
    escribir('novedades.json', previas);
  }
}

const ORDEN = ['plan', 'nueva', 'modificacion', 'adjudicacion', 'orden_compra', 'prorroga'];
export const rangoEtapa = (e) => Math.max(0, ORDEN.indexOf(e));
const firma = (p) => ({ e: p.etapa, r: p.renglones, a: p.anexos?.length, g: p.ganadores, c: p.fechaCierre, t: p.titulo });
