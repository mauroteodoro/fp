// Carteira (a tela inicial): só o essencial à primeira vista; o resto fica a um toque. De cima para baixo:
// 1) Quanto pode gastar.
// 2) Fique de olho: faturas, contas e parcelas que vêm por aí; e os gastos recentes (painel-olho.js).
// 3) Quanto você tem hoje e quanto há em cada banco (tocar abre as contas); os gastos do
//    mês, num cartão só: por categoria ou pelo ritmo (painel-resumo.js).
// 4) Quanto sobra ou falta em cada dinheiro do mês: salário e vale; férias, 13º
//    e bônus só aparecem nos meses em que existem (motor/recebimentos.js).
// 5) Daqui para frente: quanto pode gastar sem deixar nenhum mês no vermelho e os
//    próximos meses. A explicação abre ao tocar.
// Cada assunto tem título, uma superfície só e espaço em volta; data, conta e
// explicação ficam na folha que abre ao tocar, nunca na tela.
// Metas e reserva pessoal ficam na tela Metas. Contas e cofrinhos gravam pela
// mesma porta do resto (dados/gravacao.js).
import { contar } from '../dados/uso.js';
import { cartoesDasContas, abrirCartao, abrirFormCartao } from './cartoes.js';
import { arrumarArrastando } from '../ui/arrumar.js';
import { html, montar, avisar, seguro } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { abrirFolha, fecharFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { projecaoMensal, explicarMes } from '../motor/projecao.js';
import { salvarConta, podeApagarConta, ajusteDeConta, contasPorBanco, ordenarBancos, ehCofrinho, tipoDaConta, TIPOS_CONTA } from '../motor/contas.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { nomeMes, nomeMesCurto, lerDataBR } from '../motor/datas.js';
import { BANCOS, BANCOS_ORDEM } from '../dados/bancos.js';
import { gravarContas, gravarMudancas, gravarRaiz } from '../dados/gravacao.js';
import { perfilEm } from '../motor/fases.js';
import { saldosDoMes, marcarGuardado, SALDOS, EXTRAS } from '../motor/recebimentos.js';
import { salarioVigente, recebeVariado, comissaoPadrao } from '../motor/trabalho.js';
import { selo, bancoValido } from '../ui/selo.js';
import { mascara, topoFolha } from '../ui/campos.js';
import { escolherBanco, ligarEscolhaDeBanco } from '../ui/escolher-banco.js';
import { abrirRecebimento } from './recebimento.js';
import { possoGastar, folegoEmMeses, O_QUE_E } from '../motor/caixa.js';
import { blocoOlho, blocoRecentes, itemNoMes } from './painel-olho.js';
import { criarDetalhe } from './detalhe.js';
import { blocoCategorias, parcelasEmAberto } from './painel-resumo.js';
import { revelar } from '../ui/revelar.js';

const Maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const nomeDoMes = (m) => Maiuscula(nomeMes(m.mes));
const proximoMes = (m) => nomeMes((m.mes + 1) % 12);
const comSinal = (n) => html`<span class="${n < 0 ? 'sai' : n > 0 ? 'entra' : ''}">${n > 0 ? '+' : ''}${valor(n)}</span>`;

/** Frase com valores: os números viram .valor (o olho esconde). */
const arredondarTela = (n) => Math.round(n * 100) / 100;
const frase = (partes) => partes.map((p) => (typeof p === 'string' ? p : valor(p.v)));

// ---------- Blocos da tela ----------

const numeroBR = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const emMeses = (n) => (n < 1.05 && n >= 0.95 ? '1 mês' : `${numeroBR(n)} ${n < 2 ? 'mês' : 'meses'}`);

/** "Sem renda, você aguenta 3,2 meses" (reserva em meses de vida). */
function blocoFolego(dados) {
  const f = folegoEmMeses(dados);
  if (!f || f.total <= 0) return '';
  return html`<button type="button" class="ini-folego" data-folego>${icone('l-piggy-bank', 16)}<span>Sem renda, você aguenta <b>${valoresOcultos() ? '••' : emMeses(f.meses)}</b></span>${icone('seta', 14)}</button>`;
}

function detalheFolego(f) {
  return html`${topoFolha('Sem renda, você aguenta')}
  <div class="folha__valor">${valoresOcultos() ? '••' : emMeses(f.meses)}</div>
  <p class="ini-explica">É todo o dinheiro nas suas contas dividido pelo que um mês costuma custar.${f.guardado > 0.005 ? html` Só com o guardado, ${valoresOcultos() ? '••' : emMeses(f.mesesGuardado)}.` : ''}</p>
  <dl class="ini-conta-mes">
    <div><dt>Dinheiro nas contas</dt><dd>${valor(f.total)}</dd></div>
    <div><dt>Um mês custa</dt><dd>${valor(f.custo.valor)}</dd></div>
  </dl>
  <p class="suave pequeno">${f.custo.de === 'mes' ? `“Um mês custa” é tudo o que está lançado de despesa em ${nomeMes(new Date().getMonth())}, pago e por pagar, mais a reserva pessoal.` : f.custo.previsto ? 'Média do que está lançado para os próximos meses.' : `Média do que você pagou ${f.custo.meses === 1 ? 'no último mês' : `nos últimos ${f.custo.meses} meses`}.`}</p>`;
}

function blocoHoje(dados, p) {
  const h = p.hoje;
  const grupos = ordenarBancos(contasPorBanco(dados.contas, h.saldos), dados.perfilNorte?.ordemDosBancos);
  return html`
  <section class="ini-secao ini-hoje">
    <header class="ini-secao__topo ini-secao__topo--mes"><h2>Suas contas</h2><button type="button" class="ini-total" data-partes aria-label="Ver o que está livre e o que está guardado"><b class="${h.total < 0 ? 'sai' : ''}">${valor(h.total)}</b>${icone('seta', 14)}</button></header>
    <ul class="contas-fila">
      ${grupos.map((g) => {
        const todas = [...g.contas, ...g.cofrinhos];
        // uma conta (fora os cofrinhos): o nome que a pessoa deu; várias: o banco
        const nome = g.contas.length === 1 || todas.length === 1 ? todas[0].nome : BANCOS[g.banco]?.nome && g.banco !== 'outros' ? BANCOS[g.banco].nome : 'Outras contas';
        return html`<li><button type="button" class="conta-peca" ${todas.length === 1 ? html`data-conta="${todas[0].id}"` : html`data-banco="${g.banco}"`}>
          ${selo(g.banco)}<span>${nome}</span><b class="${g.total < 0 ? 'sai' : ''}">${valor(g.total)}</b></button></li>`;
      })}
      ${grupos.length ? '' : html`<li><a class="conta-peca" href="#/contas">${icone('mais', 22)}<span>Adicionar uma conta</span></a></li>`}
    </ul>
  </section>`;
}

/** O total de hoje aberto: livre + cada meta + cada cofrinho. */
function detalheHoje(dados, p) {
  const h = p.hoje;
  const cofres = dados.contas.filter(ehCofrinho).map((c) => ({ nome: c.nome, valor: arredondarTela((h.saldos.get(c.id) || 0) - (h.comprometido.get(c.id) || 0)) }));
  const linhas = [...p.metas.map((m) => ({ nome: m.nome, tipo: 'Meta', valor: m.guardado })), ...cofres.map((c) => ({ ...c, tipo: 'Cofrinho' }))].filter((x) => Math.abs(x.valor) > 0.005);
  return html`
  ${topoFolha('Você tem hoje')}
  <div class="folha__valor ${h.total < 0 && !valoresOcultos() ? 'sai' : ''}">${valorGrande(h.total)}</div>
  <p class="ini-explica">É a soma de todas as suas contas. ${O_QUE_E.livre}</p>
  <dl class="ini-conta-mes">
    <div><dt>Livre</dt><dd class="${h.livre < 0 ? 'sai' : ''}">${valor(h.livre)}</dd></div>
    <div><dt>Guardado</dt><dd>${valor(arredondarTela(h.paraMetas + h.cofrinhosLivres))}</dd></div>
    ${linhas.map((x) => html`<div class="ini-conta-mes__sub ini-guardado"><dt><b>${x.nome}</b><small>${icone(x.tipo === 'Meta' ? 'alvo' : 'l-piggy-bank', 14)}<span class="rot">${x.tipo}</span></small></dt><dd>${valor(x.valor)}</dd></div>`)}
    <div class="ini-conta-mes__total"><dt>Total nas contas</dt><dd>${valor(h.total)}</dd></div>
  </dl>
  ${blocoFolego(dados)}`;
}

// ---------- Salário, vale e os outros dinheiros do mês ----------

/** Quanto está guardado em metas e cofrinhos, para sugerir o "já guardei". */
const temGuardado = (dados) => {
  const h = projecaoMensal(dados, new Date(), { meses: 1 }).hoje;
  return arredondarTela(h.paraMetas + h.cofrinhosLivres);
};

/** Meses à frente (ou atrás) de hoje que os cartões mostram. */
let deslocamento = 0;
const mesDosSaldos = (hoje) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() + deslocamento, 1); return { ano: d.getFullYear(), mes: d.getMonth() }; };
const quando = (s, hoje, variado) => {
  if (variado) { const n = s.entradas.length; return n ? `${n} ${n === 1 ? 'recebimento' : 'recebimentos'}` : 'Nada lançado'; }
  if (!s.data) return 'Sem data';
  const caiu = s.entradas.length > 0 && s.entradas.every((e) => e.recebido);
  return `${caiu || s.data < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) ? 'Caiu' : 'Cai'} ${s.data.getDate()} ${nomeMesCurto(s.data.getMonth())}`;
};

/** "do salário", "das férias"… para dizer quanto passou de cada dinheiro. */
const DE = { salario: 'do salário', vale: 'do vale', ferias: 'das férias', decimo: 'do 13º', bonus: 'do bônus' };
const DO = (s) => (s.nome === 'Faturamento' ? 'do faturamento' : DE[s.tipo]);
const rotuloSaldo = (s) => (valoresOcultos() ? 'Saldo' : s.saldo < -0.005 ? 'Falta cobrir' : 'Sobra');

/** Gasto sem dinheiro recebido: não é "Faturamento R$ 900", é o que falta cobrir. */
function linhaDescoberta(s, mes) {
  return html`
  <li><button type="button" class="ini-saldo ini-saldo--falta" data-saldo="${s.tipo}">
    <span class="ini-saldo__topo"><b>Falta cobrir em ${nomeMes(mes)}</b><small>${s.valor + s.extras > 0.005 ? html`Entrou ${valor(s.valor + s.extras)} ${DO(s)}, sai ${valor(s.gasto + s.guardado)}` : html`Nada recebido ${DO(s)} ainda, e ${valor(s.gasto + s.guardado)} de gastos`}</small></span>
    <b class="ini-saldo__valor sai">−${valor(Math.abs(s.saldo))}</b>
  </button></li>`;
}

function linhaSaldo(s, mes) {
  if (s.saldo < -0.005 && !valoresOcultos()) return linhaDescoberta(s, mes);
  const total = arredondarTela(s.valor + s.extras);
  // a barra mostra o que resta, como uma bateria: a cor avisa quando está acabando
  const resta = total > 0 ? Math.max(0, Math.min(1, (total - s.gasto - s.guardado) / total)) : 0;
  const nivel = s.saldo < 0.005 ? 'fim' : resta > 0.6 ? 'cheio' : resta > 0.35 ? 'meio' : resta > 0.15 ? 'baixo' : 'fim';
  return html`
  <li><button type="button" class="ini-saldo" data-saldo="${s.tipo}">
    <span class="ini-saldo__topo"><b>${s.nome}</b></span>
    <b class="ini-saldo__valor">${valor(Math.abs(s.saldo))}</b>
    <span class="ini-meta__barra ${valoresOcultos() ? '' : `ini-resta ini-resta--${nivel}`}" aria-hidden="true"><i style="width:${valoresOcultos() ? 0 : nivel === 'fim' && s.saldo < 0.005 ? 100 : (resta * 100).toFixed(1)}%"></i></span>
  </button></li>`;
}

/** PJ que recebe em dias variados e ainda não lançou nada no mês. */
export const conviteRecebimento = () => html`
  <div class="per-guia"><p>Fechou um negócio? Lance o valor e o dia em que ele cai.</p>
    <button type="button" class="botao botao--branco botao--p" data-novo-global data-entrada><span class="rot">Lançar</span></button></div>`;

const perguntas = (dados, pergunta, guardar) => (pergunta ? html`<button type="button" class="ini-pergunta" data-recebeu="${pergunta.tipo}">${icone('ajuda', 18)}<span>${pergunta.nome} já caiu na conta?</span>${icone('seta', 16)}</button>`
  : guardar && temGuardado(dados) ? html`<button type="button" class="ini-pergunta" data-guardar="${guardar.tipo}">${icone('alvo', 18)}<span>Já guardou parte ${DE[guardar.tipo]}?</span>${icone('seta', 16)}</button>` : '');

/** `soPergunta`: na Carteira fica só o convite de quem ainda não disse quanto ganha e a pergunta do dia; o resto está na Análise. */
function blocoSaldos(dados, hoje, { soPergunta = false } = {}) {
  const { ano, mes } = soPergunta ? { ano: hoje.getFullYear(), mes: hoje.getMonth() } : mesDosSaldos(hoje);
  const saldos = saldosDoMes(dados, ano, mes);
  const perfil = perfilEm(dados.perfil, ano, mes);
  const variado = recebeVariado(perfil);
  const semSalario = !variado && !(salarioVigente(perfil, ano, mes) > 0 || comissaoPadrao(perfil) > 0);
  if (!saldos.length && semSalario ) {
    return html`
    <section class="ini-secao"><div class="per-guia"><p>Diga quanto você ganha e veja quanto sobra em cada mês.</p>
      <a class="botao botao--branco botao--p" href="#/perfil/guia"><span class="rot">Começar</span></a></div></section>`;
  }
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const pergunta = soPergunta || deslocamento === 0 ? saldos.flatMap((s) => s.entradas).find((e) => !e.recebido && !e.lancados.length && e.data < dia) : null;
  const guardar = (soPergunta || deslocamento === 0) && !pergunta ? saldos.find((s) => EXTRAS.includes(s.tipo) && !s.guardado && s.saldo > 0.005) : null;
  if (soPergunta) { const q = variado && !saldos.some((s) => s.entradas.length) ? conviteRecebimento() : perguntas(dados, pergunta, guardar); return q ? html`<section class="ini-secao ini-so-pergunta">${q}</section>` : ''; }
  return html`
  <section class="ini-secao" aria-labelledby="ini-saldos-titulo">
    <header class="ini-secao__topo ini-secao__topo--mes">
      <h2 id="ini-saldos-titulo">Sobra em ${nomeMes(mes)}${ano !== hoje.getFullYear() ? html` <small>${ano}</small>` : ''}</h2>
    </header>
    ${saldos.length ? html`<ul class="ini-saldos">${saldos.map((s) => linhaSaldo(s, mes))}</ul>` : variado ? '' : html`<p class="ini-nota">Nada a receber neste mês.</p>`}
    ${variado && !saldos.some((s) => s.entradas.length) ? conviteRecebimento() : ''}
    ${perguntas(dados, pergunta, guardar)}
  </section>`;
}

/** A conta de um saldo: o que entrou, cada gasto e o que sobra. */
function detalheSaldo(s, { ano, mes }, outros, quandoCai) {
  const falta = s.saldo < -0.005;
  const extra = EXTRAS.includes(s.tipo);
  return html`
  ${topoFolha(`${s.nome} de ${nomeMes(mes)}`)}
  <p class="suave pequeno">${rotuloSaldo(s)} · ${quandoCai}</p>
  <div class="folha__valor ${falta && !valoresOcultos() ? 'sai' : ''}">${valorGrande(valoresOcultos() ? Math.abs(s.saldo) : s.saldo)}</div>
  <dl class="ini-conta-mes">
    ${s.entradas.map((e) => html`<div><dt>${e.nome}</dt><dd class="entra">+${valor(e.valor)}</dd></div>`)}
    ${Math.abs(s.extras) > 0.005 ? html`<div><dt>Outras entradas</dt><dd>${comSinal(s.extras)}</dd></div>` : ''}
    <div><dt>Já pago</dt><dd class="sai">−${valor(s.pago)}</dd></div>
    <div><dt>A pagar</dt><dd class="sai">−${valor(s.aPagar)}</dd></div>
    ${s.guardado > 0.005 ? html`<div><dt>Guardado em metas e cofrinhos</dt><dd>−${valor(s.guardado)}</dd></div>` : ''}
    <div class="ini-conta-mes__total"><dt>${rotuloSaldo(s)}</dt><dd class="${falta ? 'sai' : ''}">${valor(valoresOcultos() ? Math.abs(s.saldo) : s.saldo)}</dd></div>
  </dl>
  ${s.itens.length ? html`<h3 class="ini-sub">O que sai daqui</h3><ul class="ini-itens">${s.itens.map((l) => itemLista(l, l.receita ? 1 : -1))}</ul>` : html`<p class="ini-nota">Nenhum gasto sai deste dinheiro.</p>`}
  <div class="folha__acoes">
    ${extra ? html`
      <button type="button" class="botao botao--branco" data-mover="${s.tipo}">${icone('transferir', 18)}<span class="rot">Escolher gastos pagos com ${s.tipo === 'ferias' ? 'as férias' : `o ${s.nome}`}</span></button>
      <button type="button" class="botao botao--vidro" data-guardar="${s.tipo}">${icone('alvo', 18)}<span class="rot">Quanto já guardei daqui</span></button>`
    : outros.map((o) => html`<button type="button" class="botao botao--vidro" data-mover="${o.tipo}">${icone('transferir', 18)}<span class="rot">Passar gastos para ${o.tipo === 'ferias' ? 'as férias' : `o ${o.nome}`}</span></button>`)}
    ${s.entradas.map((e) => (e.lancados.length ? '' : html`<button type="button" class="botao botao--vidro" data-recebeu="${e.tipo}">${icone('dinheiro', 18)}<span class="rot">${e.nome}: ver ou mudar</span></button>`))}
    <button type="button" class="botao botao--fantasma" data-ver-extrato="${ano * 12 + mes}">${icone('movimentos', 18)}<span class="rot">Ver no extrato</span></button>
  </div>`;
}

/** Marcar os gastos do mês que foram pagos com este dinheiro (férias, 13º, bônus). */
function formMover(alvo, saldos, mes) {
  const gastos = saldos.flatMap((s) => s.itens.filter((l) => !l.receita).map((l) => ({ ...l, de: s.tipo })));
  return html`
  <form class="form-lanc" data-form-mover="${alvo}" novalidate>
    ${topoFolha(`Pagos com ${alvo === 'ferias' ? 'as férias' : `o ${SALDOS[alvo]}`}`)}
    <p class="suave">Marque os gastos de ${nomeMes(mes)} que saíram deste dinheiro. O que você desmarcar volta para o salário ou o vale, pela data.</p>
    ${gastos.length ? html`<ul class="ini-escolher">${gastos.map((l) => html`
      <li><label><input type="checkbox" name="g" value="${l.id}" ${l.de === alvo ? 'checked' : ''}><span class="ini-escolher__texto"><b>${l.descricao}</b><small>${l.de === alvo ? '' : SALDOS[l.de]}</small></span><span class="sai">${valor(l.valor)}</span></label></li>`)}</ul>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Salvar</button></div>` : html`<p class="ini-nota">Nenhum gasto neste mês.</p>`}
  </form>`;
}

function formGuardar(s, mes, sugerido) {
  return html`
  <form class="form-lanc" data-form-guardar="${s.tipo}" novalidate>
    ${topoFolha('Já guardado')}
    <p class="suave">Quanto ${DE[s.tipo].replace(/^d/, 'd')} de ${nomeMes(mes)} você já separou em metas ou cofrinhos? Esse valor deixa de contar como sobra.</p>
    <div class="valor-campo"><span>R$</span><input name="guardado" inputmode="numeric" data-moeda value="${formatarNumero(sugerido)}" placeholder="0,00"></div>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Salvar</button></div>
  </form>`;
}

// ---------- Pode gastar ----------


const diaMes = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
/** "20 de janeiro de 2027": onde a data é o aviso, ela vem inteira. */
const diaInteiro = (d) => `${d.getDate()} de ${nomeMes(d.getMonth())} de ${d.getFullYear()}`;

/** O número é o de motor/caixa.js, o mesmo que o assistente diz. */
function blocoPodeGastar(g) {
  const ok = g.valor >= 0.005;
  const porque = g.falta > 0 ? `É o que falta para pagar tudo até ${diaInteiro(g.quando)}` : 'Tudo o que há já está comprometido';
  return html`
  <button type="button" class="ini-gastar ini-pode ${ok ? '' : g.falta > 0 ? 'ini-gastar--falta' : 'ini-gastar--zero'}" data-gastar>
    <b class="ini-pode__titulo">${ok ? 'Pode gastar' : g.falta > 0 ? 'Vai faltar dinheiro' : 'Pode gastar: sem folga'}</b>
    <span class="ini-gastar__valor" style="--letras:${String(Math.round(Math.abs(ok ? g.valor : g.falta))).length}">${valorGrande(ok ? g.valor : -g.falta)}</span>
    <span class="ini-pode__dia">${ok ? `Até ${diaInteiro(g.ate)}` : porque}</span>
  </button>`;
}

/** Quanto do dinheiro até a data continua sem dono (ou, se falta, quanto das contas já tem dinheiro). */
function parteSemDono(g) {
  if (valoresOcultos()) return '';
  const ok = g.valor >= 0.005;
  const coberto = g.falta > 0 && g.totalSaidas > 0 ? Math.max(0, Math.min(1, 1 - g.falta / g.totalSaidas)) : null;
  // o anel: quanto do que você tem livre e ainda vai receber até a data continua sem dono
  const base = g.livre + g.totalEntradas;
  const parte = ok && base > 0 ? Math.min(1, g.valor / base) : 0, pct = Math.round(parte * 100);
  if (ok) return html`<div class="ini-pode__parte">${seguro(anelDaParte(parte))}<small><b>${pct || 'Menos de 1'}% ${g.totalEntradas > 0 ? 'do dinheiro' : 'do que está livre'} ainda sem dono.</b>${g.totalEntradas > 0 ? ` Conta o que está livre hoje e o que deve entrar até ${diaMes(g.quando)} (previsão).` : ''}${g.entraDinheiro ? ` Em ${diaMes(g.ate)} deve entrar dinheiro (previsão).` : ''}</small></div>`;
  return coberto === null ? '' : html`<div class="ini-pode__parte">${seguro(anelDaParte(coberto))}<small><b>${Math.floor(coberto * 100)}% das contas até ${diaMes(g.quando)} já têm dinheiro.</b> São ${valor(g.totalSaidas)} a pagar até lá.</small></div>`;
}

/** O arco mede exatamente `parte` da volta, já no primeiro quadro: nada de animação que possa parar no meio. */
function anelDaParte(parte) {
  const r = 18, volta = 2 * Math.PI * r, tam = Math.min(1, parte) * volta;
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}"/><circle class="ini-pode__arco" cx="20" cy="20" r="${r}" stroke-dasharray="${tam.toFixed(2)} ${(volta - tam).toFixed(2)}" transform="rotate(-90 20 20)"/></svg>`;
}

/** Um horizonte só: livre hoje, mais o que deve entrar, menos o que vence até lá. */
function detalheGastar(p, g) {
  const ok = g.valor >= 0.005;
  const ate = diaMes(g.ate);
  const contas = [...g.saidas].sort((a, b) => a.data - b.data);
  const metas = arredondarTela(p.metas.reduce((s, x) => s + x.falta, 0) + p.hoje.paraMetas);
  return html`
  ${topoFolha(ok ? 'Pode gastar hoje' : g.falta > 0 ? 'Vai faltar dinheiro' : 'Sem folga')}
  <div class="folha__valor ${ok ? 'entra' : g.falta > 0 ? 'sai' : ''}">${valorGrande(ok ? g.valor : -g.falta)}</div>
  <p class="ini-explica">${ok
    ? html`Dá ${valor(g.porDia)} por dia até ${ate}${g.entraDinheiro ? ', quando deve entrar dinheiro' : ''}. Gastando até esse total, nenhuma conta fica sem pagar.`
    : g.falta > 0 ? html`Em ${diaInteiro(g.quando)} faltam ${valor(g.falta)}. Para cobrir, é preciso entrar mais dinheiro, cortar gastos ou adiar uma meta.`
      : html`O que você tem hoje já está comprometido com o que vence.`}</p>
  ${ok ? html`<p class="suave pequeno">O dia mais apertado é ${diaMes(g.quando)}: depois de pagar tudo até ali, sobram exatamente ${valor(g.valor)}.</p>` : ''}
  ${parteSemDono(g)}
  <h3 class="ini-conta-titulo">De onde vem esse número</h3>
  <dl class="ini-conta-mes">
    <div><dt>Livre hoje</dt><dd>${valor(g.livre)}</dd></div>
    ${g.totalEntradas > 0 ? html`<div><dt>Deve entrar antes de ${ate} (previsão)</dt><dd>+ ${valor(g.totalEntradas)}</dd></div>` : ''}
    <div><dt>Contas e faturas até ${diaMes(g.quando)}</dt><dd>− ${valor(g.totalSaidas)}</dd></div>
    <div class="ini-conta-mes__total"><dt>${g.falta > 0 ? 'Falta' : 'Pode gastar'}</dt><dd>${valor(g.falta > 0 ? -g.falta : g.valor)}</dd></div>
  </dl>
  ${contas.length ? html`<h3 class="ini-conta-titulo">O que já foi descontado</h3>
  <dl class="ini-conta-mes">${contas.slice(0, 8).map((x) => html`<div><dt>${x.nome}${x.reserva ? '' : x.venceu ? `, venceu ${diaMes(x.venceu)}` : `, ${diaMes(x.data)}`}</dt><dd>− ${valor(x.valor)}</dd></div>`)}
    ${contas.length > 8 ? html`<div><dt>Mais ${contas.length - 8}</dt><dd>− ${valor(arredondarTela(contas.slice(8).reduce((s, x) => s + x.valor, 0)))}</dd></div>` : ''}</dl>` : ''}
  <p class="suave pequeno">${O_QUE_E.livre} ${O_QUE_E.gastar}</p>
  <p class="suave pequeno">Cofrinhos${metas > 0 ? ' e o separado para metas' : ''} ficam de fora.${g.totalEntradas > 0 || g.entraDinheiro ? ' O que ainda vai entrar é previsão, pelo que está lançado e pelo Simulador, não é certeza.' : ''}</p>
  <a class="botao botao--vidro ini-ir-frente" href="#/analise/frente" data-ir-frente><span class="rot">Ver cada mês em À frente</span></a>`;
}

/** Dinheiro na mão não é conta corrente. */
const nomeDoTipo = (c) => (bancoValido(c) === 'carteira' && tipoDaConta(c) === 'corrente' ? 'Dinheiro' : TIPOS_CONTA[tipoDaConta(c)]);

/** Banco com uma conta só: a própria linha do banco abre a conta, sem repetir nome e valor. */
function linhaBancoUnico(c, nome, p) {
  const metas = p.hoje.comprometido.get(c.id) || 0;
  return html`
  <button type="button" class="ini-conta contas__unica" data-conta="${c.id}">
    ${selo(bancoValido(c))}
    <span class="ini-conta__texto"><b>${c.nome}</b><small>${c.nome !== nome && !['carteira', 'outros'].includes(bancoValido(c)) ? `${nome} · ` : ''}${nomeDoTipo(c)}${metas > 0 ? html` · ${valor(metas)} para metas` : ''}</small></span>
    <span class="ini-conta__valor ${c.saldo < 0 ? 'sai' : ''}">${valor(c.saldo)}</span>${icone('seta', 16)}
  </button>`;
}

function linhaConta(c, p, dentro = false) {
  const cofre = ehCofrinho(c);
  const metas = p.hoje.comprometido.get(c.id) || 0;
  const tipo = nomeDoTipo(c);
  return html`
  <li>
    <button type="button" class="ini-conta ${dentro ? 'ini-conta--dentro' : ''}" data-conta="${c.id}">
      ${dentro ? html`<span class="ini-conta__marca ${cofre ? 'cofre' : ''}" aria-hidden="true">${cofre ? icone('l-piggy-bank', 18) : html`<span class="so-pc">${icone('l-landmark', 18)}</span>`}</span>` : selo(bancoValido(c))}
      <span class="ini-conta__texto"><b>${c.nome}</b><small>${tipo}${metas > 0 ? html` · ${valor(metas)} para metas` : ''}</small></span>
      <span class="ini-conta__valor ${c.saldo < 0 ? 'sai' : ''}">${valor(c.saldo)}</span>
    </button>
  </li>`;
}

function linhaMes(m, i, p) {
  const fora = !m.considerado;
  const apertado = m === p.mesMaisApertado && !m.atual && m.fim >= 0;
  return html`
  <li>
    <button type="button" class="ini-mes ${fora ? 'ini-mes--fora' : ''}" data-mes-proj="${i}">
      <span class="ini-mes__nome"><b>${nomeDoMes(m)}${m.ano !== p.meses[0].ano || m.mes === 0 ? html` <small>${m.ano}</small>` : ''}</b>
        ${m.atual ? html`<em class="ini-mes__etq">Agora</em>` : apertado ? html`<em class="ini-mes__etq ini-mes__etq--aviso">Mais apertado</em>` : ''}</span>
      <span class="ini-mes__fim ${m.fim < 0 ? 'sai' : ''}">${valor(m.fim)}</span>
      <span class="ini-mes__conta">${fora ? 'Sem entradas lançadas' : valoresOcultos() ? 'Saldo do mês' : m.resultado >= 0 ? html`Sobra ${valor(m.resultado)} no mês` : html`Gasta ${valor(-m.resultado)} a mais do que entra`}</span>
      <span class="ini-mes__seta" aria-hidden="true">${icone('seta', 16)}</span>
    </button>
  </li>`;
}

let todosOsMeses = false;

function blocoMeses() {
  return html`<button type="button" class="ini-linha" data-meses>${icone('calendario', 18)}<span class="rot">Próximos meses</span>${icone('seta', 16)}</button>
    <a class="ini-linha" href="#/analise/frente">${icone('investir', 18)}<span class="rot">À frente: o dia mais apertado de cada mês</span>${icone('seta', 16)}</a>`;
}

function folhaMeses(p) {
  const visiveis = todosOsMeses ? p.meses : p.meses.slice(1, 4);
  return html`
  ${topoFolha(todosOsMeses ? 'Mês a mês' : 'Próximos meses')}
  <ul class="ini-meses">${visiveis.map((m) => linhaMes(m, p.meses.indexOf(m), p))}</ul>
  <div class="folha__acoes"><button type="button" class="botao botao--vidro" data-todos-meses><span class="rot">${todosOsMeses ? 'Ver menos' : 'Ver todos'}</span></button></div>`;
}

export function telaInicio(dados, hoje = new Date()) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  return html`
  <section class="inicio ini-carteira">
    <header class="extrato__topo"><h1 class="extrato__titulo">Carteira</h1></header>
    ${blocoPodeGastar(possoGastar(dados, hoje))}
    <div class="col">${blocoHoje(dados, p)}
    ${blocoOlho(dados, p.hoje.livre, hoje)}
    ${blocoSaldos(dados, hoje, { soPergunta: true })}
    ${blocoCategorias(dados, hoje)}
    ${blocoRecentes(dados, hoje)}</div>
    <div class="col col--b"><section class="ini-secao"><div class="ini-adiante">${blocoMeses()}</div></section></div>
  </section>`;
}

// ---------- Folhas ----------

function itemLista(l, sinal, comAno = false) {
  const d = lerDataBR(l.vencimento || '');
  return html`<li><span class="ini-item__data ${comAno ? 'ini-item__data--ano' : ''}">${d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}${comAno ? `/${d.getFullYear()}` : ''}` : ''}</span>
    <span class="ini-item__texto">${l.descricao}${l.fixa ? html` <small>fixa</small>` : ''}${l.cofrinho ? html` <small>cofrinho</small>` : ''}</span>
    <span class="${sinal > 0 ? 'entra' : 'sai'}">${sinal > 0 ? '+' : '−'}${valor(l.valor)}</span></li>`;
}

export function detalheMes(m, { noExtrato = false } = {}) {
  const ant = nomeMes((m.mes + 11) % 12);
  const holerite = m.holerite.map((h) => ({ descricao: h.nome, valor: h.valor }));
  const entradas = [...holerite, ...m.receitas];
  const despesas = m.despesas.filter((x) => !x.reserva && !x.meta && !x.evento).sort((a, b) => (lerDataBR(a.vencimento || '') || 0) - (lerDataBR(b.vencimento || '') || 0));
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${m.atual ? 'Este mês' : 'Projeção'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${nomeDoMes(m)} de ${m.ano}</h2>
  <p class="suave pequeno">${m.fim >= 0 ? `Fica para ${proximoMes(m)}` : `Falta no fim de ${nomeMes(m.mes)}`}</p>
  <div class="folha__valor ${m.fim < 0 ? 'sai' : ''}">${valorGrande(m.fim)}</div>
  ${m.considerado ? html`<p class="ini-explica">${frase(explicarMes(m))}</p>` : html`<p class="ini-explica">Nenhuma entrada lançada para este mês. Preencha quanto você ganha no Perfil ou lance as receitas para a conta ficar completa.</p>`}
  <dl class="ini-conta-mes">
    <div><dt>${m.atual ? 'Livre hoje' : `Veio de ${ant}`}</dt><dd>${m.atual ? valor(m.inicio) : comSinal(m.inicio)}</dd></div>
    <div><dt>${m.atual ? 'Ainda entra' : 'Entradas do mês'}</dt><dd>${comSinal(m.entradas)}</dd></div>
    <div><dt>${m.atual ? 'Ainda sai (contas)' : 'Contas do mês'}</dt><dd>${comSinal(-m.saidasContas)}</dd></div>
    ${m.metasMes > 0 ? html`<div><dt>Para metas</dt><dd>${valor(m.metasMes)}</dd></div>` : ''}
    ${m.eventosMes > 0 ? html`<div><dt>Eventos marcados</dt><dd>${comSinal(-m.eventosMes)}</dd></div>` : ''}
    ${m.reservaMes > 0 ? html`<div class="ini-conta-mes__estimativa"><dt>Reserva pessoal <em>estimativa</em><small>${m.reservaDias} ${m.reservaDias === 1 ? 'dia restante' : 'dias restantes'}${m.atual ? '' : ' (mês inteiro)'}</small></dt><dd>${valor(m.reservaMes)}</dd></div>` : ''}
    <div class="ini-conta-mes__total"><dt>${m.fim >= 0 ? `Fica para ${proximoMes(m)}` : 'Falta'}${m.reservaMes > 0 || m.metasMes > 0 ? html`<small>já descontad${m.reservaMes > 0 && m.metasMes > 0 ? 'as a reserva e as metas' : m.reservaMes > 0 ? 'a a reserva estimada' : 'as as metas'}</small>` : ''}</dt><dd class="${m.fim < 0 ? 'sai' : ''}">${valor(m.fim)}</dd></div>
  </dl>
  ${m.reservaMes > 0 ? html`<p class="ini-nota">A reserva não é uma conta: é uma estimativa dos seus gastos do dia a dia até o fim do mês.</p>` : ''}
  ${entradas.length ? html`<h3 class="ini-sub">Entradas</h3><ul class="ini-itens">${entradas.map((l) => itemLista(l, 1))}</ul>` : ''}
  ${m.receitasForaDoResumo > 0 ? html`<p class="ini-nota">${valor(m.receitasForaDoResumo)} em receitas ficaram fora, porque o salário já está somado. Se for dinheiro extra, marque “conta no resumo do mês” nela.</p>` : ''}
  ${despesas.length ? html`<h3 class="ini-sub">Saídas</h3><ul class="ini-itens">${despesas.map((l) => itemLista(l, -1))}</ul>` : ''}
  ${noExtrato ? '' : html`<div class="folha__acoes"><button type="button" class="botao botao--vidro" data-ver-extrato="${m.ano * 12 + m.mes}">${icone('movimentos', 18)}<span class="rot">Ver ${nomeMes(m.mes)} no extrato</span></button></div>`}`;
}

function detalheConta(c, p) {
  const cofre = ehCofrinho(c);
  const banco = bancoValido(c) === 'outros' ? '' : BANCOS[bancoValido(c)]?.nome || '';
  const metas = p.hoje.comprometido.get(c.id) || 0;
  const quais = p.metas.filter((m) => m.partes.some((x) => x.contaId === c.id && x.valor > 0));
  return html`
  <header class="folha__topo">${selo(bancoValido(c))}<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <p class="suave pequeno ini-folha-banco">${banco && banco !== c.nome ? `${banco} · ` : ''}${nomeDoTipo(c)}</p>
  <h2 class="folha__titulo">${c.nome}</h2>
  <div class="folha__valor ${c.saldo < 0 ? 'sai' : ''}">${valorGrande(c.saldo)}</div>
  ${metas > 0 ? html`<dl class="ini-conta-mes">
    <div><dt>Separado para metas</dt><dd>${valor(metas)}</dd></div>
    ${quais.map((m) => html`<div class="ini-conta-mes__sub"><dt>${m.nome}</dt><dd>${valor(m.partes.filter((x) => x.contaId === c.id).reduce((s2, x) => s2 + x.valor, 0))}</dd></div>`)}
    <div class="ini-conta-mes__total"><dt>${cofre ? 'Resto no cofrinho' : 'Livre nesta conta'}</dt><dd>${valor(c.saldo - metas)}</dd></div>
  </dl>` : ''}
  <p class="ini-explica">${cofre ? 'Dinheiro guardado: conta em “Você tem hoje”, mas fica fora do que pode gastar.' : 'Confira com o saldo no app do banco. Se estiver diferente, atualize aqui.'}</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-atualizar="${c.id}">${icone('ajuste', 18)}<span class="rot">Atualizar saldo</span></button>
    <div class="acoes-linha">
      <button type="button" class="botao botao--vidro" data-editar="${c.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar="${c.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    </div>
    ${!['carteira', 'outros'].includes(bancoValido(c)) ? html`<button type="button" class="botao botao--fantasma" data-novo-cofre="${bancoValido(c)}">${icone('mais', 16)}<span class="rot">Criar cofrinho no ${banco}</span></button>` : ''}
  </div>`;
}

function folhaParcelas(dados) {
  const abertas = parcelasEmAberto(dados);
  return html`
  ${topoFolha('Parcelamentos')}
  <div class="folha__valor">${valorGrande(abertas.reduce((t, l) => t + paraNumero(l.valor), 0))}</div>
  <ul class="ini-itens">${abertas.map((l) => itemLista({ ...l, valor: paraNumero(l.valor), descricao: `${l.descricao} · ${l.parcelaAtual} de ${l.totalParcelas}` }, -1, true))}</ul>`;
}

function detalheBanco(bancoId, dados, p) {
  const g = contasPorBanco(dados.contas, p.hoje.saldos).find((x) => x.banco === bancoId);
  const nome = bancoId !== 'outros' && BANCOS[bancoId]?.nome || 'Outras contas';
  const todas = g ? [...g.contas, ...g.cofrinhos] : [];
  return html`
  <header class="folha__topo">${selo(bancoId)}<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${nome}</h2>
  <div class="folha__valor">${valorGrande(g?.total || 0)}</div>
  <ul class="ini-lista">${todas.map((c) => linhaConta(c, p, true))}</ul>
  ${cartoesDasContas(dados, todas.map((c) => c.id))}
  <div class="folha__acoes">
    <button type="button" class="botao botao--vidro" data-novo-cofre="${bancoId}">${icone('mais', 18)}<span class="rot">${bancoId === 'outros' ? 'Novo cofrinho' : `Novo cofrinho no ${nome}`}</span></button>
    <button type="button" class="botao botao--fantasma" data-nova-conta-banco="${bancoId}">${icone('mais', 16)}<span class="rot">${bancoId === 'outros' ? 'Adicionar conta' : `Outra conta no ${nome}`}</span></button>
  </div>`;
}

function formConta(c, { banco, cofrinho } = {}) {
  const bancoAtual = c ? bancoValido(c) : banco || BANCOS_ORDEM[0];
  const cofre = c ? ehCofrinho(c) : !!cofrinho;
  const tipo = c ? tipoDaConta(c) : cofre ? 'cofrinho' : 'corrente';
  // "Criar cofrinho no banco": banco e tipo já decididos, só faltam o nome e o saldo
  const fixo = !c && cofre && !!banco;
  return html`
  <form class="form-lanc" data-form-conta="${c?.id || ''}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${c ? 'Editar' : fixo ? `Novo cofrinho no ${BANCOS[banco]?.nome || 'banco'}` : cofre ? 'Novo cofrinho' : 'Nova conta'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    ${escolherBanco({ nome: 'banco', opcoes: BANCOS_ORDEM.map((id) => [id, id]), atual: bancoAtual, fixo })}
    <div class="campo" ${fixo ? 'data-tipo-fixo hidden' : ''}><span>Tipo</span>
      <div class="segmento" role="radiogroup" aria-label="Tipo">${Object.entries(TIPOS_CONTA).map(([id, rot]) => html`
        <label class="segmento__op"><input type="radio" name="tipo" value="${id}" ${id === tipo ? 'checked' : ''}><span>${rot}</span></label>`)}
      </div>
    </div>
    <label class="campo"><span data-rotulo-nome>${cofre ? 'Nome do cofrinho (igual ao do banco)' : 'Nome (opcional)'}</span><input name="nome" value="${c?.nome || ''}" placeholder="${cofre ? 'Ex.: Reserva, Viagem' : 'Usa o nome do banco'}" autocomplete="off"></label>
    ${c ? '' : html`<label class="campo"><span>Saldo de hoje no banco</span><div class="valor-campo valor-campo--p"><span>R$</span><input name="saldo" inputmode="numeric" data-moeda placeholder="0,00"></div></label>`}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${c ? 'Salvar' : cofre ? 'Criar cofrinho' : 'Criar conta'}</button></div>
  </form>`;
}

function formAtualizar(c) {
  return html`
  <form class="form-lanc" data-form-atualizar="${c.id}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">Atualizar saldo</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <h2 class="folha__titulo">${c.nome}</h2>
    <p class="suave">Digite o saldo que aparece hoje no app do banco. A diferença para ${valor(c.saldo)} vira um ajuste que não aparece no extrato.</p>
    <div class="valor-campo"><button type="button" class="sinal" data-sinal aria-label="Trocar sinal">${c.saldo < 0 ? '−' : '+'}</button><span>R$</span><input name="novoSaldo" inputmode="numeric" data-moeda value="${formatarNumero(Math.abs(c.saldo))}"></div>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Atualizar</button></div>
  </form>`;
}

function confirmarApagar(c) {
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--perigo">Apagar</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">Apagar “${c.nome}”?</h2>
  <p class="suave">Os lançamentos dela continuam existindo, mas deixam de contar no saldo. Um backup é feito antes.</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--perigo-cheio" data-confirmar-apagar="${c.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    <button type="button" class="botao botao--vidro" data-folha-voltar>Voltar</button>
  </div>`;
}

// ---------- Contas (tela própria, em "Mais") ----------

export function telaContas(dados, hoje = new Date()) {
  const p = projecaoMensal(dados, hoje, { meses: 1 });
  const minha = dados.perfilNorte?.ordemDosBancos;
  const grupos = ordenarBancos(contasPorBanco(dados.contas, p.hoje.saldos), minha);
  return html`
  <section class="inicio contas">
    <header class="extrato__topo"><h1 class="extrato__titulo">Contas</h1>
      <button type="button" class="ini-mais" data-nova-conta>${icone('mais', 16)}<span class="rot">Conta</span></button></header>
    ${grupos.length > 1 ? html`<p class="contas__ordem">${minha?.length ? html`Na sua ordem. <button type="button" data-ordem-automatica>Voltar para a do maior saldo</button>` : 'Segure uma conta e arraste para mudar a ordem.'}</p>` : ''}
    <div class="contas__lista" data-arrumar>${grupos.map((g) => {
      const todas = [...g.contas, ...g.cofrinhos];
      const nome = g.banco !== 'outros' && BANCOS[g.banco]?.nome || 'Outras contas';
      return html`<section class="contas__banco" data-banco-ordem="${g.banco}">
        ${todas.length === 1 ? linhaBancoUnico(todas[0], nome, p) : html`<header class="contas__topo">${selo(g.banco)}<h2>${nome}</h2><b class="${g.total < 0 ? 'sai' : ''}">${valor(g.total)}</b></header>
        <ul class="ini-lista">${todas.map((c) => linhaConta(c, p, true))}</ul>`}
      </section>`;
    })}</div>
    ${grupos.length ? '' : html`<div class="sal-comece"><h2>Suas contas aqui</h2>
      <p class="suave">Adicione os bancos que você usa. Depois dá para criar cofrinhos e cadastrar cartões.</p>
      <button type="button" class="botao botao--branco" data-nova-conta><span class="rot">Adicionar conta</span></button></div>`}
  </section>`;
}

// ---------- Interação ----------

/** Monta o Início em `alvo`. `irParaExtrato()` troca para o extrato (no mês de `estado`). */

export function montarInicio(alvo, dados, { irParaExtrato, tela = telaInicio } = {}) {
  deslocamento = 0;
  const raiz = document.createElement('div');
  raiz.className = 'inicio-raiz';
  alvo.replaceChildren(raiz);
  const hoje = () => new Date();
  const renderizar = () => montar(raiz, tela(dados, hoje()));
  let folha = null;

  // um lançamento tocado em "Fique de olho" ou em "Gastos recentes", no mês em que ele aparece
  let mesDoItem = 0;
  const detalheDoItem = criarDetalhe(dados, { itemPorId: (id) => itemNoMes(dados, id, mesDoItem, hoje()), mesDe: () => ({ ano: Math.floor(mesDoItem / 12), mes: mesDoItem % 12 }), atualizar: () => renderizar(), renderizar: () => renderizar() });

  const contaComSaldo = (id) => {
    const p = projecaoMensal(dados, hoje(), { meses: 1 });
    const c = dados.contas.find((x) => x.id === id);
    return c && { ...c, saldo: p.hoje.saldos.get(id) ?? 0 };
  };
  const guardarOrdem = async (ordem) => {
    const norte = { ...dados.perfilNorte };
    if (ordem) norte.ordemDosBancos = ordem; else delete norte.ordemDosBancos;
    try { await gravarRaiz(dados, { perfilNorte: norte }); } catch (e) { console.error('Vard: ordem das contas', e); avisar('Não foi possível salvar a ordem. Nada foi alterado.', 'erro'); }
    renderizar();
  };
  const proj = () => projecaoMensal(dados, hoje(), { meses: 12 });
  const bruta = (id) => dados.brutos.contas.find((c) => c.id === id) || dados.contas.find((c) => c.id === id);
  const limpar = ({ _saldoInicial, _ordem, ...resto }) => resto;

  async function salvar(acao, mensagem) {
    try { await acao(); avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    }
  }

  /** `conteudo` como função é refeito ao voltar, com os saldos de agora. */
  const abrir = (conteudo, rotulo) => {
    if (folha && document.body.contains(folha.el)) { folha.avancar(conteudo); return; }
    folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
    const form = folha.corpo.querySelector('form:has([data-escolher-banco])');
    if (form) ligarEscolhaDeBanco(form, 'Nenhum banco com esse nome. Você pode usar “Outra Conta”.');
    folha.corpo.addEventListener('input', (e) => {
      if (e.target.matches('[data-moeda]')) mascara(e.target);
    });
    folha.corpo.addEventListener('change', (e) => {
      if (e.target.name !== 'tipo') return;
      const cofre = e.target.value === 'cofrinho';
      folha.corpo.querySelector('[data-rotulo-nome]').textContent = cofre ? 'Nome do cofrinho (igual ao do banco)' : 'Nome (opcional)';
      folha.corpo.querySelector('[name=nome]').placeholder = cofre ? 'Ex.: Reserva, Viagem' : 'Usa o nome do banco';
    });
    folha.corpo.addEventListener('submit', aoEnviar);
  };

  async function aoEnviar(e) {
    e.preventDefault();
    const form = e.target;
    const botao = form.querySelector('[type=submit]');
    const m = mesDosSaldos(hoje());
    if (form.dataset.formGuardar) {
      botao.disabled = true;
      const campos = { recebimentos: marcarGuardado(dados.recebimentos, m.ano, m.mes, form.dataset.formGuardar, paraNumero(form.guardado.value)) };
      if (await salvar(() => gravarRaiz(dados, campos), 'Sobra atualizada.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else if (form.dataset.formMover) {
      const alvo = SALDOS[form.dataset.formMover];
      const marcados = new Set([...form.querySelectorAll('[name=g]:checked')].map((x) => x.value));
      const docs = [...form.querySelectorAll('[name=g]')].flatMap((x) => {
        const d = dados.brutos.despesas.get(x.value);
        if (!d) return [];
        if (marcados.has(x.value)) return d.origem === alvo ? [] : [{ ...d, origem: alvo }];
        return d.origem === alvo ? [{ ...d, origem: 'Auto' }] : [];
      });
      if (!docs.length) { folha?.fechar(); return; }
      botao.disabled = true;
      if (await salvar(() => gravarMudancas(dados, { docs }), 'Gastos realocados.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else if (form.dataset.formConta !== undefined) {
      const id = form.dataset.formConta || null;
      const tipo = form.querySelector('[name=tipo]:checked')?.value || 'corrente';
      const cofrinho = tipo === 'cofrinho';
      const fontes = dados.brutos.contas.length ? dados.brutos.contas : dados.contas.map(limpar);
      const r = salvarConta({
        id, nome: form.nome.value, tipo,
        banco: form.querySelector('[name=banco]:checked')?.value || bruta(id)?.banco || 'outros',
        saldoInicial: id ? undefined : paraNumero(form.saldo?.value || '0'),
      }, fontes);
      if (r.erro) { avisar(r.erro, 'erro'); form.nome.focus(); return; }
      botao.disabled = true;
      const msg = id ? 'Salvo.' : cofrinho ? 'Cofrinho criado.' : 'Conta criada.';
      if (await salvar(() => gravarContas(dados, { docs: [limpar(r.doc)] }), msg)) {
        if (!id) contar(cofrinho ? 'criar.cofrinho' : 'criar.conta');
        folha?.fechar(); renderizar();
        // veio do cadastro de cartão: volta a ele, já na conta nova
      } else botao.disabled = false;
    } else if (form.dataset.formAtualizar) {
      const c = contaComSaldo(form.dataset.formAtualizar);
      const negativo = form.querySelector('[data-sinal]').textContent === '−';
      const novo = (negativo ? -1 : 1) * paraNumero(form.novoSaldo.value);
      const h = hoje();
      const doc = ajusteDeConta({ contaId: c.id, saldoAtual: c.saldo, novoSaldo: novo, descricao: '', oculto: true, ano: h.getFullYear(), mes: h.getMonth(), hoje: h });
      if (!doc) { avisar('O saldo já é esse.'); folha?.fechar(); return; }
      botao.disabled = true;
      if (await salvar(() => gravarMudancas(dados, { docs: [doc] }), `Saldo de ${c.nome} atualizado.`)) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    }
  }

  const folhaDaConta = (id) => () => html`${detalheConta(contaComSaldo(id), proj())}${cartoesDasContas(dados, [id])}`;
  /** Algo mudou numa folha aberta por cima: a tela e a folha de baixo acompanham. */
  const aoMudarPorCima = () => { renderizar(); folha?.refazer(); };

  async function aoClicarFolha(e, fl) {
    if (e.target.closest('[data-ir-frente]')) { e.preventDefault(); fecharFolha(true); location.hash = '#/analise/frente'; return; }
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.conta) abrir(folhaDaConta(d.conta), 'Conta');
    else if (d.cartao) abrirCartao(dados, d.cartao, { aoMudar: aoMudarPorCima, sobre: true });
    else if (d.novoCartao !== undefined) abrirFormCartao(dados, { contaId: d.novoCartao, aoMudar: aoMudarPorCima, sobre: true });
    else if (d.recebeu) receber(d.recebeu, true);
    else if (d.mover) abrirMover(d.mover);
    else if (d.guardar) abrirGuardar(d.guardar);
    else if (b.hasAttribute('data-folego')) abrir(detalheFolego(folegoEmMeses(dados, hoje())), 'Sem renda');
    else if (b.hasAttribute('data-todos-meses')) { todosOsMeses = !todosOsMeses; fl.trocar(folhaMeses(proj())); }
    else if (d.mesProj) { const p = proj(); abrir(detalheMes(p.meses[Number(d.mesProj)]), 'Mês'); }
    else if (d.novaContaBanco) abrir(formConta(null, { banco: d.novaContaBanco }), 'Nova conta');
    else if (d.atualizar) abrir(formAtualizar(contaComSaldo(d.atualizar)), 'Atualizar saldo');
    else if (d.editar) abrir(formConta(bruta(d.editar)), 'Editar');
    else if (d.novoCofre) abrir(formConta(null, { banco: d.novoCofre, cofrinho: true }), 'Novo cofrinho');
    else if (d.apagar) {
      const erro = podeApagarConta(dados.contas);
      if (erro) { avisar(erro, 'erro'); return; }
      abrir(confirmarApagar(contaComSaldo(d.apagar)), 'Apagar');
    } else if (d.confirmarApagar) {
      b.disabled = true;
      if (await salvar(() => gravarContas(dados, { apagar: [d.confirmarApagar] }), 'Apagado.')) { fl.fechar(); renderizar(); } else b.disabled = false;
    } else if (d.verExtrato) {
      const k = Number(d.verExtrato);
      estado.ano = Math.floor(k / 12); estado.mes = k % 12;
      fl.fechar();
      irParaExtrato?.();
    } else if (b.hasAttribute('data-sinal')) b.textContent = b.textContent === '−' ? '+' : '−';
  }

  const receber = (tipo, sobre = false) => abrirRecebimento(dados, { ...mesDosSaldos(hoje()), tipo, sobre, aoMudar: renderizar });
  const saldosAgora = () => { const m = mesDosSaldos(hoje()); return { m, lista: saldosDoMes(dados, m.ano, m.mes) }; };
  const abrirMover = (tipo) => { const { m, lista } = saldosAgora(); abrir(formMover(tipo, lista, m.mes), 'Gastos'); };
  const abrirGuardar = (tipo) => {
    const { m, lista } = saldosAgora();
    const x = lista.find((y) => y.tipo === tipo);
    abrir(formGuardar(x, m.mes, x.guardado || Math.max(0, Math.min(x.saldo, temGuardado(dados)))), 'Guardado');
  };

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.avisoDe) { mesDoItem = Number(d.mesDe); detalheDoItem.abrir(d.avisoDe); }
    else if (d.conta) abrir(folhaDaConta(d.conta), 'Conta');
    else if (d.banco) abrir(() => detalheBanco(d.banco, dados, proj()), 'Banco');
    else if (d.cartao) abrirCartao(dados, d.cartao, { aoMudar: renderizar });
    else if (b.hasAttribute('data-parcelas')) abrir(folhaParcelas(dados), 'Parcelamentos');
    else if (d.novaContaBanco) abrir(formConta(null, { banco: d.novaContaBanco }), 'Nova conta');
    else if (d.novoCofre) abrir(formConta(null, { banco: d.novoCofre, cofrinho: true }), 'Novo cofrinho');
    else if (b.hasAttribute('data-nova-conta')) abrir(formConta(null), 'Nova conta');
    else if (d.saldo) {
      const { m, lista } = saldosAgora();
      const s = lista.find((x) => x.tipo === d.saldo);
      abrir(detalheSaldo(s, m, lista.filter((x) => EXTRAS.includes(x.tipo)), quando(s, hoje(), recebeVariado(perfilEm(dados.perfil, m.ano, m.mes)))), 'Saldo');
    } else if (d.recebeu) receber(d.recebeu);
    else if (d.guardar) abrirGuardar(d.guardar);
    else if (b.hasAttribute('data-ordem-automatica')) guardarOrdem(null);
    else if (b.hasAttribute('data-partes')) abrir(detalheHoje(dados, proj()), 'Você tem hoje');
    else if (b.hasAttribute('data-gastar')) abrir(detalheGastar(proj(), possoGastar(dados, hoje())), 'Pode gastar');
    else if (b.hasAttribute('data-meses')) { todosOsMeses = false; abrir(folhaMeses(proj()), 'Meses'); }
    else if (b.hasAttribute('data-olho')) { alternarOcultos(); renderizar(); }
  });
  renderizar();
  if (tela === telaContas) arrumarArrastando(raiz, { lista: '[data-arrumar]', item: '[data-banco-ordem]', aoSoltar: (els) => guardarOrdem(els.map((e) => e.dataset.bancoOrdem)) });
  if (tela === telaInicio) revelar(raiz, '.ini-secao');
}

/** "Sobra no mês" na Análise, no mês que ela mostra (`meses` a partir do atual), com as mesmas folhas da Carteira. */
export function montarSobra(alvo, dados, meses) {
  montarInicio(alvo, dados, { tela: (d, hoje) => { deslocamento = meses; return html`<div class="ana-sobra">${blocoSaldos(d, hoje)}</div>`; } });
}

/** A tela "Contas": mesmas folhas do Banco, para criar, editar e apagar. */
export const montarContas = (alvo, dados) => montarInicio(alvo, dados, { tela: telaContas });
