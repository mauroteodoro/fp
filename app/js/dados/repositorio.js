// Carrega os dados do usuário do Firestore (mesma estrutura do app atual):
//   userData/{uid}                → perfil, configHolerite, saldoBaseMensal, orcamentos, tema,
//                                    metas, reservaPessoal, decimoTerceiro, perfilNorte e
//                                    recebimentos (só do Norte)
//   userData/{uid}/despesas       → lançamentos
//   userData/{uid}/contas         → contas
//   userData/{uid}/categorias     → categorias
// Guarda também os documentos crus (`brutos`): gravações e backups partem
// deles, nunca da versão adaptada para as telas.
// As três coleções ficam guardadas no aparelho (dados/copia.js); a cada abertura o
// app lê o documento principal e, dele, só o que mudou (dados/registro.js).

import { lerDoServidor } from '../firebase.js';
import { adaptarLancamento, adaptarConta, ordenarContas, PERFIL_PADRAO } from './adaptador.js';
import { COLECOES, oQueMudou } from './registro.js';
import { lerCopia, guardarCopia, vezAtual } from './copia.js';
import { lembrarLista } from './fila.js';

const CONTA_CARTEIRA = { id: 'c_padrao', nome: 'Carteira Física', saldoInicial: 0, banco: 'carteira' };

/** Lê as três coleções inteiras. */
async function lerTudo(uid) {
  const listas = await Promise.all(COLECOES.map((c) => lerDoServidor.colecao('userData', uid, c)));
  return Object.fromEntries(COLECOES.map((c, i) => {
    const docs = new Map();
    listas[i].forEach((d) => docs.set(d.id, d.data()));
    return [c, docs];
  }));
}

/** Acerta a cópia lendo só os documentos tocados; o que não existe mais sai dela. */
async function lerMudados(uid, copia, tocados) {
  await Promise.all(tocados.map(async (t) => {
    const colecao = t.slice(0, t.indexOf('/')), id = t.slice(t.indexOf('/') + 1);
    const d = await lerDoServidor.documento('userData', uid, colecao, id);
    if (d.exists()) copia[colecao].set(id, d.data()); else copia[colecao].delete(id);
  }));
}

async function lerColecoes(uid) {
  const vez = vezAtual();
  let copia = await lerCopia(uid);
  // O documento principal vem ANTES das coleções: o que mudar no meio aparece como
  // novidade na próxima abertura. A contagem confere se a cópia tem todos os lançamentos.
  const [docUsuario, quantos] = await Promise.all([
    lerDoServidor.documento('userData', uid),
    copia ? lerDoServidor.quantos('userData', uid, 'despesas').catch(() => null) : null,
  ]);
  const { mudancas: registro = {}, ...raiz } = docUsuario.exists() ? docUsuario.data() : {};
  const tocados = oQueMudou(copia, registro);
  if (tocados) await lerMudados(uid, copia, tocados);
  if (!tocados || (quantos !== null && quantos !== copia.despesas.size)) {
    copia = { ...await lerTudo(uid), completaEm: Date.now(), completas: (copia?.completas || 0) + 1 };
  }
  copia.epoca = registro.epoca || '';
  copia.vistos = new Set(Object.keys(registro.lista || {}));
  lembrarLista(copia.vistos.size);
  guardarCopia(uid, copia, vez);
  // na ordem do nome do documento, como o Firebase devolve
  const emOrdem = (docs) => [...docs].sort(([a], [b]) => (a < b ? -1 : 1));
  return { raiz, ...Object.fromEntries(COLECOES.map((c) => [c, emOrdem(copia[c])])) };
}

export async function carregarDados(uid) {
  const { raiz, despesas, contas, categorias } = await lerColecoes(uid);
  const brutas = contas.map(([, d]) => d);
  const lancamentos = [];
  const despesasBrutas = new Map();
  despesas.forEach(([nome, bruto]) => {
    // alguns lançamentos antigos têm o `id` de dentro vazio ou diferente do nome do
    // documento; sem acertar aqui, apagar e editar iam para o documento errado
    if (String(bruto.id) !== nome) bruto.id = nome;
    despesasBrutas.set(nome, bruto);
    lancamentos.push(adaptarLancamento(bruto));
  });
  const cats = categorias.map(([, d]) => d);

  return {
    existe: Object.keys(raiz).some((k) => k !== 'termos'), // só o aceite dos termos ainda é conta nova
    perfil: { ...PERFIL_PADRAO, ...(raiz.perfil || {}), norte: raiz.perfilNorte || {} },
    perfilNorte: raiz.perfilNorte || {},
    recebimentos: raiz.recebimentos || {},
    configHolerite: raiz.configHolerite || {},
    saldoBaseMensal: raiz.saldoBaseMensal || {},
    orcamentos: raiz.orcamentos || {},
    metas: Array.isArray(raiz.metas) ? raiz.metas : [],
    reservaPessoal: raiz.reservaPessoal || { valor: 0 },
    cartoes: Array.isArray(raiz.cartoes) ? raiz.cartoes : [],
    bolsa: raiz.bolsa || {},
    decimoTerceiro: raiz.decimoTerceiro || {},
    tema: raiz.tema || null,
    contas: ordenarContas((brutas.length ? brutas : [CONTA_CARTEIRA]).map(adaptarConta)),
    lancamentos,
    categorias: cats,
    uid,
    brutos: { raiz, despesas: despesasBrutas, contas: brutas, categorias: cats },
  };
}
