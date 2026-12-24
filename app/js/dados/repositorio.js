// Carrega os dados do usuário do Firestore (mesma estrutura do app atual):
//   userData/{uid}                → perfil, configHolerite, saldoBaseMensal, orcamentos, tema,
//                                    metas, reservaPessoal, decimoTerceiro, perfilNorte e
//                                    recebimentos (só do Norte)
//   userData/{uid}/despesas       → lançamentos
//   userData/{uid}/contas         → contas
//   userData/{uid}/categorias     → categorias
// Guarda também os documentos crus (`brutos`): gravações e backups partem
// deles, nunca da versão adaptada para as telas.

import { ler } from '../firebase.js';
import { adaptarLancamento, adaptarConta, ordenarContas, PERFIL_PADRAO } from './adaptador.js';

const CONTA_CARTEIRA = { id: 'c_padrao', nome: 'Carteira Física', saldoInicial: 0, banco: 'carteira' };

export async function carregarDados(uid) {
  const [docUsuario, despesas, contas, categorias] = await Promise.all([
    ler.documento('userData', uid),
    ler.colecao('userData', uid, 'despesas'),
    ler.colecao('userData', uid, 'contas'),
    ler.colecao('userData', uid, 'categorias'),
  ]);
  const raiz = docUsuario.exists() ? docUsuario.data() : {};
  const brutas = [];
  contas.forEach((d) => brutas.push(d.data()));
  const lancamentos = [];
  const despesasBrutas = new Map();
  despesas.forEach((d) => {
    const bruto = d.data();
    // alguns lançamentos antigos têm o `id` de dentro vazio ou diferente do nome do
    // documento; sem acertar aqui, apagar e editar iam para o documento errado
    if (String(bruto.id) !== d.id) bruto.id = d.id;
    despesasBrutas.set(d.id, bruto);
    lancamentos.push(adaptarLancamento(bruto));
  });
  const cats = [];
  categorias.forEach((d) => cats.push(d.data()));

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
