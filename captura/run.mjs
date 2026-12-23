// Corre la captura automática de licitaciones cardiovasculares.
// Uso: node captura/run.mjs [--dias N] [--solo pncp|ted|placsp|comprar|pami|mexico] [--sin-seguimiento]
import { Store } from './lib/store.mjs';
import * as pncp from './fuentes/pncp.mjs';
import * as ted from './fuentes/ted.mjs';
import * as comprar from './fuentes/comprar.mjs';
import * as pami from './fuentes/pami.mjs';
import * as postor from './fuentes/postor.mjs';
import * as placsp from './fuentes/placsp.mjs';

const args = process.argv.slice(2);
const val = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dias = Number(val('--dias', 2));
const solo = val('--solo', null);
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);

const store = new Store();
const inicio = Date.now();
const errores = [];
const paso = async (nombre, fn) => {
  try {
    await fn();
  } catch (e) {
    errores.push(`${nombre}: ${e.message}`);
    log(`ERROR ${nombre}: ${e.message}`);
  }
};

if (!solo || solo === 'comprar') await paso('COMPR.AR', () => comprar.capturar(store, { log }));
if (!solo || solo === 'pami') await paso('PAMI', () => pami.capturar(store, { log }));
if (!solo || solo === 'mexico') await paso('México', () => postor.capturar(store, { log }));
if (!solo || solo === 'ted') await paso('TED', () => ted.capturar(store, { dias: dias + 1, log }));
if (!solo || solo === 'placsp') {
  await paso('España', () => placsp.capturarEstado(store, { dias, log }));
  await paso('España autonomías', () => placsp.capturarAutonomias(store, { dias, log }));
}
if (!solo || solo === 'pncp') {
  await paso('PNCP captura', () => pncp.capturar(store, { dias, log }));
  if (!args.includes('--sin-seguimiento')) await paso('PNCP seguimiento', () => pncp.seguir(store, { log }));
}

store.estado.ultimaCorrida = { fecha: new Date().toISOString(), dias, segundos: Math.round((Date.now() - inicio) / 1000), cambios: store.cambios.length, errores };
store.cerrar();
log(`Listo: ${store.cambios.length} cambios, ${errores.length} errores, ${Math.round((Date.now() - inicio) / 1000)} s`);
