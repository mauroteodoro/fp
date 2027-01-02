// O dinheiro que só mudou de conta: a saída de um banco e a entrada no outro são a mesma
// coisa, e não um gasto e um ganho. Aqui se acham os dois lados, no arquivo que está
// entrando e no que já foi importado, e se junta (ou separa) o par. Sem DOM.
import { simples, centavos } from './valores.js';
import { lerDescricao, ehDaPessoa, classificar } from './classificar.js';
import { bancoNoTexto } from './banco.js';
import { ehReceita, CONTA_PADRAO } from '../saldos.js';
import { ehCofrinho } from '../contas.js';
import { lerDataBR } from '../datas.js';
import { paraNumero } from '../dinheiro.js';

const DIA = 864e5;
/** Como se chamava a transferência para uma conta que a pessoa não tem no Vard. */
export const CONTA_FORA = 'Minha outra conta';
const limpo = (t) => simples(t).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const contaDe = (d) => d.contaId || CONTA_PADRAO;
const quando = (d) => lerDataBR(d.importado?.data || d.dataEfetivacao || d.vencimento || d.dataLancamento);
const textoDe = (d) => d.importado?.texto || (d.isTransferencia ? '' : d.descricao || '');

/** Os dois bancos escreveram o mesmo nome? Um deles pode ter cortado ("MAURO TEOD"). */
export function mesmoNome(a, b) {
  const x = limpo(a).split(' ').filter(Boolean), y = limpo(b).split(' ').filter(Boolean);
  if (x.length < 2 || y.length < 2 || x[0] !== y[0]) return false;
  const [curto, longo] = x.join(' ').length <= y.join(' ').length ? [x, y] : [y, x];
  return longo.join(' ').startsWith(curto.join(' ')) || curto.slice(1).every((p) => longo.slice(1).some((q) => q === p || q.startsWith(p)));
}

/** Quem está do outro lado, pelo que o banco escreveu: 'eu', 'ninguem' (não diz) ou 'outro'. */
function quem(d, perfil) {
  if (d.contaFora || d.terceiroNome === CONTA_FORA || (d.isTransferencia && !d.isTerceiro)) return { q: 'eu', nome: '' };
  const texto = textoDe(d), s = simples(texto);
  const { nome, operacao } = lerDescricao(texto);
  if (/mesma titularidade|entre contas|\bpropria\b/.test(s) || ehDaPessoa(nome, perfil)) return { q: 'eu', nome, operacao };
  if (/^(?:saque|boleto|debito|debito-automatico)$/.test(operacao)) return { q: 'outro', nome, operacao };
  const n = limpo(nome).split(' ').filter(Boolean), eu = limpo(perfil?.nome || '').split(' ')[0];
  if (!n.length || (n.length < 4 && bancoNoTexto(nome))) return { q: operacao ? 'ninguem' : 'outro', nome: '', operacao };
  // "MAURO T": pode ser a pessoa, mas o nome cortado não prova
  if (eu.length > 2 && n[0] === eu && n.slice(1).every((p) => p.length === 1)) return { q: 'ninguem', nome, operacao };
  return { q: 'outro', nome, operacao };
}

/** Este lançamento pode ser um dos lados de uma transferência que ninguém juntou ainda? */
function serve(d, par) {
  if (d.isAjuste || d.isRecorrente || d.divisaoId || d.cartaoId || d.forma === 'credito' || d.totalParcelas > 1 || !d.pago || d.baixaImportada || d.importado?.separado) return false;
  if (['fatura'].includes(d.importado?.tipo) || d.importado?.ajuste || d.importado?.par || d.importado?.baixa) return false;
  if (!d.isTransferencia) return true;
  if (d.isTerceiro && d.terceiroNome !== CONTA_FORA) return false;
  // transferência com só um lado confirmado pelo banco: o outro foi posto pelo Vard
  return !par || !!par.importado?.par;
}

/**
 * Compara dois lados soltos. Devolve null ou { certo, dias }. `certo`: dá para juntar sem perguntar.
 */
function comparar(a, b, perfil) {
  const [sai, entra] = [a, b];
  if (contaDe(sai.d) === contaDe(entra.d) || sai.cent !== entra.cent) return null;
  // o lado que o Vard tinha posto precisa ser nesta mesma conta
  if ((sai.par && contaDe(sai.par) !== contaDe(entra.d)) || (entra.par && contaDe(entra.par) !== contaDe(sai.d))) return null;
  const dias = Math.round((entra.data - sai.data) / DIA);
  if (dias < -1 || dias > 4) return null;
  const x = sai.quem ||= quem(sai.d, perfil), y = entra.quem ||= quem(entra.d, perfil);
  const alguemDisse = x.q === 'eu' || y.q === 'eu';
  if (x.q === 'outro' || y.q === 'outro') {
    // o mesmo nome nos dois extratos: quem manda e quem recebe é a mesma pessoa
    if (x.nome && y.nome && mesmoNome(x.nome, y.nome)) {
      // só não é certeza quando o Vard sabe o nome da pessoa e ele é outro
      const eu = limpo(perfil?.nome).split(' ')[0];
      return { certo: !eu || limpo(x.nome).split(' ')[0] === eu, dias, nome: x.nome.length > y.nome.length ? x.nome : y.nome };
    }
    return null;
  }
  return { certo: alguemDisse || (sai.cent >= 10000 && Math.abs(dias) <= 1), dias };
}

function lados(docs, perfil) {
  const porId = new Map(docs.map((d) => [String(d.id), d]));
  const lista = [];
  for (const d of docs) {
    const par = d.isTransferencia && d.transferenciaParId ? porId.get(String(d.transferenciaParId)) || null : null;
    if (!serve(d, par)) continue;
    const data = quando(d), cent = Math.abs(centavos(paraNumero(d.valor)));
    if (data && cent) lista.push({ d, par, data, cent, entra: ehReceita(d), perfil });
  }
  return lista;
}

/** Junta cada saída com a entrada mais provável, uma vez cada. */
function casar(saidas, entradas, perfil, vale = () => true) {
  const porValor = new Map();
  for (const e of entradas) porValor.set(e.cent, [...(porValor.get(e.cent) || []), e]);
  const todos = [];
  for (const s of saidas) for (const e of porValor.get(s.cent) || []) {
    const r = vale(s, e) && comparar(s, e, perfil);
    if (r) todos.push({ sai: s, entra: e, ...r });
  }
  todos.sort((a, b) => b.certo - a.certo || Math.abs(a.dias) - Math.abs(b.dias) || a.sai.data - b.sai.data);
  const usados = new Set(), pares = [];
  for (const p of todos) {
    if (usados.has(p.sai) || usados.has(p.entra)) continue;
    usados.add(p.sai); usados.add(p.entra); pares.push(p);
  }
  return pares;
}

/** O perfil com os nomes que os extratos provam ser da pessoa: o mesmo nome dos dois lados. */
export function comOsNomes(dados) {
  const perfil = dados.perfil || {}, docs = [...dados.brutos.despesas.values()];
  const nomes = new Set(docs.map((d) => d.juntou?.nome).filter(Boolean));
  const l = lados(docs, perfil);
  for (const p of casar(l.filter((x) => !x.entra), l.filter((x) => x.entra), perfil)) if (p.nome && p.certo) nomes.add(p.nome);
  return nomes.size ? { ...perfil, nomes: [...nomes] } : perfil;
}

/** Os pares que já estão no Vard contando como gasto e ganho: [{ sai, entra, parSai, parEntra, certo, valor, nome }]. */
export function paresSoltos(dados, perfil = comOsNomes(dados)) {
  const l = lados([...dados.brutos.despesas.values()], perfil);
  const importado = (x) => !!x.d.importado;
  return casar(l.filter((x) => !x.entra), l.filter((x) => x.entra), perfil, (s, e) => importado(s) || importado(e))
    .map((p) => ({ sai: p.sai.d, entra: p.entra.d, parSai: p.sai.par, parEntra: p.entra.par, certo: p.certo, nome: p.nome || '', valor: p.sai.cent / 100 }));
}

/** Para cada linha que está entrando, o outro lado que já está no Vard: Map(item → { id, contaId, certo }). */
export function paresDoArquivo(itens, contaId, dados, perfil) {
  const l = lados([...dados.brutos.despesas.values()], perfil).filter((x) => contaDe(x.d) !== contaId);
  const novos = itens.map((x) => ({ x, d: { contaId, importado: { texto: x.original }, ...(x.oque === 'propria' ? { contaFora: true } : {}) }, par: null, data: lerDataBR(x.data), cent: Math.abs(centavos(x.valor)), entra: x.valor > 0 }));
  const pares = [...casar(novos.filter((n) => !n.entra), l.filter((n) => n.entra), perfil), ...casar(l.filter((n) => !n.entra), novos.filter((n) => n.entra), perfil)];
  return new Map(pares.map((p) => { const [n, v] = p.sai.x ? [p.sai, p.entra] : [p.entra, p.sai]; return [n.x, { id: String(v.d.id), contaId: contaDe(v.d), certo: p.certo, descricao: v.d.descricao, nome: p.nome || '' }]; }));
}

/** Transferência para uma conta da pessoa que não está no Vard: sai (ou entra) sem ser gasto nem ganho. */
export function deContaFora(doc) {
  const { forma, compoeResumo, terceiroNome, ...d } = structuredClone(doc);
  if (d.importado) delete d.importado.duvida;
  return {
    ...d, categoria: 'Transferência', subcategoria: CONTA_FORA, isTransferencia: true, isTerceiro: false, contaFora: true,
    direcao: ehReceita(doc) ? 'entrada' : 'saida', transferenciaId: d.transferenciaId || `trf_${d.id}`,
    juntou: doc.juntou || { antes: structuredClone(doc), par: null },
  };
}

/** Os dois lançamentos viram os dois lados de uma transferência, cada um com a linha do seu banco. */
export function juntar({ sai, entra, parSai = null, parEntra = null, nome = '' }, dados) {
  const nomeDe = (d) => dados.contas.find((c) => c.id === contaDe(d))?.nome || 'Carteira';
  const de = nomeDe(sai), para = nomeDe(entra), transferenciaId = `trf_${sai.id}_${entra.id}`;
  const lado = (d, outro, par, entrada) => {
    const { forma, compoeResumo, terceiroNome, contaFora, origem, ...resto } = structuredClone(d);
    if (resto.importado) delete resto.importado.duvida;
    return {
      ...resto, descricao: `${de} → ${para}`, descricaoOriginal: `${de} → ${para}`, categoria: 'Transferência', subcategoria: entrada ? de : para,
      isTransferencia: true, isTerceiro: false, direcao: entrada ? 'entrada' : 'saida', transferenciaId, transferenciaParId: outro.id,
      ...(entrada ? { ocultoExtrato: true, origem: 'Transferência' } : { origem: origem || 'Transferência' }),
      juntou: { antes: structuredClone(d), par: par ? structuredClone(par) : null, ...(nome ? { nome } : {}) },
    };
  };
  return { docs: [lado(sai, entra, parSai, false), lado(entra, sai, parEntra, true)], apagar: [parSai, parEntra].filter(Boolean).map((d) => d.id) };
}

/** Um lado volta a ser o que era antes de juntar: [documentos]. */
export const comoEra = (d) => [d.juntou.antes, d.juntou.par].filter(Boolean).map((x) => structuredClone(x));

/** Não era transferência entre contas: tudo volta, e o Vard não junta de novo. */
export function separar(doc, dados) {
  const inteiro = (d) => { let x = d; while (x.juntou) x = x.juntou.antes; return structuredClone(x); };
  const outro = doc.transferenciaParId ? dados.brutos.despesas.get(String(doc.transferenciaParId)) : null;
  const docs = [doc, outro].filter((d) => d?.juntou).map(inteiro).map((d) => ({ ...d, importado: { ...(d.importado || {}), separado: true } }));
  return { docs, apagar: [] };
}

const chaveDe = (d) => `${ehReceita(d) ? '+' : '-'}${limpo(d.importado?.nome || d.descricao)}`;
const semCategoria = (d) => !d.categoria || simples(d.categoria) === 'outros';

/**
 * O que já foi importado e dá para melhorar:
 * { pares, soltas (foi para uma conta da pessoa e conta como gasto), sabidos: [{ doc, categoria, subcategoria }], duvidas: [[docs iguais]] }.
 */
export function rever(dados) {
  const perfil = comOsNomes(dados), docs = [...dados.brutos.despesas.values()];
  const pares = paresSoltos(dados, perfil);
  const usados = new Set(pares.filter((p) => p.certo).flatMap((p) => [String(p.sai.id), String(p.entra.id)]));
  const soltas = [], sabidos = [], grupos = new Map();
  for (const d of docs) {
    const im = d.importado;
    if (!im?.texto || im.par || im.ajuste || usados.has(String(d.id)) || d.isTransferencia || !semCategoria(d)) continue;
    const r = classificar({ descricao: im.texto, valor: (im.valor || 0) / 100 }, { ...dados, perfil }, { cartao: !!d.cartaoId });
    if (im.outros) continue; // a pessoa viu e deixou em Outros
    if (r.oque === 'propria' && !im.separado) { soltas.push(d); continue; }
    if (['gasto', 'entrada'].includes(r.oque) && r.certo && simples(r.categoria) !== 'outros') { sabidos.push({ doc: d, categoria: r.categoria, subcategoria: r.subcategoria }); continue; }
    const k = chaveDe(d);
    grupos.set(k, [...(grupos.get(k) || []), d]);
  }
  const peso = (g) => g.reduce((s, d) => s + paraNumero(d.valor), 0);
  return { pares, soltas, sabidos, duvidas: [...grupos.values()].sort((a, b) => peso(b) - peso(a)) };
}

/** Quantos lançamentos importados continuam em Outros sem a pessoa ter dito que é isso mesmo (conta rápida). */
export const quantosSemCategoria = (dados) => dados.lancamentos.filter((d) => d.importado?.texto && !d.importado.outros && !d.isTransferencia && !d.isAjuste && semCategoria(d)).length;

/** Os documentos com a categoria escolhida. */
export const comCategoria = (docs, { categoria, subcategoria = '' }) => docs.map((doc) => {
  const d = structuredClone(doc);
  Object.assign(d, { categoria, subcategoria });
  if (d.importado) { delete d.importado.duvida; if (simples(categoria) === 'outros') d.importado.outros = true; }
  return d;
});

/** De que banco é a outra conta, se o texto disser e só uma conta servir. */
export function contaNoTexto(texto, dados, contaId) {
  const t = simples(texto).replace(/\bnu pagamentos?\b.*$/, 'nubank').replace(/\(0?341\)/, 'itau');
  const banco = bancoNoTexto(t) || (/\bbco inter\b|\binter\b/.test(t) ? 'inter' : /\bcaixa\b|\bcef\b/.test(t) ? 'caixa' : '');
  const cs = banco ? dados.contas.filter((c) => c.banco === banco && c.id !== contaId && !ehCofrinho(c)) : [];
  return cs.length === 1 ? cs[0].id : '';
}
