// A projeção de cada dinheiro do mês (salário, vale, férias, 13º, bônus): quanto
// entra, quanto somam as despesas que saem dele, pagas ou não, e o que sobra.
// Mostrada no Extrato e no Simulador. Contas em motor/recebimentos.js.
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, valoresOcultos } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { agendaDoMes } from '../motor/agenda.js';
import { saldosDoMes } from '../motor/recebimentos.js';
import { nomeMes, nomeMesCurto, lerDataBR } from '../motor/datas.js';

const falta = (s) => s.saldo < -0.005;
const rotulo = (s) => (valoresOcultos() ? 'Saldo' : falta(s) ? 'Falta cobrir' : 'Sobra');
/** Falta com sinal de menos, como a cor e o texto dizem. */
const comSinal = (n) => valor(valoresOcultos() ? Math.abs(n) : n);
const cor = (s) => (valoresOcultos() ? '' : falta(s) ? 'sai' : 'entra');
/** As despesas do mês já foram todas pagas e o dinheiro já entrou: não é mais previsão. */
const confirmado = (s) => s.aPagar < 0.005 && s.entradas.length > 0 && s.entradas.every((e) => e.recebido);

const mesTodo = (saldo) => html`<p class="proj__mes"><span>O mês todo, como no Calendário</span><b>${!valoresOcultos() && saldo < -0.005 ? '' : !valoresOcultos() ? 'Sobra ' : ''}${comSinal(saldo)}</b></p>`;

/** Os saldos do mês, um por linha. Tocar abre a conta (ver `abrirProjecao`). */
// `noMes`: no Simulador, o mês inteiro (com o vale), o mesmo número do Calendário e do Extrato
export function blocoProjecao(dados, ano, mes, { noMes = false } = {}) {
  const saldos = saldosDoMes(dados, ano, mes);
  if (!saldos.length) return '';
  return html`
  <section class="proj" aria-label="Quanto sobra em ${nomeMes(mes)}">
    <header class="proj__topo"><h2>Quanto sobra em ${nomeMes(mes)}</h2></header>
    <ul>${saldos.map((s) => html`
      <li><button type="button" class="proj__linha" data-projecao="${s.tipo}">
        <span class="proj__texto"><b>${falta(s) && !valoresOcultos() ? `Falta cobrir ${saldos.length > 1 ? `no ${s.nome.toLowerCase()}` : ''}` : s.nome}</b></span>
        <span class="proj__fim"><b class="${cor(s)}">${comSinal(s.saldo)}</b></span>
      </button></li>`)}</ul>
    ${noMes && saldos.length > 1 ? mesTodo(agendaDoMes(dados, ano, mes).totais.saldo) : ''}
  </section>`;
}

/** A conta de um saldo, resumida: recebe, despesas, sobra. */
export const contaDoSaldo = (s) => html`
  <dl class="ini-conta-mes">
    ${s.entradas.map((e) => html`<div><dt>${e.nome}${e.recebido ? '' : html`<small>a receber</small>`}</dt><dd class="entra">+${valor(e.valor)}</dd></div>`)}
    ${Math.abs(s.extras) > 0.005 ? html`<div><dt>Outras entradas</dt><dd>${s.extras < 0 ? '−' : '+'}${valor(Math.abs(s.extras))}</dd></div>` : ''}
    ${s.pago > 0.005 ? html`<div><dt>Despesas já pagas</dt><dd class="sai">−${valor(s.pago)}</dd></div>` : ''}
    <div><dt>Despesas a pagar</dt><dd class="sai">−${valor(s.aPagar)}</dd></div>
    ${s.guardado > 0.005 ? html`<div><dt>Guardado em metas e cofrinhos</dt><dd>−${valor(s.guardado)}</dd></div>` : ''}
    <div class="ini-conta-mes__total"><dt>${rotulo(s)}${confirmado(s) ? '' : html`<small>projeção</small>`}</dt><dd class="${cor(s)}">${comSinal(s.saldo)}</dd></div>
  </dl>`;

export function abrirProjecao(dados, { ano, mes, tipo, sobre = false }) {
  const s = saldosDoMes(dados, ano, mes).find((x) => x.tipo === tipo);
  if (!s) return;
  abrirFolha(html`
    ${topoFolha(`${s.nome} de ${nomeMes(mes)}`)}
    <p class="suave pequeno">${rotulo(s)}${s.data ? ` · cai ${s.data.getDate()} ${nomeMesCurto(s.data.getMonth())}` : ''}</p>
    <div class="folha__valor ${cor(s)}">${valorGrande(valoresOcultos() ? Math.abs(s.saldo) : s.saldo)}</div>
    ${contaDoSaldo(s)}
    ${s.itens.length ? html`<h3 class="ini-sub">O que sai daqui</h3><ul class="ini-itens">${s.itens.map((l) => {
      const d = lerDataBR(l.vencimento || '');
      return html`<li><span class="ini-item__data">${d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : ''}</span>
        <span class="ini-item__texto">${l.descricao}${l.pago ? html` <small>${l.receita ? 'recebido' : 'pago'}</small>` : ''}</span>
        <span class="${l.receita ? 'entra' : 'sai'}">${l.receita ? '+' : '−'}${valor(l.valor)}</span></li>`;
    })}</ul>` : html`<p class="ini-nota">Nenhuma despesa lançada para este dinheiro. Conforme você lança, a sobra se ajusta.</p>`}
    <p class="ini-nota">${icone('ajuda', 14)} É uma projeção: ela se confirma quando você recebe e paga o que está na lista.</p>`, { rotulo: s.nome, sobre });
}
