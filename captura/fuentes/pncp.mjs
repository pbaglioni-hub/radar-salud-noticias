// Brasil — PNCP (Portal Nacional de Contratações Públicas).
// 1) Captura de compras nuevas  2) Anexos  3) Seguimiento (resultados, atas, cambios)  4) Claves para duplicados.
import { pedir } from '../lib/http.mjs';
import { esDeSalud } from '../lib/cardio.mjs';
import { clasificar } from '../lib/rubros.mjs';

const CONSULTA = 'https://pncp.gov.br/api/consulta/v1';
const API = 'https://pncp.gov.br/api/pncp/v1';
// 6 pregão eletrônico, 8 dispensa, 4 concorrência eletrônica, 9 inexigibilidade, 12 credenciamento
const MODALIDADES = [6, 8, 4, 9];

const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const ruta = (c) => `${c.orgaoEntidade.cnpj}/compras/${c.anoCompra}/${c.sequencialCompra}`;
const linkPublico = (c) => `https://pncp.gov.br/app/editais/${c.orgaoEntidade.cnpj}/${c.anoCompra}/${c.sequencialCompra}`;

function etapaDe(compra, renglones) {
  if (renglones.some((r) => r.adjudicado)) return 'adjudicacion';
  return 'nueva';
}

async function renglonesDe(rutaCompra, log) {
  const todos = [];
  for (let pag = 1; pag <= 20; pag++) {
    const lote = await pedir(`${API}/orgaos/${rutaCompra}/itens?pagina=${pag}&tamanhoPagina=500`).catch((e) => (log(e.message), null));
    if (!Array.isArray(lote) || !lote.length) break;
    todos.push(...lote);
    if (lote.length < 500) break;
  }
  return todos;
}

async function resultadoDe(rutaCompra, numeroItem) {
  const r = await pedir(`${API}/orgaos/${rutaCompra}/itens/${numeroItem}/resultados`).catch(() => null);
  const x = Array.isArray(r) ? r[0] : null;
  if (!x) return null;
  return {
    proveedor: x.nomeRazaoSocialFornecedor || x.niFornecedor || null,
    valorUnitario: x.valorUnitarioHomologado ?? null,
    valorTotal: x.valorTotalHomologado ?? null,
    fecha: (x.dataResultado || x.dataInclusao || '').slice(0, 10) || null,
  };
}

async function procesarCompra(c, store, log, { forzar = false } = {}) {
  const r = ruta(c);
  const items = await renglonesDe(r, log);
  if (!items.length) return null;
  const cardio = [];
  const contexto = c.objetoCompra || '';
  for (const it of items) {
    const texto = it.descricao || '';
    const cl = clasificar(texto, contexto);
    if (!cl) continue;
    const ren = {
      numero: `Item ${it.numeroItem}`,
      descripcion: (it.descricao || '').trim().slice(0, 400),
      especialidad: cl.especialidad,
      rubro: cl.rubro,
      cantidad: it.quantidade ?? null,
      unidad: it.unidadeMedida || null,
      valorUnitarioEstimado: it.valorUnitarioEstimado ?? null,
      valorTotalEstimado: it.valorTotal ?? null,
      estado: it.situacaoCompraItemNome || null,
    };
    if (it.temResultado) {
      const res = await resultadoDe(r, it.numeroItem);
      if (res) ren.adjudicado = res;
    }
    cardio.push(ren);
  }
  if (!cardio.length && !forzar) return null;
  // Anexos (edital, termo de referência…): se guardan los enlaces, no los archivos.
  const arch = await pedir(`${API}/orgaos/${r}/arquivos`).catch(() => null);
  const anexos = (Array.isArray(arch) ? arch : [])
    .filter((a) => a.statusAtivo !== false)
    .map((a) => ({ titulo: a.titulo || a.tipoDocumentoNome, tipo: a.tipoDocumentoNome, url: a.url || a.uri, fecha: (a.dataPublicacaoPncp || '').slice(0, 10) }));
  // Atas de registro de preços = orden de compra / contrato.
  const atas = await pedir(`${API}/orgaos/${r}/atas`).catch(() => null);
  const hayAta = Array.isArray(atas) && atas.length > 0;
  const ganadores = [...new Set(cardio.map((x) => x.adjudicado?.proveedor).filter(Boolean))];
  const proc = {
    id: `br-pncp-${c.numeroControlePNCP.replace(/[^\w]+/g, '-').toLowerCase()}`,
    pais: 'br',
    fuentes: ['PNCP'],
    claves: [`pncp:${c.numeroControlePNCP}`, c.processo ? `proc:${c.orgaoEntidade.cnpj}:${c.processo}` : null].filter(Boolean),
    titulo: (c.objetoCompra || '').trim().slice(0, 500),
    comprador: c.unidadeOrgao?.nomeUnidade || c.orgaoEntidade?.razaoSocial,
    organismo: c.orgaoEntidade?.razaoSocial,
    lugar: [c.unidadeOrgao?.municipioNome, c.unidadeOrgao?.ufSigla].filter(Boolean).join(' - '),
    modalidad: c.modalidadeNome,
    situacion: c.situacaoCompraNome,
    fechaPublicacion: (c.dataPublicacaoPncp || '').slice(0, 10),
    fechaApertura: (c.dataAberturaProposta || '').slice(0, 16) || null,
    fechaCierre: (c.dataEncerramentoProposta || '').slice(0, 16) || null,
    montoEstimado: c.valorTotalEstimado ?? null,
    moneda: 'BRL',
    url: linkPublico(c),
    renglonesTotal: items.length,
    renglones: cardio,
    anexos,
    ganadores,
    etapa: hayAta ? 'orden_compra' : etapaDe(c, cardio),
    actualizacionFuente: c.dataAtualizacaoGlobal || c.dataAtualizacao || null,
  };
  return proc;
}

// Proceso 1 + 2 + 4: compras publicadas en los últimos `dias` días.
export async function capturar(store, { dias = 2, log = console.log, maxPorModalidad = 60 } = {}) {
  // Si las corridas anteriores fallaron, se retrocede hasta el último día leído completo (máximo 10).
  const ultima = store.estado.pncp?.ok;
  if (ultima) dias = Math.min(10, Math.max(dias, Math.ceil((Date.now() - Date.parse(ultima)) / 86400000) + 1));
  const fin = new Date();
  const ini = new Date(Date.now() - (dias - 1) * 86400000);
  let revisadas = 0, deSalud = 0, conCardio = 0;
  const caidas = [];
  for (const mod of MODALIDADES) {
    for (let pag = 1; pag <= maxPorModalidad; pag++) {
      const url = `${CONSULTA}/contratacoes/publicacao?dataInicial=${ymd(ini)}&dataFinal=${ymd(fin)}&codigoModalidadeContratacao=${mod}&pagina=${pag}&tamanhoPagina=50`;
      const d = await pedir(url).catch((e) => (log(`PNCP mod ${mod} pág ${pag}: ${e.message}`), caidas.push(mod), null));
      if (!d?.data?.length) break;
      for (const c of d.data) {
        revisadas++;
        const ya = store.buscar([`pncp:${c.numeroControlePNCP}`]);
        if (ya && ya.actualizacionFuente === (c.dataAtualizacaoGlobal || c.dataAtualizacao)) continue;
        if (!esDeSalud(c.objetoCompra, c.orgaoEntidade?.razaoSocial, c.unidadeOrgao?.nomeUnidade, c.informacaoComplementar) && !clasificar(c.objetoCompra)) continue;
        deSalud++;
        const proc = await procesarCompra(c, store, log).catch((e) => (log(`PNCP ${c.numeroControlePNCP}: ${e.message}`), null));
        if (!proc) continue;
        if (ya && ya.actualizacionFuente && ya.actualizacionFuente !== proc.actualizacionFuente) proc.detalleCambio = 'Modificación publicada en PNCP';
        if (store.guardar(proc)) conCardio++;
      }
      if (!d.paginasRestantes) break;
    }
  }
  log(`PNCP captura: ${revisadas} compras revisadas, ${deSalud} de salud abiertas por renglón, ${conCardio} con renglones de los rubros de Radar, nuevas o cambiadas`);
  if (caidas.length) throw new Error(`PNCP no respondió en ${caidas.length} de ${MODALIDADES.length} modalidades: puede faltar algo de Brasil`);
  store.estado.pncp = { ok: fin.toISOString() };
}

// Proceso 3: seguimiento de lo que ya tenemos (resultados, atas, cambios) hasta 180 días.
export async function seguir(store, { log = console.log, hasta = Infinity, pausaMs = 60000 } = {}) {
  const limite = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
  const abiertos = store.abiertos('br', 'PNCP').filter((p) => (p.fechaPublicacion || p.detectado) >= limite)
    // Primero los que hace más que no se revisan, así un corte por tiempo no deja siempre afuera a los mismos.
    .sort((a, b) => (a.seguido || '').localeCompare(b.seguido || ''));
  let cambios = 0, seguidas = 0, revisados = 0, pausas = 0, excluidas = 0;
  for (const p of abiertos) {
    // Con el portal lento se corta a tiempo para guardar lo hecho; el resto queda para la próxima corrida.
    if (Date.now() > hasta) {
      log(`PNCP seguimiento: corte por tiempo, quedan ${abiertos.length - revisados} para la próxima corrida`);
      break;
    }
    // Un proceso puede tener más de un número (lo borran y lo publican de nuevo): se prueba del último al primero.
    const nums = p.claves.map((k) => k.match(/^pncp:(\d{14})-\d+-(\d+)\/(\d{4})$/)).filter(Boolean).reverse();
    if (!nums.length) continue;
    let c = null;
    try {
      for (const [, cnpj, seq, ano] of nums) {
        c = await pedir(`${CONSULTA}/orgaos/${cnpj}/compras/${ano}/${Number(seq)}`);
        if (c && !c.excluida) break;
      }
      seguidas = 0;
    } catch (e) {
      seguidas++;
      log(`PNCP seguimiento ${p.id}: ${e.message}`);
    }
    revisados++;
    p.seguido = new Date().toISOString();
    // Si el portal no contesta, se le da un minuto; a la quinta pausa se corta en vez de esperar horas.
    if (seguidas >= 5) {
      if (++pausas >= 5) throw new Error(`PNCP dejó de responder en el seguimiento (${revisados} de ${abiertos.length} revisados)`);
      seguidas = 0;
      await new Promise((r) => setTimeout(r, pausaMs));
    }
    if (!c) continue;
    if (c.excluida) {
      p.situacion = 'Excluida';
      excluidas++;
      continue;
    }
    const proc = await procesarCompra(c, store, log, { forzar: true }).catch(() => null);
    if (!proc) continue;
    if (p.actualizacionFuente && proc.actualizacionFuente !== p.actualizacionFuente && proc.etapa === p.etapa) proc.detalleCambio = 'Modificación publicada en PNCP';
    if (store.guardar(proc)) cambios++;
  }
  log(`PNCP seguimiento: ${revisados} de ${abiertos.length} procesos revisados, ${cambios} con cambios, ${excluidas} borrados del portal`);
}
