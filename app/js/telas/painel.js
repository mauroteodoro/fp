// Início do Norte: só o que se olha todo dia. De cima para baixo:
// 1) Quanto você tem hoje e quanto há em cada banco (tocar abre as contas).
// 2) Quanto sobra ou falta em cada dinheiro do mês: salário e vale; férias, 13º
//    e bônus só aparecem nos meses em que existem (motor/recebimentos.js).
// 3) Quanto pode gastar sem deixar nenhum mês no vermelho; a explicação abre ao tocar.
// 4) Os próximos meses; tocar abre a conta do mês.
// Metas e reserva pessoal ficam na tela Metas. Contas e cofrinhos gravam pela
// mesma porta do resto (dados/gravacao.js).
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { projecaoMensal, explicarMes } from '../motor/projecao.js';
import { salvarConta, podeApagarConta, ajusteDeConta, contasPorBanco, ehCofrinho, tipoDaConta, TIPOS_CONTA } from '../motor/contas.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { nomeMes, nomeMesCurto, lerDataBR } from '../motor/datas.js';
import { BANCOS, BANCOS_ORDEM, logoDoBanco } from '../dados/bancos.js';
import { gravarContas, gravarMudancas } from '../dados/gravacao.js';
import { saldosDoMes } from '../motor/recebimentos.js';
import { salarioVigente } from '../motor/trabalho.js';
import { selo, bancoValido } from '../ui/selo.js';
import { mascara, topoFolha } from '../ui/campos.js';
import { abrirRecebimento } from './recebimento.js';

const Maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const nomeDoMes = (m) => Maiuscula(nomeMes(m.mes));
const proximoMes = (m) => nomeMes((m.mes + 1) % 12);
const comSinal = (n) => html`<span class="${n < 0 ? 'sai' : n > 0 ? 'entra' : ''}">${n > 0 ? '+' : ''}${valor(n)}</span>`;

/** Frase com valores: os números viram .valor (o olho esconde). */
const arredondarTela = (n) => Math.round(n * 100) / 100;
const frase = (partes) => partes.map((p) => (typeof p === 'string' ? p : valor(p.v)));

// ---------- Blocos da tela ----------

function blocoHoje(dados, p) {
  const h = p.hoje;
  const oculto = valoresOcultos();
  const guardado = arredondarTela(h.paraMetas + h.cofrinhosLivres);
  const grupos = contasPorBanco(dados.contas, h.saldos);
  return html`
  <div class="ini-hoje">
    <div class="ini-hoje__topo">
      <span>Você tem hoje</span>
      <button type="button" class="ext-olho" data-olho aria-pressed="${oculto}" aria-label="${oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(oculto ? 'olhoFechado' : 'olho', 20)}</button>
      <button type="button" class="ini-mais ini-mais--so" data-nova-conta>${icone('mais', 14)}<span class="rot">Conta</span></button>
    </div>
    <div class="ini-hoje__valor ${h.total < 0 ? 'negativo' : ''}">${valorGrande(h.total)}</div>
    ${guardado > 0.005 ? html`<p class="ini-hoje__guardado">${valor(h.livre)} livres e ${valor(guardado)} guardados</p>` : ''}
    <ul class="ini-tiles">
      ${grupos.map((g) => {
        const todas = [...g.contas, ...g.cofrinhos];
        const nome = BANCOS[g.banco]?.nome || (todas.length === 1 ? todas[0].nome : 'Outras contas');
        return html`<li class="${Math.abs(g.total) >= 1e5 ? 'ini-tiles__longo' : ''}"><button type="button" class="ini-tile" ${todas.length === 1 ? html`data-conta="${todas[0].id}"` : html`data-banco="${g.banco}"`}>
          ${selo(g.banco)}<span><small>${nome}</small><b class="${g.total < 0 ? 'sai' : ''}">${valor(g.total)}</b></span></button></li>`;
      })}
    </ul>
  </div>`;
}

// ---------- Salário, vale e os outros dinheiros do mês ----------

/** Meses à frente (ou atrás) de hoje que os cartões mostram. */
let deslocamento = 0;
const mesDosSaldos = (hoje) => { const d = new Date(hoje.getFullYear(), hoje.getMonth() + deslocamento, 1); return { ano: d.getFullYear(), mes: d.getMonth() }; };
const quando = (s, hoje) => {
  if (!s.data) return 'Sobra do mês passado';
  const caiu = s.entradas.length > 0 && s.entradas.every((e) => e.recebido);
  return `${caiu || s.data < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) ? 'Caiu' : 'Cai'} ${s.data.getDate()} ${nomeMesCurto(s.data.getMonth())}`;
};

function cartaoSaldo(s, hoje) {
  const total = arredondarTela(s.valor + s.veio + s.extras);
  const uso = total > 0 ? Math.min(100, (s.gasto / total) * 100) : s.gasto > 0 ? 100 : 0;
  const falta = s.saldo < -0.005;
  return html`
  <li><button type="button" class="ini-saldo" data-saldo="${s.tipo}">
    <span class="ini-saldo__topo"><b>${s.nome}</b><small>${quando(s, hoje)}</small></span>
    <span class="ini-saldo__valor"><small>${falta ? 'Falta' : 'Sobra'}</small><b class="${falta ? 'sai' : 'entra'}">${valor(Math.abs(s.saldo))}</b></span>
    <span class="ini-meta__barra ${falta ? 'ini-meta__barra--falta' : ''}" aria-hidden="true"><i style="width:${uso.toFixed(1)}%"></i></span>
    <small class="ini-saldo__conta">Gastos ${valor(s.gasto)}</small>
  </button></li>`;
}

function blocoSaldos(dados, hoje) {
  const { ano, mes } = mesDosSaldos(hoje);
  const saldos = saldosDoMes(dados, ano, mes);
  const semSalario = !(salarioVigente(dados.perfil, ano, mes) > 0);
  if (!saldos.length && semSalario && !deslocamento) {
    return html`
    <section class="ini-secao"><div class="per-guia"><p>Diga quanto você ganha e veja quanto sobra do salário e do vale.</p>
      <a class="botao botao--branco botao--p" href="#/perfil/guia"><span class="rot">Começar</span></a></div></section>`;
  }
  const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const pergunta = deslocamento === 0 ? saldos.flatMap((s) => s.entradas).find((e) => !e.recebido && !e.lancados.length && e.data < dia) : null;
  return html`
  <section class="ini-secao" aria-labelledby="ini-saldos-titulo">
    <header class="ini-secao__topo ini-secao__topo--mes">
      <h2 id="ini-saldos-titulo">${Maiuscula(nomeMes(mes))}${ano !== hoje.getFullYear() ? html` <small>${ano}</small>` : ''}</h2>
      <span class="ini-setas"><button type="button" class="ext-mes__seta" data-saldos="-1" aria-label="Mês anterior">${icone('voltar', 18)}</button><button type="button" class="ext-mes__seta" data-saldos="1" aria-label="Próximo mês">${icone('seta', 18)}</button></span>
    </header>
    ${saldos.length ? html`<ul class="ini-saldos">${saldos.map((s) => cartaoSaldo(s, hoje))}</ul>` : html`<p class="ini-nota">Sem salário neste mês.</p>`}
    ${pergunta ? html`<button type="button" class="ini-pergunta" data-recebeu="${pergunta.tipo}">${icone('ajuda', 18)}<span>${pergunta.nome} já caiu na conta?</span>${icone('seta', 16)}</button>` : ''}
  </section>`;
}

/** A conta de um saldo: o que entrou, cada gasto e o que sobra. */
function detalheSaldo(s, { ano, mes }) {
  return html`
  ${topoFolha(`${s.nome} de ${nomeMes(mes)}`)}
  <p class="suave pequeno">${s.saldo < -0.005 ? 'Falta' : 'Sobra'}</p>
  <div class="folha__valor ${s.saldo < -0.005 ? 'sai' : ''}">${valorGrande(Math.abs(s.saldo))}</div>
  <dl class="ini-conta-mes">
    ${s.entradas.map((e) => html`<div><dt>${e.nome}</dt><dd class="entra">+${valor(e.valor)}</dd></div>`)}
    ${s.veio > 0.005 ? html`<div><dt>Sobrou do mês anterior</dt><dd class="entra">+${valor(s.veio)}</dd></div>` : ''}
    ${Math.abs(s.extras) > 0.005 ? html`<div><dt>Outras entradas</dt><dd>${comSinal(s.extras)}</dd></div>` : ''}
    <div><dt>Já pago</dt><dd class="sai">−${valor(s.pago)}</dd></div>
    <div><dt>A pagar</dt><dd class="sai">−${valor(s.aPagar)}</dd></div>
    <div class="ini-conta-mes__total"><dt>${s.saldo < -0.005 ? 'Falta' : 'Sobra'}</dt><dd class="${s.saldo < -0.005 ? 'sai' : ''}">${valor(Math.abs(s.saldo))}</dd></div>
  </dl>
  ${s.itens.length ? html`<h3 class="ini-sub">O que sai daqui</h3><ul class="ini-itens">${s.itens.map((l) => itemLista(l, l.receita ? 1 : -1))}</ul>` : html`<p class="ini-nota">Nenhum gasto sai deste dinheiro. Ao lançar um gasto, escolha em “Sai de”.</p>`}
  <div class="folha__acoes">
    ${s.entradas.map((e) => (e.lancados.length ? '' : html`<button type="button" class="botao botao--vidro" data-recebeu="${e.tipo}">${icone('dinheiro', 18)}<span class="rot">${e.nome}: ver ou mudar</span></button>`))}
    <button type="button" class="botao botao--fantasma" data-ver-extrato="${ano * 12 + mes}">${icone('movimentos', 18)}<span class="rot">Ver no extrato</span></button>
  </div>`;
}

// ---------- Pode gastar ----------

const ateQuando = (p) => `${nomeMes(p.ultimoComEntrada.mes)}${p.ultimoComEntrada.ano !== p.meses[0].ano ? ` de ${p.ultimoComEntrada.ano}` : ''}`;

function blocoPodeGastar(p) {
  const ok = p.podeGastar >= 0.005;
  return html`
  <button type="button" class="ini-gastar ${ok ? '' : p.podeGastar < -0.005 ? 'ini-gastar--falta' : 'ini-gastar--zero'}" data-gastar>
    <span class="ini-gastar__texto"><b>${ok ? 'Pode gastar' : p.mesMaisApertado.fim < 0 ? 'No vermelho' : 'Sem folga'}</b>
      <small>${ok ? `Sem apertar nenhum mês até ${ateQuando(p)}` : p.mesMaisApertado.fim < 0 ? `${nomeDoMes(p.mesMaisApertado)} não fecha` : `${nomeDoMes(p.mesMaisApertado)} fecha no zero`}</small></span>
    <span class="ini-gastar__valor">${valor(ok ? p.podeGastar : Math.min(0, p.podeGastar))}</span>
  </button>`;
}

function detalheGastar(p) {
  const m = p.mesMaisApertado;
  const ok = p.podeGastar >= 0.005;
  const metas = arredondarTela(p.metas.reduce((s, x) => s + x.falta, 0) + p.hoje.paraMetas);
  return html`
  ${topoFolha(ok ? 'Pode gastar' : 'Sem folga')}
  <div class="folha__valor ${ok ? 'entra' : p.podeGastar < -0.005 ? 'sai' : ''}">${valorGrande(ok ? p.podeGastar : Math.min(0, p.podeGastar))}</div>
  <p class="ini-explica">${ok
    ? m.atual
      ? html`O mês mais apertado até ${ateQuando(p)} é este: ${nomeMes(m.mes)} termina com ${valor(m.fim)} se nada mudar.`
      : html`${nomeDoMes(m)} é o mês mais apertado até ${ateQuando(p)}: termina com ${valor(m.fim)}. Gastar mais que isso agora deixa ${nomeMes(m.mes)} no vermelho.`
    : m.fim < 0
      ? html`${nomeDoMes(m)} fecha em ${valor(m.fim)}. Para cobrir, é preciso entrar mais dinheiro, cortar gastos ou adiar uma meta.`
      : html`${nomeDoMes(m)} fecha no zero: o que você tem já está comprometido.`}</p>
  <dl class="ini-conta-mes">
    <div><dt>Livre hoje</dt><dd>${valor(p.hoje.livre)}</dd></div>
    ${metas > 0 ? html`<div><dt>Metas, já fora da conta</dt><dd>${valor(metas)}</dd></div>` : ''}
    ${p.reserva > 0 ? html`<div><dt>Reserva pessoal por mês, já fora da conta</dt><dd>${valor(p.reserva)}</dd></div>` : ''}
  </dl>`;
}

function linhaConta(c, p, dentro = false) {
  const cofre = ehCofrinho(c);
  const metas = p.hoje.comprometido.get(c.id) || 0;
  const tipo = TIPOS_CONTA[tipoDaConta(c)];
  return html`
  <li>
    <button type="button" class="ini-conta ${dentro ? 'ini-conta--dentro' : ''}" data-conta="${c.id}">
      ${dentro ? html`<span class="ini-conta__marca ${cofre ? 'cofre' : ''}" aria-hidden="true">${cofre ? icone('dinheiro', 14) : ''}</span>` : selo(bancoValido(c))}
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
      <span class="ini-mes__conta">${fora ? 'Sem entradas lançadas' : html`${m.resultado >= 0 ? 'Sobra' : 'Falta'} ${valor(Math.abs(m.resultado))} no mês`}</span>
      <span class="ini-mes__seta" aria-hidden="true">${icone('seta', 16)}</span>
    </button>
  </li>`;
}

let todosOsMeses = false;

function blocoMeses(p) {
  const visiveis = todosOsMeses ? p.meses : p.meses.slice(1, 4);
  return html`
  <section class="ini-secao" id="mes-a-mes" aria-labelledby="ini-meses-titulo">
    <header class="ini-secao__topo"><h2 id="ini-meses-titulo">${todosOsMeses ? 'Mês a mês' : 'Próximos meses'}</h2>
      <button type="button" class="ini-mais ini-mais--so" data-todos-meses><span class="rot">${todosOsMeses ? 'Ver menos' : 'Ver todos'}</span></button></header>
    <ul class="ini-meses">${visiveis.map((m) => linhaMes(m, p.meses.indexOf(m), p))}</ul>
  </section>`;
}

export function telaInicio(dados, hoje = new Date()) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  return html`
  <section class="inicio">
    <header class="extrato__topo"><h1 class="extrato__titulo">Início</h1></header>
    ${blocoHoje(dados, p)}
    ${blocoSaldos(dados, hoje)}
    ${blocoPodeGastar(p)}
    ${blocoMeses(p)}
  </section>`;
}

// ---------- Folhas ----------

function itemLista(l, sinal) {
  const d = lerDataBR(l.vencimento || '');
  return html`<li><span class="ini-item__data">${d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : ''}</span>
    <span class="ini-item__texto">${l.descricao}${l.fixa ? html` <small>fixa</small>` : ''}${l.cofrinho ? html` <small>cofrinho</small>` : ''}</span>
    <span class="${sinal > 0 ? 'entra' : 'sai'}">${sinal > 0 ? '+' : '−'}${valor(l.valor)}</span></li>`;
}

function detalheMes(m, p) {
  const ant = nomeMes((m.mes + 11) % 12);
  const holerite = m.holerite.map((h) => ({ descricao: h.nome, valor: h.valor }));
  const entradas = [...holerite, ...m.receitas];
  const despesas = m.despesas.filter((x) => !x.reserva && !x.meta).sort((a, b) => (lerDataBR(a.vencimento || '') || 0) - (lerDataBR(b.vencimento || '') || 0));
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${m.atual ? 'Este mês' : 'Projeção'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${nomeDoMes(m)} de ${m.ano}</h2>
  <p class="suave pequeno">${m.fim >= 0 ? `Fica para ${proximoMes(m)}` : `Falta no fim de ${nomeMes(m.mes)}`}</p>
  <div class="folha__valor ${m.fim < 0 ? 'sai' : ''}">${valorGrande(m.fim)}</div>
  ${m.considerado ? html`<p class="ini-explica">${frase(explicarMes(m))}</p>` : html`<p class="ini-explica">Nenhuma entrada lançada para este mês. Preencha o salário no Perfil ou lance as receitas para a conta ficar completa.</p>`}
  <dl class="ini-conta-mes">
    <div><dt>${m.atual ? 'Livre hoje' : `Veio de ${ant}`}</dt><dd>${m.atual ? valor(m.inicio) : comSinal(m.inicio)}</dd></div>
    <div><dt>${m.atual ? 'Ainda entra' : 'Entradas do mês'}</dt><dd>${comSinal(m.entradas)}</dd></div>
    <div><dt>${m.atual ? 'Ainda sai (contas)' : 'Contas do mês'}</dt><dd>${comSinal(-m.saidasContas)}</dd></div>
    ${m.metasMes > 0 ? html`<div><dt>Para metas</dt><dd>${valor(m.metasMes)}</dd></div>` : ''}
    ${m.reservaMes > 0 ? html`<div class="ini-conta-mes__estimativa"><dt>Reserva pessoal <em>estimativa</em><small>${m.reservaDias} ${m.reservaDias === 1 ? 'dia restante' : 'dias restantes'}${m.atual ? '' : ' (mês inteiro)'}</small></dt><dd>${valor(m.reservaMes)}</dd></div>` : ''}
    <div class="ini-conta-mes__total"><dt>${m.fim >= 0 ? `Fica para ${proximoMes(m)}` : 'Falta'}${m.reservaMes > 0 || m.metasMes > 0 ? html`<small>já descontad${m.reservaMes > 0 && m.metasMes > 0 ? 'as a reserva e as metas' : m.reservaMes > 0 ? 'a a reserva estimada' : 'as as metas'}</small>` : ''}</dt><dd class="${m.fim < 0 ? 'sai' : ''}">${valor(m.fim)}</dd></div>
  </dl>
  ${m.reservaMes > 0 ? html`<p class="ini-nota">A reserva pessoal não é uma conta: é o valor guardado para seus gastos do dia a dia (lanche, combustível) até o fim do mês. Você pode gastar mais ou menos; ela só não entra no “pode gastar”.</p>` : ''}
  ${entradas.length ? html`<h3 class="ini-sub">Entradas</h3><ul class="ini-itens">${entradas.map((l) => itemLista(l, 1))}</ul>` : ''}
  ${m.receitasForaDoResumo > 0 ? html`<p class="ini-nota">${valor(m.receitasForaDoResumo)} em receitas lançadas sem “conta no resumo do mês” ficaram fora, porque o holerite do mês já soma o salário. Se alguma for dinheiro extra, marque essa opção nela.</p>` : ''}
  ${despesas.length ? html`<h3 class="ini-sub">Saídas</h3><ul class="ini-itens">${despesas.map((l) => itemLista(l, -1))}</ul>` : ''}
  <div class="folha__acoes"><button type="button" class="botao botao--vidro" data-ver-extrato="${m.ano * 12 + m.mes}">${icone('movimentos', 18)}<span class="rot">Ver ${nomeMes(m.mes)} no extrato</span></button></div>`;
}

function detalheConta(c, p) {
  const cofre = ehCofrinho(c);
  const banco = BANCOS[bancoValido(c)]?.nome || 'Outra conta';
  const metas = p.hoje.comprometido.get(c.id) || 0;
  const quais = p.metas.filter((m) => m.partes.some((x) => x.contaId === c.id && x.valor > 0));
  return html`
  <header class="folha__topo">${selo(bancoValido(c))}<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <p class="suave pequeno ini-folha-banco">${banco} · ${TIPOS_CONTA[tipoDaConta(c)]}</p>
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
    ${logoDoBanco(bancoValido(c)) ? html`<button type="button" class="botao botao--fantasma" data-novo-cofre="${bancoValido(c)}">${icone('mais', 16)}<span class="rot">Criar cofrinho no ${banco}</span></button>` : ''}
  </div>`;
}

function detalheBanco(bancoId, dados, p) {
  const g = contasPorBanco(dados.contas, p.hoje.saldos).find((x) => x.banco === bancoId);
  const nome = BANCOS[bancoId]?.nome || 'Outras contas';
  const todas = g ? [...g.contas, ...g.cofrinhos] : [];
  return html`
  <header class="folha__topo">${selo(bancoId)}<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${nome}</h2>
  <div class="folha__valor">${valorGrande(g?.total || 0)}</div>
  <ul class="ini-lista">${todas.map((c) => linhaConta(c, p, true))}</ul>
  <div class="folha__acoes">
    <button type="button" class="botao botao--vidro" data-novo-cofre="${bancoId}">${icone('mais', 18)}<span class="rot">Novo cofrinho no ${nome}</span></button>
    <button type="button" class="botao botao--fantasma" data-nova-conta-banco="${bancoId}">${icone('mais', 16)}<span class="rot">Outra conta no ${nome}</span></button>
  </div>`;
}

function formConta(c, { banco, cofrinho } = {}) {
  const bancoAtual = c ? bancoValido(c) : banco || BANCOS_ORDEM[0];
  const cofre = c ? ehCofrinho(c) : !!cofrinho;
  const tipo = c ? tipoDaConta(c) : cofre ? 'cofrinho' : 'corrente';
  return html`
  <form class="form-lanc" data-form-conta="${c?.id || ''}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${c ? 'Editar' : cofre ? 'Novo cofrinho' : 'Nova conta'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <div class="campo"><span>Banco</span>
      <div class="ini-bancos-op" role="radiogroup" aria-label="Banco">${BANCOS_ORDEM.map((id) => html`
        <label class="ini-banco-op"><input type="radio" name="banco" value="${id}" ${id === bancoAtual ? 'checked' : ''}>${selo(id)}<small>${BANCOS[id].nome}</small></label>`)}
      </div>
    </div>
    <div class="campo"><span>Tipo</span>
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
    <button type="button" class="botao botao--vidro" data-conta="${c.id}">Voltar</button>
  </div>`;
}

// ---------- Interação ----------

/** Monta o Início em `alvo`. `irParaExtrato()` troca para o extrato (no mês de `estado`). */
export function montarInicio(alvo, dados, { irParaExtrato } = {}) {
  deslocamento = 0;
  const raiz = document.createElement('div');
  raiz.className = 'inicio-raiz';
  alvo.replaceChildren(raiz);
  const hoje = () => new Date();
  const renderizar = () => montar(raiz, telaInicio(dados, hoje()));
  let folha = null;

  const contaComSaldo = (id) => {
    const p = projecaoMensal(dados, hoje(), { meses: 1 });
    const c = dados.contas.find((x) => x.id === id);
    return c && { ...c, saldo: p.hoje.saldos.get(id) ?? 0 };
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

  const abrir = (conteudo, rotulo) => {
    if (folha && document.body.contains(folha.el)) { folha.trocar(conteudo); return; }
    folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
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
    if (form.dataset.formConta !== undefined) {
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
      if (await salvar(() => gravarContas(dados, { docs: [limpar(r.doc)] }), msg)) { folha?.fechar(); renderizar(); } else botao.disabled = false;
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

  async function aoClicarFolha(e, fl) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.conta) abrir(detalheConta(contaComSaldo(d.conta), proj()), 'Conta');
    else if (d.recebeu) receber(d.recebeu);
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

  const receber = (tipo) => abrirRecebimento(dados, { ...mesDosSaldos(hoje()), tipo, aoMudar: renderizar });

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.conta) abrir(detalheConta(contaComSaldo(d.conta), proj()), 'Conta');
    else if (d.banco) abrir(detalheBanco(d.banco, dados, proj()), 'Banco');
    else if (b.hasAttribute('data-nova-conta')) abrir(formConta(null), 'Nova conta');
    else if (d.saldos) { deslocamento += Number(d.saldos); renderizar(); }
    else if (d.saldo) {
      const m = mesDosSaldos(hoje());
      abrir(detalheSaldo(saldosDoMes(dados, m.ano, m.mes).find((s) => s.tipo === d.saldo), m), 'Saldo');
    } else if (d.recebeu) receber(d.recebeu);
    else if (b.hasAttribute('data-gastar')) abrir(detalheGastar(proj()), 'Pode gastar');
    else if (d.mesProj) { const p = proj(); abrir(detalheMes(p.meses[Number(d.mesProj)], p), 'Mês'); }
    else if (b.hasAttribute('data-olho')) { alternarOcultos(); renderizar(); }
    else if (b.hasAttribute('data-todos-meses')) { todosOsMeses = !todosOsMeses; renderizar(); }
  });
  renderizar();
}
