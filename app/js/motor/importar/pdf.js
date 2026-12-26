// PDF de extrato ou de fatura. O PDF não tem tabela, só palavras soltas numa posição da
// página: aqui elas viram linhas, e cada linha com data e valor vira um lançamento. O que
// o banco soma (saldo depois de cada linha, total da fatura) serve para conferir a leitura.
// Quem abre o arquivo é ui/leitor-pdf.js. Sem DOM.
import { simples, lerData, lerValor, centavos, reais, MES_ESCRITO } from './valores.js';
import { ehSaldo } from './linhas.js';
import { bancoNoTexto } from './banco.js';
import { vencimentoNoTexto, saldoFinal } from './tabela.js';

const DINHEIRO = /(?<![\d.,/])(?:[-+−–]\s{0,2})?(?:R\$\s{0,2})?(?:[-+−–]\s{0,2})?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?![\d,]|\s?%|\.\d)(?:[-+](?!\S)|\s{0,3}(?:[CD](?![\wÀ-ú.])|\([-+CD]\)))?/g;
const DATA = new RegExp(`^(?:(?:seg|ter|qua|qui|sex|s[áa]b|dom)[a-zçá-]*[,. ]+)?(\\d{1,2}[/.-]\\d{1,2}(?:[/.-](?:\\d{4}|\\d{2}))?(?![\\d/.,-])|\\d{1,2}(?: de |[ /-])${MES_ESCRITO}\\b\\.?(?:(?: de |[ /-])\\d{4})?)`, 'i');

/** Palavras com posição → linhas { y, t, x: [x de cada letra], alto }. */
export function linhasDaPagina(itens, corte = null) {
  const lados = corte === null ? [itens] : [itens.filter((i) => i.x < corte), itens.filter((i) => i.x >= corte)];
  return lados.flatMap((lado, coluna) => {
    const linhas = [];
    for (const i of [...lado].filter((k) => k.t.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
      const l = linhas.findLast((k) => Math.abs(k.y - i.y) <= Math.max(2, (i.h || 8) * 0.3));
      if (l) l.itens.push(i); else linhas.push({ y: i.y, coluna, itens: [i] });
    }
    return linhas.map(({ y, itens: xs }) => {
      let t = '', fim = null;
      const x = [];
      const por = (texto, de, passo) => { for (let k = 0; k < texto.length; k++) x.push(de + passo * k); t += texto; };
      for (const i of xs.sort((a, b) => a.x - b.x)) {
        if (fim !== null) { const vao = i.x - fim; if (vao > (i.h || 8) * 0.9) por('  ', fim, vao / 2); else if (vao > (i.h || 8) * 0.12 && !t.endsWith(' ')) por(' ', fim, vao); }
        const texto = i.t.replace(/[\s\u00a0]/g, ' ');
        por(texto, i.x, i.w / Math.max(1, texto.length));
        fim = i.x + i.w;
      }
      return { y, coluna, t, x, fim, alto: Math.max(...xs.map((i) => i.h || 8)) };
    });
  });
}

/** Fatura em duas colunas (Itaú): na mesma linha, depois de um valor vem outra data. Devolve o x do corte. */
function acharCorte(linhas) {
  const xs = [];
  for (const l of linhas) {
    const v = [...l.t.matchAll(DINHEIRO)][0];
    if (!v || !DATA.test(l.t.trim())) continue;
    const resto = l.t.slice(v.index + v[0].length), pulo = resto.match(/^\s*/)[0].length;
    if (DATA.test(resto.trim()) && /,\d{2}/.test(resto)) xs.push(l.x[v.index + v[0].length + pulo]);
  }
  return xs.length > 1 ? Math.min(...xs) - 3 : null;
}

const COLUNAS = [['credito', /cr[ée]ditos?(?! d[eo] )|entradas?/gi], ['debito', /d[ée]bitos?(?! autom)|sa[íi]das?/gi], ['saldo', /saldo/gi], ['valor', /valor/gi]];
/** "Data  Histórico  Crédito (R$)  Débito (R$)  Saldo (R$)" → onde fica cada coluna. */
function cabecalho(l) {
  if (!/\bdata\b|^dia\b|hist[óo]rico|descri[çc][ãa]o|lan[çc]amentos?|movimenta/i.test(l.t) || new RegExp(DINHEIRO).test(l.t) || l.t.length > 160) return null;
  const colunas = COLUNAS.flatMap(([papel, re]) => [...l.t.matchAll(re)].map((m) => {
    const cauda = l.t.slice(m.index + m[0].length).match(/^ ?\(?(?:em )?r\$\)?/i)?.[0].length || 0;
    return { papel, de: l.x[m.index], ate: l.x[Math.min(l.x.length - 1, m.index + m[0].length + cauda - 1)] + 4 };
  }));
  return colunas.length && /valor|saldo|cr[ée]dito|d[ée]bito|entrada/i.test(l.t) && colunas.some((c) => c.papel !== 'saldo') ? colunas : null;
}

const PERIODO = new RegExp(`(\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|\\d{1,2}(?: de |[ /-])${MES_ESCRITO}(?:(?: de |[ /-])\\d{4})?)\\s*(?:a|à|até|ate|-|–)\\s*(\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|\\d{1,2}(?: de |[ /-])${MES_ESCRITO}(?:(?: de |[ /-])\\d{4})?)\\s*(?!\\S*,\\d{2})`, 'i');
const PARA_FORA = /proximas? faturas?|lancamentos? futur|futuros lancamentos|compras parceladas a vencer|saidas futuras|entradas futuras|simulacao|opcoes de pagamento|parcelamento da fatura|demais faturas|limites? de credito|encargos (?:financeiros|do proximo)|taxas? de juros/;
const VOLTA = /^(?:lancamentos|transacoes|movimentacoes|movimentacao|compras|despesas|detalhamento|detalhe|historico|extrato|pagamentos|produtos e servicos)\b/;
const RODAPE = /^(?:pagina|pag\.?) ?\d|\bouvidoria\b|\bsac\b|www\.|\.com\.br|\bcnpj\b.*\b(?:rua|av)|^\d+ ?(?:\/|de) ?\d+$|central de (?:atendimento|relacionamento)|extrato gerado|atendimento 24|tem alguma duvida|nao nos responsabilizamos|o saldo liquido corresponde|asseguramos/;
const SOLTOS = /^(?:\d{1,2}:\d{2}(?::\d{2})?|\d{3,}|\d[\d./-]{3,}|[•*xX.]{2,}\s?\d{4}|[-–|•·]|D|C)$/;

/**
 * `paginas`: [[{ t, x, y, w, h }]], y de cima para baixo. Devolve um extrato como os
 * outros leitores, com `confere`: true se bateu com as contas do banco, false se não,
 * null se o arquivo não traz com o que comparar.
 */
export function lerPdf(paginas, { nome = '', hoje = new Date() } = {}) {
  const soltas = paginas.map((p) => linhasDaPagina(p));
  const tudo = soltas.flat().map((l) => l.t).join('\n');
  const t = simples(tudo);
  if (t.length < 40) return { imagem: true };
  const pontosDeFatura = (t.match(/\bfatura\b/g) || []).length + (/total (?:desta|da) fatura|pagamento minimo|melhor (?:dia|data) (?:de|para) compra/.test(t) ? 5 : 0);
  const cartao = pontosDeFatura >= 3 && !/saldo do dia|extrato (?:de |da )?conta|saldo anterior.{0,40}(?:conta|corrente)/.test(t);
  const vencimento = cartao ? vencimentoNoTexto(tudo) || vencimentoNoTexto(tudo.replace(/\n/g, ' ')) : null;
  // o ano das datas sem ano sai do próprio arquivo
  let ref = vencimento;
  if (!ref) {
    const n = (d) => d.split('/').reverse().join('');
    const limite = `${hoje.getFullYear()}${String(hoje.getMonth() + 1).padStart(2, '0')}${String(hoje.getDate()).padStart(2, '0')}`;
    ref = [...tudo.matchAll(new RegExp(`\\b\\d{1,2}[/-]\\d{1,2}[/-]\\d{4}\\b|\\b\\d{1,2}(?: de | )${MES_ESCRITO}\\.?(?: de | )\\d{4}`, 'gi'))].map((m) => lerData(m[0])).filter((d) => d && n(d) <= limite).sort((a, b) => n(b).localeCompare(n(a)))[0];
  }
  const [d, m, a] = (ref || '').split('/').map(Number);
  const refData = ref ? new Date(a, m - 1, d - (cartao ? 40 : 15)) : new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 40);

  const movimentos = [];
  let colunas = null, secao = 0, fora = false, dia = null, final = '', ignorados = 0, saldoTexto = null, inicial = null, periodoFim = null, xData = null;
  const cabecalhos = []; // o que o banco escreve em volta da tabela: ali está o nome dele, e não o de quem recebeu
  soltas.forEach((linhasSimples, pagina) => {
    const corte = acharCorte(linhasSimples);
    const linhas = corte === null ? linhasSimples : linhasDaPagina(paginas[pagina], corte);
    const orfas = [], daPagina = [];
    let pendente = null;
    linhas.forEach((l) => {
      const s = simples(l.t);
      if (!movimentos.length || RODAPE.test(s)) cabecalhos.push(l.t);
      // "01/12/2026 a 31/12/2026" é o período, e não um dia
      const periodo = l.t.replace(/(\d) \/ (\d)/g, '$1/$2').match(PERIODO);
      if (periodo) { periodoFim ||= lerData(simples(periodo[2]), refData); return; }
      const c = cabecalho(l);
      if (c) { colunas = c; fora = false; pendente = null; return; }
      const xDaLinha = l.x[l.t.match(/^\s*/)[0].length];
      const cartaoDaLinha = s.match(/\bfinal\D{0,12}(\d{4})\b|(?:\*{2,}|x{4,}|•{2,}|\.{3,})[ .-]*(\d{4})\b/);
      let resto = l.t, desvio = 0;
      const tirar = (n) => { desvio += n; resto = resto.slice(n); };
      tirar(resto.match(/^\s*/)[0].length);
      const inicio = resto.match(DATA);
      let data = inicio ? lerData(simples(inicio[1]), refData) : null;
      // "03/12 10:22 MARIA" embaixo do lançamento é a continuação dele
      if (data && xData !== null && Math.abs(l.x[desvio] - xData) > 15 && !new RegExp(DINHEIRO).test(resto)) data = null;
      if (data) {
        tirar(inicio[0].length); tirar(resto.match(/^[\s.,:-]*/)[0].length);
        const outra = resto.match(DATA); // data do lançamento e data contábil
        if (outra && lerData(simples(outra[1]), refData) && !/^\s*\d{1,2}\/\d{1,2}\s*$/.test(resto)) { tirar(outra[0].length); tirar(resto.match(/^\s*/)[0].length); }
        if (!cartao) dia = data;
      }
      const valores = [...resto.matchAll(DINHEIRO)].map((v) => ({ v: v[0], de: v.index, ate: v.index + v[0].length, x: l.x[desvio + v.index], x2: l.x[Math.min(l.x.length - 1, desvio + v.index + v[0].length - 1)] + 4 }));
      const texto = valores.reduceRight((x, v) => `${x.slice(0, v.de)}  ${x.slice(v.ate)}`, resto).replace(/R\$/g, ' ');
      const palavras = texto.split(/\s{2,}|\s*\|\s*/).map((p) => p.trim()).filter((p) => p && !SOLTOS.test(p));
      const descricao = palavras.join(' ').replace(/^(?:\d{1,2}:\d{2}(?::\d{2})?|(?:\d{4,}\s+)+|[•*]{2,}\s?\d{4}|[-–•])\s*/, '').replace(/\s+/g, ' ').trim();
      const sd = simples(descricao);
      if (PARA_FORA.test(s) && !(data && valores.length)) { fora = true; pendente = null; return; }
      if (fora && !data && (VOLTA.test(s) || /^\d{2} [a-z]{3}/.test(s))) fora = false;
      if (fora) return;
      if (/^(?:total de )?(?:entradas|creditos|recebimentos)\b/.test(sd)) secao = 1;
      else if (/^(?:total de )?(?:saidas|debitos|pagamentos feitos)\b/.test(sd)) secao = -1;
      if (cartaoDaLinha && !valores.length) { final = cartaoDaLinha[1] || cartaoDaLinha[2]; if (!data) return; }
      if (ehSaldo(descricao) || /\bsaldo do dia\b/.test(s)) {
        const q = lerValor(valores.at(-1)?.v);
        if (q !== null && /^s ?a ?l ?d ?o\b|\bsaldo do dia\b/.test(sd || s) && !/bloquead|limite|invest|aplica|poupanca/.test(sd)) {
          const quando = /final/.test(sd) ? periodoFim || data || dia : data || dia;
          if (/anterior|inicial/.test(sd)) inicial ??= q; else if (quando) saldoTexto = { valor: q, data: quando };
        }
        pendente = null; return;
      }
      if (!valores.length) {
        if (data) { secao = 0; pendente = descricao ? { data, descricao, y: l.y, pagina } : null; return; }
        if (descricao && /[a-z]{2}/i.test(descricao) && !RODAPE.test(s) && !VOLTA.test(sd)) orfas.push({ y: l.y, x: l.x[desvio], coluna: l.coluna, descricao, alto: l.alto });
        return;
      }
      if (/^(?:total|subtotal)\b/.test(sd) || RODAPE.test(s)) return;
      // o Nubank só conta o rendimento no resumo
      if (/^rendimento liquido/.test(sd) && periodoFim && !dia) { const v = lerValor(valores[0].v); if (v) movimentos.push({ data: periodoFim, descricao, valor: v, certo: true, id: '', final: '', _partes: [] }); return; }
      if (!data && (cartao ? !pendente : !dia && !pendente)) return;

      // qual número é o valor e qual é o saldo?
      let valor = null, papel = '', saldo;
      const usar = valores.slice(-4);
      if (colunas) {
        for (const v of usar) {
          const n = lerValor(v.v);
          const perto = colunas.map((k) => ({ ...k, dist: Math.min(Math.abs(k.ate - v.x2), Math.abs((k.de + k.ate) / 2 - (v.x + v.x2) / 2)) })).sort((p, q) => p.dist - q.dist)[0];
          if (perto.dist > 70) continue;
          if (perto.papel === 'saldo') saldo = n; else if (valor === null || !valor) { valor = n; papel = perto.papel; v.eh = true; }
        }
      }
      if (valor === null) { saldo = undefined; const v = cartao ? usar.at(-1) : usar[0]; valor = lerValor(v.v); v.eh = true; if (!cartao && usar.length > 1) saldo = lerValor(usar.at(-1).v); }
      const cru = valores.find((v) => v.eh)?.v || '';
      const marcado = /[-+−–]|[CD]\W*$/i.test(cru.replace(/R\$/, ''));
      let certo = marcado;
      if (!marcado && papel === 'debito') { valor = -Math.abs(valor); certo = true; }
      else if (!marcado && papel === 'credito') certo = true;
      else if (!marcado && !cartao && secao) { valor = secao * Math.abs(valor); certo = true; }
      if (!valor) return;
      const mov = {
        data: data || pendente?.data || dia, descricao: [pendente?.descricao, descricao].filter(Boolean).join(' - '), valor, certo, id: '',
        ...(saldo !== undefined ? { saldo } : {}), final: (cartaoDaLinha && (cartaoDaLinha[1] || cartaoDaLinha[2])) || final,
        _y: l.y, _x: l.x[desvio], _coluna: l.coluna, _partes: [],
      };
      pendente = null;
      if (data && xData === null) xData = xDaLinha;
      daPagina.push(mov); movimentos.push(mov);
    });
    // a continuação da descrição fica logo abaixo (ou acima) da linha do valor
    for (const o of orfas) {
      const perto = daPagina.filter((k) => k._coluna === o.coluna).map((k) => ({ k, dist: Math.abs(k._y - o.y), acima: o.y < k._y })).sort((p, q) => p.dist - q.dist || p.acima - q.acima)[0];
      if (!perto || perto.dist > o.alto * 2.9 || perto.k._partes.length > 2 || o.descricao.length > 90) continue;
      perto.k._partes.push({ ...o, acima: perto.acima });
    }
  });

  for (const k of movimentos) {
    const parte = (x) => k._partes.filter((p) => p.acima === x).sort((p, q) => p.y - q.y).map((p) => p.descricao);
    // na fatura, embaixo da compra vem o ramo da loja e a cidade
    if (cartao) { k.categoria = parte(false).join(' '); continue; }
    k.descricao = [...parte(true), k.descricao, ...parte(false)].filter(Boolean).join(' ').replace(/\s+/g, ' ') || 'Sem descrição';
  }
  const lista = movimentos.filter((k) => { if (/[a-z]{2}/i.test(k.descricao)) return true; ignorados++; return false; });

  // o saldo de cada linha diz o sinal das que o banco não marcou
  let bate = 0, difere = 0;
  if (!cartao) {
    for (let i = 0; i < lista.length; i++) {
      const k = lista[i], antes = i ? lista[i - 1].saldo : inicial ?? undefined, depois = lista[i + 1]?.saldo;
      if (k.saldo === undefined) continue;
      const cresce = antes !== undefined ? centavos(k.saldo) - centavos(antes) : null; // do mais velho para o mais novo
      const desce = depois !== undefined ? centavos(k.saldo) - centavos(depois) : null; // do mais novo para o mais velho
      const v = Math.abs(centavos(k.valor)), achou = [cresce, desce].find((x) => x !== null && Math.abs(x) === v);
      if (achou !== undefined) { if (!k.certo) { k.valor = reais(achou); k.certo = true; } bate++; } else if (cresce !== null || desce !== null) difere++;
    }
    for (const k of lista) if (!k.certo) k.valor = (/receb|credit|cred\b|deposito|salario|provento|estorno|rendimento|\brend\b|resgate|devolu|reembolso/.test(simples(k.descricao)) ? 1 : -1) * Math.abs(k.valor);
  }
  const total = cartao ? lerValor(tudo.replace(/\n/g, ' ').match(/(?:total (?:d(?:esta|a) (?:sua )?fatura|a pagar)|valor (?:total )?da fatura|fatura de [a-zç]+,? no valor de|total desta fatura)[^\d]{0,30}?(-?\s?(?:R\$)?\s?[\d.]+,\d{2})/i)?.[1]) : null;
  const fim = cartao ? null : saldoFinal(lista, saldoTexto);
  let confere = null;
  if (cartao && total !== null) {
    const ehPagamento = (k) => /\bpagamento|\bpagto|\bpgto|saldo anterior|credito de rotativo/.test(simples(k.descricao));
    const soma = lista.filter((k) => !ehPagamento(k)).reduce((s, k) => s + centavos(k.valor), 0);
    confere = Math.abs(Math.abs(soma) - Math.abs(centavos(total))) < 2;
  } else if (bate + difere > 1) confere = difere <= Math.max(1, bate * 0.1);
  else if (inicial !== null && fim) confere = centavos(inicial) + lista.reduce((s, k) => s + centavos(k.valor), 0) === centavos(fim.valor);
  const finais = [...new Set(lista.map((k) => k.final).filter(Boolean))];
  return {
    formato: 'PDF', tipo: cartao ? 'cartao' : 'conta', banco: bancoNoTexto(nome) || bancoNoTexto(cabecalhos.join('\n')) || bancoNoTexto(tudo), numero: '', final: finais.length === 1 ? finais[0] : '', finais,
    saldo: fim, vencimento, total, confere, ignorados,
    movimentos: lista.map(({ _y, _x, _coluna, _partes, certo, ...k }) => k),
  };
}
