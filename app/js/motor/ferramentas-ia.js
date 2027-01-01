// O que a IA do assistente pode pedir ao app. Tudo roda aqui no aparelho: as que
// leem devolvem números; as que mexem só montam o cartão que a pessoa confirma.
import { responder, totais, rascunho, descreverRascunho, dinheiro, semAcento } from './assistente.js';
import { acharLancamentos, resolverProposta, descreverTransferencia } from './mexer.js';
import { pendencias, oQueFalta } from './pagamento.js';
import { arrumarDescricao } from './escrita.js';
import { escreverObservacao } from './observacao.js';
import { TERCEIRO } from './lancamentos.js';
import { porCategoria } from './analise.js';
import { projecaoMensal } from './projecao.js';
import { saldosDoMes } from './recebimentos.js';
import { lerDataBR, dataBR, dataISO } from './datas.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { BANCOS } from '../dados/bancos.js';

const deISO = (s) => { const [a, m, d] = String(s).split('-').map(Number); return new Date(a, m - 1, d); };
const linha = (l) => ({ descricao: l.descricao, valor: l._valor, data: dataISO(l._quando), categoria: l.categoria || '' });

const diaDe = (s) => { const d = s && deISO(s); return d && !Number.isNaN(d.getTime()) ? dataBR(d) : ''; };
const FORMAS_DITAS = ['pix', 'debito', 'credito', 'dinheiro'];

/** As ferramentas que o modelo pode pedir. Nenhuma grava: as que mexem só montam o cartão que a pessoa confirma. */
export function ferramentas(dados, hoje, guardarRascunho, { tom, responderPeloApp = () => {}, guardarProposta = () => {}, dito = null } = {}) {
  // o que a pessoa disse nesta conversa: a IA não completa conta, forma nem subcategoria por ela
  const falou = dito === null ? null : semAcento(dito);
  const citou = (...nomes) => falou === null || nomes.some((n) => n && falou.includes(semAcento(n)));
  const PALAVRAS = { pix: ['pix'], debito: ['debito'], credito: ['credito', 'cartao', 'vezes', 'parcel', 'x no '], dinheiro: ['dinheiro', 'especie'] };
  const contaDita = (nome) => (nome && (dados.contas.find((x) => semAcento(x.nome) === semAcento(nome)) || dados.contas.find((x) => semAcento(BANCOS[x.banco]?.nome) === semAcento(nome) && !x.cofrinho))) || null;
  const categoriaDita = (nome) => listaDeCategorias(dados).find((c) => semAcento(c.nome) === semAcento(nome));
  const subDita = (cat, nome) => cat?.subcategorias?.find((s) => semAcento(s) === semAcento(nome));
  const propor = (p) => {
    const r = resolverProposta(dados, p, hoje);
    if (r.erro) return { erro: r.erro };
    guardarProposta(p);
    return { mostrado_para_confirmar: r.linhas.map((l) => l.join(' | ')), ainda_nao_feito: true };
  };
  return {
    buscar_lancamentos({ termo, valor, data }) {
      const achados = acharLancamentos([termo, Number(valor) > 0 ? dinheiro(Number(valor)) : '', diaDe(data)].filter(Boolean).join(' '), dados, hoje);
      return { achados: achados.slice(0, 8).map((a) => ({ id: String(a.id), descricao: a.descricao, valor: a.valor, data: a.data ? dataISO(a.data) : '', repete: a.fixa ? 'todo mês' : a.parcelas ? `${a.parcelas} parcelas` : 'não' })) };
    },
    mudar_lancamento({ id, descricao, valor, categoria, subcategoria, conta, data, ate, fixa, forma, pago, observacao }) {
      const cat = categoriaDita(categoria), c = contaDita(conta), dia = diaDe(data), fim = diaDe(ate);
      const sub = subcategoria && (cat ? subDita(cat, subcategoria) && { subcategoria: subDita(cat, subcategoria) }
        : listaDeCategorias(dados).map((x) => subDita(x, subcategoria) && { categoria: x.nome, subcategoria: subDita(x, subcategoria) }).find(Boolean));
      return propor({ acao: 'editar', id: String(id), mud: {
        ...(descricao ? { descricao: arrumarDescricao(String(descricao).slice(0, 80)) } : {}), ...(Number(valor) > 0 ? { valor: Number(valor) } : {}), ...(cat ? { categoria: cat.nome } : {}), ...(sub || {}),
        ...(c ? { contaId: c.id } : {}), ...(dia ? { data: dia, ...(fim ? { de: dia } : {}) } : {}), ...(fim ? { ate: fim } : {}), ...(typeof fixa === 'boolean' && !fim ? { fixa } : {}),
        ...(FORMAS_DITAS.includes(forma) ? { forma } : {}), ...(typeof pago === 'boolean' ? { pago } : {}), ...(observacao ? { observacao: escreverObservacao(String(observacao).slice(0, 400)) } : {}),
      } });
    },
    apagar_lancamento({ id }) {
      const d = dados.lancamentos.find((x) => String(x.id) === String(id));
      const v = lerDataBR(d?.vencimento) || hoje;
      return propor({ acao: 'apagar', id: String(id), onde: { ano: v.getFullYear(), mes: v.getMonth() } });
    },
    preparar_transferencia({ de, para, valor, data, observacao }) {
      if (!(Number(valor) > 0)) return { erro: 'Falta o valor.' };
      const a = contaDita(de), b = contaDita(para);
      if (!a && !b) return { erro: 'Diga de qual conta sai ou para qual conta vai.' };
      const dia = diaDe(data) || dataBR(hoje);
      const f = { origemId: a?.id || TERCEIRO, destinoId: b?.id || TERCEIRO, terceiroNome: a && b ? '' : String((a ? para : de) || '').slice(0, 60), valor: Number(valor), data: dia, pago: lerDataBR(dia) <= hoje, observacao: String(observacao || '').slice(0, 400) };
      if (!(a && b) && !f.terceiroNome) return { erro: a ? 'Falta para quem vai.' : 'Falta de onde sai.' };
      const r = propor({ acao: 'transferir', f });
      return r.erro ? r : { mostrado_para_confirmar: Object.fromEntries(descreverTransferencia(dados, f)), ainda_nao_feito: true };
    },
    perguntar_ao_app({ pergunta }) {
      const r = responder(String(pergunta || ''), dados, { hoje, tom });
      if (!r.certo || r.rascunho) return { erro: 'O app não responde isso sozinho. Responda você, com a situação ou as outras ferramentas.' };
      responderPeloApp(r, String(pergunta));
      return { mostrado: true };
    },
    consultar_periodo({ de, ate, termo }) {
      const d = deISO(de), a = deISO(ate);
      if (Number.isNaN(d.getTime()) || Number.isNaN(a.getTime()) || d > a) return { erro: 'Período inválido.' };
      const q = semAcento(termo);
      const filtro = q ? { passa: (l) => semAcento(`${l.descricao} ${l.categoria} ${l.subcategoria}`).includes(q) } : null;
      const inteiro = d.getDate() === 1 && new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1).getDate() === 1;
      const t = totais(dados, { de: d, ate: a, tipo: inteiro ? 'mes' : 'dias' }, hoje, filtro);
      return {
        gasto_ate_hoje: t.gasto, ainda_vai_sair: t.vaiSair, entrou_ate_hoje: t.entrou, ainda_vai_entrar: t.vaiEntrar,
        por_categoria: porCategoria(t.saidas).map((g) => ({ categoria: g.nome, valor: g.valor })),
        maiores_gastos: [...t.saidas].sort((x, y) => y._valor - x._valor).slice(0, 8).map(linha),
        entradas: t.entradas.slice(0, 8).map(linha),
      };
    },
    projetar_mes({ mes }) {
      const [a, m] = String(mes || '').split('-').map(Number);
      const k = a * 12 + m - 1 - (hoje.getFullYear() * 12 + hoje.getMonth());
      if (!(m >= 1 && m <= 12) || k < 0 || k > 35) return { erro: 'Só do mês atual até 3 anos à frente. Para o passado, use consultar_periodo.' };
      const p = projecaoMensal(dados, hoje, { meses: k + 1 }).meses[k];
      return {
        so_do_mes: { entra: p.entradas, sai: p.saidas, resultado: p.resultado }, veio_do_mes_anterior: p.inicio, termina_acumulado: p.fim,
        por_dinheiro: saldosDoMes(dados, a, m - 1).map((s) => ({ nome: s.nome, recebe: s.valor + s.extras, dia: s.data ? dataISO(s.data) : '', despesas: s.gasto, guardado: s.guardado, sobra: s.saldo, itens: s.itens.slice(0, 12).map((x) => `${x.descricao} ${dinheiro(x.valor)}${x.pago ? ' (pago)' : ''}`) })),
      };
    },
    preparar_lancamento({ natureza, descricao, valor, categoria, subcategoria, conta, data, ate, forma, parcelas, fixa, observacao }) {
      if (!(Number(valor) > 0)) return { erro: 'Falta o valor.' };
      const cat = categoriaDita(categoria), fim = diaDe(ate), sub = subDita(cat, subcategoria), c = contaDita(conta);
      const f = rascunho(dados, {
        natureza: natureza === 'Receita' ? 'Receita' : 'Despesa', descricao: arrumarDescricao(String(descricao || '').slice(0, 80)), valor: Number(valor), categoria: cat?.nome, subcategoria: sub && citou(`subcategoria ${sub}`, `categoria ${sub}`, `${cat.nome} ${sub}`) ? sub : '',
        sugestao: !!cat && !(falou && falou.includes(`categoria ${semAcento(cat.nome)}`)),
        contaId: c && citou(c.nome, BANCOS[c.banco]?.nome) ? c.id : '', data: diaDe(data), forma: FORMAS_DITAS.includes(forma) && citou(...PALAVRAS[forma]) ? forma : '', parcelas: fim ? 1 : parcelas, fixa: !!fixa || !!fim,
        ...(fim ? { ate: fim } : {}), observacao: observacao ? escreverObservacao(String(observacao).slice(0, 400)) : '',
      }, descricao, hoje);
      if (fim && lerDataBR(fim) < lerDataBR(f.vencimento)) return { erro: 'A última vez não pode ser antes da primeira.' };
      guardarRascunho(f);
      const falta = pendencias(f);
      return { mostrado_para_confirmar: Object.fromEntries(descreverRascunho(dados, f)), ...(falta.length ? { a_pessoa_escolhe_na_tela: oQueFalta(falta) } : {}), ainda_nao_salvo: true };
    },
  };
}
