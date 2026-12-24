// Única porta de gravação do Norte no Firebase.
// 1) Antes da primeira gravação, faz um backup completo na mesma subcoleção
//    "backups" que o app atual usa (dá para restaurar pelo app atual).
// 2) Grava o documento inteiro, no mesmo formato do app atual.
import { ler, escrever } from '../firebase.js';
import { normalizarRecorrenteLegado } from '../motor/saldos.js';
import { carimboAgora } from '../motor/acoes.js';
import { adaptarLancamento, adaptarConta, ordenarContas } from './adaptador.js';

// Mesmas cotas do app atual (js/features/dados.js).
const MAX_BACKUPS = 10;
const MAX_AUTOMATICOS = 3;
const UM_DIA = 24 * 60 * 60 * 1000;
export const NOME_BACKUP_NORTE = 'Antes do Norte';

const CAMPOS_NORTE = ['metas', 'reservaPessoal', 'decimoTerceiro', 'perfilNorte', 'recebimentos', 'cartoes'];

let backupGarantido = null;

/** Mesmo formato de capturarSnapshot() do app atual. */
export function montarSnapshot(dados) {
  const b = dados.brutos;
  return {
    bancoDeDados: [...b.despesas.values()].map(normalizarRecorrenteLegado),
    categoriasGlobais: b.categorias,
    contasGlobais: b.contas,
    meuPerfil: b.raiz.perfil || (({ norte: _norte, ...p }) => p)(dados.perfil),
    configHoleriteGlobal: b.raiz.configHolerite || {},
    saldoBaseMensalGlobal: b.raiz.saldoBaseMensal || {},
    orcamentosGlobais: b.raiz.orcamentos || {},
    // Campos só do Norte; o app antigo ignora ao restaurar.
    norte: Object.fromEntries(CAMPOS_NORTE.filter((k) => b.raiz[k] !== undefined).map((k) => [k, b.raiz[k]])),
  };
}

export async function listarBackups(uid) {
  const snap = await ler.colecao('userData', uid, 'backups');
  const lista = [];
  snap.forEach((d) => { const v = d.data(); lista.push({ id: v.id, nome: v.nome, data: v.data, resumo: v.resumo || {} }); });
  return lista.sort((a, b) => parseInt(b.id, 10) - parseInt(a.id, 10));
}

async function criarBackup(dados, nome) {
  const snapshot = montarSnapshot(dados);
  const id = Date.now().toString();
  await escrever.documento(['userData', dados.uid, 'backups', id], {
    id,
    data: carimboAgora(),
    nome,
    resumo: { despesas: snapshot.bancoDeDados.length, contas: snapshot.contasGlobais.length, categorias: snapshot.categoriasGlobais.length },
    dados: JSON.stringify(snapshot),
  });
}

/** Mesma faxina do app atual; o backup "Antes do Norte" mais recente nunca sai. */
async function limparAntigos(uid, protegerTambem = null) {
  const lista = await listarBackups(uid);
  const protegido = lista.find((b) => b.nome === NOME_BACKUP_NORTE)?.id;
  const remover = new Set();
  lista.filter((b) => b.nome === 'Automático').slice(MAX_AUTOMATICOS).forEach((b) => remover.add(b.id));
  lista.filter((b) => !remover.has(b.id)).slice(MAX_BACKUPS).forEach((b) => remover.add(b.id));
  remover.delete(protegido);
  if (protegerTambem) remover.delete(protegerTambem);
  for (const id of remover) {
    try { await escrever.apagar(['userData', uid, 'backups', id]); } catch { /* um que falhe não trava os outros */ }
  }
}

/**
 * Garante um backup antes da primeira gravação da sessão: o "Antes do Norte"
 * na primeira vez; depois, um "Automático" se o último tiver mais de 24 h.
 * Se o backup falhar, a gravação NÃO acontece.
 */
export function garantirBackup(dados) {
  backupGarantido ??= (async () => {
    const lista = await listarBackups(dados.uid);
    if (!lista.some((b) => b.nome === NOME_BACKUP_NORTE)) await criarBackup(dados, NOME_BACKUP_NORTE);
    else if (!lista.length || Date.now() - parseInt(lista[0].id, 10) > UM_DIA) await criarBackup(dados, 'Automático');
    else return;
    await limparAntigos(dados.uid);
  })().catch((e) => { backupGarantido = null; throw e; });
  return backupGarantido;
}

/** Grava lançamentos (documentos crus) e atualiza a cópia em memória. */
export async function gravarLancamentos(dados, docs) {
  if (!docs.length) return;
  await garantirBackup(dados);
  for (const d of docs) {
    await escrever.documento(['userData', dados.uid, 'despesas', String(d.id)], d);
  }
  aplicarNaMemoria(dados, docs);
}

/** Troca os lançamentos na memória (crus e adaptados) sem recarregar. */
export function aplicarNaMemoria(dados, docs) {
  for (const d of docs) {
    dados.brutos.despesas.set(String(d.id), d);
    const novo = adaptarLancamento(d);
    const i = dados.lancamentos.findIndex((l) => String(l.id) === String(d.id));
    if (i >= 0) dados.lancamentos[i] = novo; else dados.lancamentos.push(novo);
  }
}

/**
 * Grava e apaga lançamentos de uma vez (criar, editar, apagar, transferência).
 * `docs`: documentos crus a gravar; `apagar`: ids a remover.
 */
export async function gravarMudancas(dados, { docs = [], apagar = [] }) {
  if (!docs.length && !apagar.length) return;
  await garantirBackup(dados);
  for (const d of docs) await escrever.documento(['userData', dados.uid, 'despesas', String(d.id)], d);
  for (const id of apagar) await escrever.apagar(['userData', dados.uid, 'despesas', String(id)]);
  aplicarNaMemoria(dados, docs);
  removerDaMemoria(dados, apagar);
}

export function removerDaMemoria(dados, ids) {
  const fora = new Set(ids.map(String));
  fora.forEach((id) => dados.brutos.despesas.delete(id));
  for (let i = dados.lancamentos.length - 1; i >= 0; i--) if (fora.has(String(dados.lancamentos[i].id))) dados.lancamentos.splice(i, 1);
}

/** Grava/apaga contas (subcoleção contas), com backup antes, e atualiza a memória. */
export async function gravarContas(dados, { docs = [], apagar = [] }) {
  if (!docs.length && !apagar.length) return;
  // Sem contas salvas, o app atual grava a Carteira Física padrão; fazemos o mesmo.
  if (!dados.brutos.contas.length && !docs.some((c) => c.id === 'c_padrao')) docs = [{ id: 'c_padrao', nome: 'Carteira Física', saldoInicial: 0 }, ...docs];
  await garantirBackup(dados);
  for (const c of docs) await escrever.documento(['userData', dados.uid, 'contas', String(c.id)], c);
  for (const id of apagar) await escrever.apagar(['userData', dados.uid, 'contas', String(id)]);
  const brutas = dados.brutos.contas;
  for (const c of docs) {
    const i = brutas.findIndex((x) => x.id === c.id);
    if (i >= 0) brutas[i] = c; else brutas.push(c);
  }
  for (const id of apagar) {
    const i = brutas.findIndex((x) => x.id === id);
    if (i >= 0) brutas.splice(i, 1);
  }
  dados.contas.splice(0, dados.contas.length, ...ordenarContas(brutas.map(adaptarConta)));
}

/** Campos do documento principal que o Norte pode gravar (mesmos do syncToFirebase do app atual). */
// Os CAMPOS_NORTE são só do Norte (dez/2026); o app antigo grava com merge e não os apaga.
const CAMPOS_RAIZ = ['configHolerite', 'saldoBaseMensal', 'orcamentos', 'perfil', 'caixaNotificacoes', ...CAMPOS_NORTE]; // a chave da caixa não vai para o backup

/**
 * Grava campos do documento principal (userData/{uid}), cada um inteiro, com
 * backup antes. Os outros campos (tema etc.) ficam como estão.
 */
export async function gravarRaiz(dados, campos) {
  const chaves = Object.keys(campos);
  if (!chaves.length) return;
  if (chaves.some((k) => !CAMPOS_RAIZ.includes(k))) throw new Error(`Campo não permitido: ${chaves.join(', ')}`);
  await garantirBackup(dados);
  await escrever.campos(['userData', dados.uid], campos);
  for (const k of chaves) {
    dados.brutos.raiz[k] = campos[k];
    dados[k] = k === 'perfil' ? { ...dados.perfil, ...campos[k] } : campos[k];
  }
  if (campos.perfilNorte) dados.perfil = { ...dados.perfil, norte: campos.perfilNorte };
}

// ---------- Ajustes: categorias e backups ----------

/** Grava/apaga categorias (subcoleção categorias), com backup antes, e atualiza a memória. */
export async function gravarCategorias(dados, { docs = [], apagar = [] }, padrao = []) {
  if (!docs.length && !apagar.length) return;
  // Sem categorias salvas, o app atual grava as padrão; fazemos o mesmo antes de mudar.
  if (!dados.brutos.categorias.length) {
    const ids = new Set(docs.map((c) => c.id).concat(apagar));
    docs = [...padrao.filter((c) => !ids.has(c.id)).map((c) => structuredClone(c)), ...docs];
  }
  await garantirBackup(dados);
  for (const c of docs) await escrever.documento(['userData', dados.uid, 'categorias', String(c.id)], c);
  for (const id of apagar) await escrever.apagar(['userData', dados.uid, 'categorias', String(id)]);
  const lista = dados.brutos.categorias;
  for (const c of docs) {
    const i = lista.findIndex((x) => x.id === c.id);
    if (i >= 0) lista[i] = c; else lista.push(c);
  }
  for (const id of apagar) {
    const i = lista.findIndex((x) => x.id === id);
    if (i >= 0) lista.splice(i, 1);
  }
  dados.categorias = lista;
}

/** Checkpoint manual, igual ao "Criar checkpoint" do app atual. */
export async function criarBackupManual(dados, nome = 'Manual') {
  await criarBackup(dados, nome);
  await limparAntigos(dados.uid);
}

export async function apagarBackup(dados, id) {
  await escrever.apagar(['userData', dados.uid, 'backups', String(id)]);
}

/**
 * Restaura um checkpoint como o app atual: antes, um backup de segurança do
 * estado de agora. Lançamentos, categorias, perfil, holerite e saldos base
 * voltam ao que estava no checkpoint; orçamentos só se o checkpoint os tiver.
 * Contas NÃO são tocadas (os saldos iniciais ficam como estão).
 * Grava primeiro e só depois apaga o que não existia no checkpoint.
 */
export async function restaurarBackup(dados, id) {
  const snap = await ler.documento('userData', dados.uid, 'backups', String(id));
  if (!snap.exists()) throw new Error('Checkpoint não encontrado.');
  const s = JSON.parse(snap.data().dados);
  await criarBackup(dados, 'Segurança (pré-restauração)');
  const despesas = (s.bancoDeDados || []).map(normalizarRecorrenteLegado).filter((d) => d && d.id !== undefined && d.id !== null);
  const categorias = (s.categoriasGlobais || []).filter((c) => c && c.id !== undefined);
  for (const d of despesas) await escrever.documento(['userData', dados.uid, 'despesas', String(d.id)], d);
  for (const c of categorias) await escrever.documento(['userData', dados.uid, 'categorias', String(c.id)], c);
  const ficam = new Set(despesas.map((d) => String(d.id)));
  for (const idAtual of [...dados.brutos.despesas.keys()]) if (!ficam.has(idAtual)) await escrever.apagar(['userData', dados.uid, 'despesas', idAtual]);
  // Checkpoint sem categorias (feito quando só existiam as padrão): as de agora ficam.
  if (categorias.length) {
    const catsFicam = new Set(categorias.map((c) => String(c.id)));
    for (const c of dados.brutos.categorias) if (!catsFicam.has(String(c.id))) await escrever.apagar(['userData', dados.uid, 'categorias', String(c.id)]);
  }
  const campos = {
    perfil: s.meuPerfil || dados.brutos.raiz.perfil || {},
    configHolerite: s.configHoleriteGlobal || {},
    saldoBaseMensal: s.saldoBaseMensalGlobal || {},
  };
  if (s.orcamentosGlobais) campos.orcamentos = s.orcamentosGlobais;
  if (s.norte) Object.assign(campos, s.norte);
  await escrever.campos(['userData', dados.uid], campos);
  await limparAntigos(dados.uid, String(id));
}
