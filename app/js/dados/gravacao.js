// Única porta de gravação do Norte no Firebase.
// 1) Antes da primeira gravação, faz um backup completo na mesma subcoleção
//    "backups" que o app atual usa (dá para restaurar pelo app atual).
// 2) Grava o documento inteiro, no mesmo formato do app atual.
// A memória (e a tela) muda na hora; o envio segue por trás, em dados/fila.js.
// Se o Firebase recusar, a memória volta ao que era e a pessoa é avisada.
import { categoriasEmDia, completarCategorias, marcarEmDia } from './categorias.js';
import { ler, escrever } from '../firebase.js';
import { listarDocumentos } from './listar.js';
import { passoReler } from './registro.js';
import { normalizarRecorrenteLegado } from '../motor/saldos.js';
import { carimboAgora } from '../motor/acoes.js';
import { adaptarLancamento, adaptarConta, ordenarContas } from './adaptador.js';
import { enfileirar, insistir, naoEnviados, entregue } from './fila.js';

// Mesmas cotas do app atual (js/features/dados.js).
const MAX_BACKUPS = 10;
const MAX_AUTOMATICOS = 3;
const UM_DIA = 24 * 60 * 60 * 1000;
export const NOME_BACKUP_NORTE = 'Antes do Norte';

const CAMPOS_NORTE = ['metas', 'reservaPessoal', 'decimoTerceiro', 'perfilNorte', 'recebimentos', 'cartoes', 'bolsa', 'viagens', 'grupos', 'eventos', 'tiposEvento'];

let backupGarantido = null;

/** Mesmo formato de capturarSnapshot() do app atual. */
export function montarSnapshot(dados) {
  const b = dados.brutos;
  return {
    bancoDeDados: [...b.despesas.values()].map(normalizarRecorrenteLegado),
    categoriasGlobais: [...b.categorias],
    contasGlobais: [...b.contas],
    meuPerfil: b.raiz.perfil || (({ norte: _norte, ...p }) => p)(dados.perfil),
    configHoleriteGlobal: b.raiz.configHolerite || {},
    saldoBaseMensalGlobal: b.raiz.saldoBaseMensal || {},
    orcamentosGlobais: b.raiz.orcamentos || {},
    // Campos só do Norte; o app antigo ignora ao restaurar.
    norte: Object.fromEntries(CAMPOS_NORTE.filter((k) => b.raiz[k] !== undefined).map((k) => [k, b.raiz[k]])),
  };
}

export async function listarBackups(uid) {
  // só a ficha: o conteúdo de cada um tem centenas de KB e não é preciso para a lista
  const lista = (await listarDocumentos(['userData', uid, 'backups'], ['id', 'nome', 'data', 'resumo'])).map(({ id, campos }) => ({ id: campos.id ?? id, nome: campos.nome, data: campos.data, resumo: campos.resumo || {} }));
  return lista.sort((a, b) => parseInt(b.id, 10) - parseInt(a.id, 10));
}

async function criarBackup(dados, nome, snapshot = montarSnapshot(dados)) {
  const id = Date.now().toString();
  const ficha = { id, nome };
  await escrever.documento(['userData', dados.uid, 'backups', id], {
    id,
    data: carimboAgora(),
    nome,
    resumo: { despesas: snapshot.bancoDeDados.length, contas: snapshot.contasGlobais.length, categorias: snapshot.categoriasGlobais.length },
    dados: JSON.stringify(snapshot),
  });
  return ficha;
}

/** Mesma faxina do app atual; o backup "Antes do Norte" mais recente nunca sai. */
async function limparAntigos(uid, { protegerTambem = null, lista } = {}) {
  lista ||= await listarBackups(uid);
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

// Data do último backup, lembrada no aparelho: baixar a lista inteira (vários MB)
// a cada abertura do app era o que fazia o primeiro "Salvar" demorar.
const chaveBackup = (uid) => `norte:ultimo-backup:${uid}`;
const lembrarBackup = (uid, quando) => { try { localStorage.setItem(chaveBackup(uid), String(quando)); } catch { /* sem armazenamento */ } };
const esquecerBackup = (uid) => { backupGarantido = null; try { localStorage.removeItem(chaveBackup(uid)); } catch { /* sem armazenamento */ } };
const backupRecente = (uid) => { try { return Date.now() - Number(localStorage.getItem(chaveBackup(uid)) || 0) < UM_DIA; } catch { return false; } };

/**
 * Garante um backup antes da primeira gravação da sessão: o "Antes do Norte"
 * na primeira vez; depois, um "Automático" se o último tiver mais de 24 h.
 * O retrato é tirado na chamada, antes de a mudança entrar na memória.
 * Se o backup falhar, a gravação NÃO acontece.
 */
export function garantirBackup(dados) {
  if (!backupGarantido && backupRecente(dados.uid)) backupGarantido = Promise.resolve();
  if (backupGarantido) return backupGarantido;
  const retrato = montarSnapshot(dados);
  backupGarantido = (async () => {
    const lista = await insistir(() => listarBackups(dados.uid));
    let nome = null;
    if (!lista.some((b) => b.nome === NOME_BACKUP_NORTE)) nome = NOME_BACKUP_NORTE;
    else if (Date.now() - parseInt(lista[0].id, 10) > UM_DIA) nome = 'Automático';
    if (!nome) { lembrarBackup(dados.uid, parseInt(lista[0].id, 10)); return; }
    const novo = await insistir(() => criarBackup(dados, nome, retrato));
    lembrarBackup(dados.uid, Date.now());
    limparAntigos(dados.uid, { lista: [novo, ...lista] }).catch(() => { /* a faxina fica para a próxima */ });
  })().catch((e) => { backupGarantido = null; throw e; });
  return backupGarantido;
}

// ---------- A mudança na memória ----------

const refazerContas = (dados) => { dados.contas.splice(0, dados.contas.length, ...ordenarContas(dados.brutos.contas.map(adaptarConta))); };

/** Troca (ou tira, com `novo` nulo) um item de uma lista pelo id. Devolve o que havia. */
function trocarNaLista(lista, id, novo) {
  const i = lista.findIndex((x) => String(x.id) === String(id));
  const antes = i >= 0 ? lista[i] : null;
  if (novo && i >= 0) lista[i] = novo; else if (novo) lista.push(novo); else if (i >= 0) lista.splice(i, 1);
  return antes;
}
const itemNaMemoria = (dados, colecao, id) => (colecao === 'despesas' ? dados.brutos.despesas.get(String(id)) : dados.brutos[colecao].find((x) => String(x.id) === String(id))) || null;
function porItem(dados, colecao, id, novo) {
  if (colecao === 'despesas') { if (novo) aplicarNaMemoria(dados, [novo]); else removerDaMemoria(dados, [id]); return; }
  trocarNaLista(dados.brutos[colecao], id, novo);
  if (colecao === 'contas') refazerContas(dados); else dados.categorias = dados.brutos.categorias;
}
function porCampos(dados, campos) {
  for (const [k, v] of Object.entries(campos)) {
    dados.brutos.raiz[k] = v;
    if (v !== undefined) dados[k] = k === 'perfil' ? { ...dados.perfil, ...v } : v;
  }
  if (campos.perfilNorte) dados.perfil = { ...dados.perfil, norte: campos.perfilNorte };
}

/** Aplica os passos na memória e devolve como desfazer (só o que ninguém mudou depois). */
function aplicarPassos(dados, passos) {
  const voltas = passos.map((p) => {
    if (p.tipo === 'campos') {
      const antes = Object.fromEntries(Object.keys(p.dados).map((k) => [k, [dados.brutos.raiz[k], dados[k]]]));
      porCampos(dados, p.dados);
      return () => {
        for (const [k, [bruto, valor]] of Object.entries(antes)) {
          if (dados.brutos.raiz[k] !== p.dados[k]) continue;
          if (bruto === undefined) delete dados.brutos.raiz[k]; else dados.brutos.raiz[k] = bruto;
          dados[k] = valor;
          if (k === 'perfilNorte') dados.perfil = { ...dados.perfil, norte: valor || {} };
        }
      };
    }
    const [, , colecao, id] = p.caminho;
    const antes = itemNaMemoria(dados, colecao, id);
    const novo = p.tipo === 'apagar' ? null : p.dados;
    porItem(dados, colecao, id, novo);
    return () => { if (itemNaMemoria(dados, colecao, id) === novo) porItem(dados, colecao, id, antes); };
  });
  return () => voltas.reverse().forEach((v) => v());
}

function despachar(dados, passos, id) {
  if (!passos.length) return;
  // tema, tom e afins não mexem em nada que o backup guarde: não vale um retrato da conta
  const soPreferencias = passos.every((p) => p.tipo === 'campos' && Object.keys(p.dados).every((k) => k === 'preferencias'));
  const backup = soPreferencias ? Promise.resolve() : garantirBackup(dados);
  backup.catch(() => { /* quem trata é a fila */ });
  const desfazer = aplicarPassos(dados, passos);
  enfileirar(dados.uid, passos, { antes: () => backup, desfazer, id });
}
const passosDe = (dados, colecao, docs, apagar) => [
  ...docs.map((d) => ({ tipo: 'documento', caminho: ['userData', dados.uid, colecao, String(d.id)], dados: d })),
  ...apagar.map((id) => ({ tipo: 'apagar', caminho: ['userData', dados.uid, colecao, String(id)] })),
];

/** Mudanças do último uso que não chegaram ao Firebase: entram na tela e seguem. */
export function reenviarPendentes(dados) {
  const lista = naoEnviados(dados.uid);
  lista.forEach((o) => despachar(dados, o.passos, o.id));
  return lista.length;
}

/** Grava lançamentos (documentos crus). */
export async function gravarLancamentos(dados, docs) {
  despachar(dados, passosDe(dados, 'despesas', docs, []));
}

/** Troca os lançamentos na memória (crus e adaptados) sem recarregar. */
export function aplicarNaMemoria(dados, docs) {
  for (const d of docs) {
    dados.brutos.despesas.set(String(d.id), d);
    const novo = adaptarLancamento(d, dados);
    const i = dados.lancamentos.findIndex((l) => String(l.id) === String(d.id));
    if (i >= 0) dados.lancamentos[i] = novo; else dados.lancamentos.push(novo);
  }
}

/**
 * Grava e apaga lançamentos de uma vez (criar, editar, apagar, transferência).
 * `docs`: documentos crus a gravar; `apagar`: ids a remover.
 */
export async function gravarMudancas(dados, { docs = [], apagar = [] }) {
  despachar(dados, passosDe(dados, 'despesas', docs, apagar));
}

export function removerDaMemoria(dados, ids) {
  const fora = new Set(ids.map(String));
  fora.forEach((id) => dados.brutos.despesas.delete(id));
  for (let i = dados.lancamentos.length - 1; i >= 0; i--) if (fora.has(String(dados.lancamentos[i].id))) dados.lancamentos.splice(i, 1);
}

/** Grava/apaga contas (subcoleção contas). */
export async function gravarContas(dados, { docs = [], apagar = [] }) {
  if (!docs.length && !apagar.length) return;
  // Sem contas salvas, o app atual grava a Carteira Física padrão; fazemos o mesmo.
  if (!dados.brutos.contas.length && !docs.some((c) => c.id === 'c_padrao')) docs = [{ id: 'c_padrao', nome: 'Carteira Física', saldoInicial: 0 }, ...docs];
  despachar(dados, passosDe(dados, 'contas', docs, apagar));
}

/** Campos do documento principal que o Norte pode gravar (mesmos do syncToFirebase do app atual). */
// Os CAMPOS_NORTE são só do Norte (dez/2026); o app antigo grava com merge e não os apaga.
const CAMPOS_RAIZ = ['configHolerite', 'saldoBaseMensal', 'orcamentos', 'perfil', 'caixaNotificacoes', 'pesquisa', 'uso', 'ensinar', 'preferencias', ...CAMPOS_NORTE]; // a chave da caixa, os aceites da pesquisa, da contagem de uso e de ensinar o app e as preferências não vão para o backup

/**
 * Grava campos do documento principal (userData/{uid}), cada um inteiro, com
 * backup antes. Os outros campos (tema etc.) ficam como estão.
 */
export async function gravarRaiz(dados, campos) {
  const chaves = Object.keys(campos);
  if (!chaves.length) return;
  if (chaves.some((k) => !CAMPOS_RAIZ.includes(k))) throw new Error(`Campo não permitido: ${chaves.join(', ')}`);
  despachar(dados, [{ tipo: 'campos', caminho: ['userData', dados.uid], dados: campos }]);
}

// ---------- Ajustes: categorias e backups ----------

/** Grava/apaga categorias (subcoleção categorias), com backup antes, e atualiza a memória. */
export async function gravarCategorias(dados, { docs = [], apagar = [] }, padrao = []) {
  if (!docs.length && !apagar.length) return;
  // Sem categorias salvas, o app atual grava as padrão; fazemos o mesmo antes de mudar.
  // As que ainda não têm as subcategorias novas são gravadas completas, com a marca: o que for tirado agora não volta.
  const salvas = dados.brutos.categorias;
  if (!categoriasEmDia(salvas)) {
    const ids = new Set(docs.map((c) => c.id).concat(apagar));
    docs = [...(salvas.length ? completarCategorias(salvas) : padrao).filter((c) => !ids.has(c.id)).map((c) => structuredClone(c)), ...docs];
  }
  docs = docs.map(marcarEmDia);
  despachar(dados, passosDe(dados, 'categorias', docs, apagar));
}

/** Checkpoint manual, igual ao "Criar checkpoint" do app atual. */
export async function criarBackupManual(dados, nome = 'Manual') {
  await entregue();
  await criarBackup(dados, nome);
  await limparAntigos(dados.uid);
}

export async function apagarBackup(dados, id) {
  esquecerBackup(dados.uid);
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
  await entregue();
  const snap = await ler.documento('userData', dados.uid, 'backups', String(id));
  if (!snap.exists()) throw new Error('Checkpoint não encontrado.');
  const s = JSON.parse(snap.data().dados);
  await criarBackup(dados, 'Segurança (pré-restauração)');
  const despesas = (s.bancoDeDados || []).map(normalizarRecorrenteLegado).filter((d) => d && d.id !== undefined && d.id !== null);
  const categorias = (s.categoriasGlobais || []).filter((c) => c && c.id !== undefined);
  // os aparelhos releem tudo: avisado antes (se parar no meio) e de novo no fim
  const avisar = () => escrever.juntos([passoReler(dados.uid)]);
  await avisar();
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
  await avisar();
  await limparAntigos(dados.uid, { protegerTambem: String(id) });
}
