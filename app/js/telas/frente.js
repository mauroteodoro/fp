// "À frente": o dia mais apertado de cada mês, quanto sobra ou falta nele e o que
// entra e sai até lá. Conta em motor/caixa.js.
import { html } from '../ui/dom.js';
import { valor } from '../ui/valores.js';
import { possoGastar, apertoPorMes, O_QUE_E } from '../motor/caixa.js';
import { icone } from '../ui/icones.js';
import { nomeMes, nomeMesCurto } from '../motor/datas.js';

const dia = (d) => `${d.getDate()} ${nomeMesCurto(d.getMonth())}`;
/** O mesmo formato da Carteira: a data tem de se reconhecer de uma tela para a outra. */
const diaMes = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const Mes = (m) => nomeMes(m).charAt(0).toUpperCase() + nomeMes(m).slice(1);
const falta = (v) => v < -0.005;
const quanto = (v) => html`${falta(v) ? 'Faltam' : 'Sobram'} ${valor(Math.abs(v))}`;

/** O mesmo "pode gastar" da Carteira (motor/caixa.js), com o mesmo prazo. Fora do À frente, uma linha que leva até ele. */
export function faixaPodeGastar(dados, hoje, { curta = false } = {}) {
  const g = possoGastar(dados, hoje);
  const rotulo = g.falta > 0 ? 'Vai faltar' : 'Pode gastar', quanto = valor(g.falta > 0 ? -g.falta : g.valor);
  const prazo = g.falta > 0 ? html`para pagar tudo até ${diaMes(g.quando)}/${g.quando.getFullYear()}` : html`até ${diaMes(g.ate)}, ${valor(g.porDia)} por dia`;
  if (curta) return html`<button type="button" class="ana-gastar-linha" data-modo="frente" data-pode-gastar><span>${rotulo}</span><b class="${g.falta > 0 ? 'sai' : ''}">${quanto}</b><small>${prazo}</small>${icone('seta', 16)}</button>`;
  const mes = g.previsao.projecao.meses[0];
  return html`<section class="ana-bloco ana-gastar" data-pode-gastar>
    <h2>${rotulo}</h2>
    <p class="ana-gastar__valor ${g.falta > 0 ? 'sai' : ''}">${quanto}</p>
    <p class="ana-gastar__prazo">${prazo}${g.entraDinheiro ? ', quando deve entrar dinheiro (previsão)' : ''}. ${g.falta > 0 ? '' : html`O dia mais apertado é ${diaMes(g.quando)}.`}</p>
    <dl class="ini-conta-mes">
      <div><dt>Livre hoje</dt><dd>${valor(g.livre)}</dd></div>
      ${g.totalEntradas > 0 ? html`<div><dt>Deve entrar até ${diaMes(g.quando)} (previsão)</dt><dd>+ ${valor(g.totalEntradas)}</dd></div>` : ''}
      <div><dt>Contas e faturas até ${diaMes(g.quando)}</dt><dd>− ${valor(g.totalSaidas)}</dd></div>
      <div class="ini-conta-mes__total"><dt>${rotulo}</dt><dd>${valor(g.falta > 0 ? -g.falta : g.valor)}</dd></div>
    </dl>
    <p class="suave pequeno">${O_QUE_E.livre} ${O_QUE_E.gastar}</p>
    ${mes ? html`<p class="suave pequeno"><b>Por que a sobra do mês é outra?</b> Em ${nomeMes(mes.mes)}, daqui até o fim do mês, ainda entram ${valor(mes.receitas.concat(mes.holerite).reduce((s, x) => s + x.valor, 0))} e saem ${valor(mes.despesas.reduce((s, x) => s + x.valor, 0))}. A sobra do mês olha só isso. O "pode gastar" conta também com o dinheiro que você já tinha.</p>` : ''}
  </section>`;
}

/** O que entra e sai num mês, na ordem, com o dia mais apertado marcado no lugar dele. */
function movimentos(m) {
  const reserva = m.dias.at(-1).saidas.find((e) => e.reserva);
  const linha = (d, e, sinal) => html`<li><span><b>${e.nome}</b><small>${e.meta ? 'prazo ' : e.evento ? 'evento, previsto · ' : ''}${e.venceu ? `atrasada, venceu ${dia(e.venceu)}` : dia(d.data)} · saldo ${valor(e.depois)}</small></span><span class="frente__v ${sinal > 0 ? 'entra' : 'sai'}">${sinal > 0 ? '+' : '−'}${valor(e.valor)}</span></li>`;
  return html`<ul class="ana-itens frente__itens">${m.dias.map((d) => html`${d.entradas.map((e) => linha(d, e, 1))}${d.saidas.filter((e) => !e.reserva).map((e) => linha(d, e, -1))}${d === m.aperto ? html`<li class="frente__aperto"><span><b>Dia mais apertado</b><small>${dia(d.data)}</small></span><span class="frente__v ${falta(d.saldo) ? 'sai' : ''}">${quanto(d.saldo)}</span></li>` : ''}`)}</ul>
    ${reserva ? html`<p class="suave pequeno">Além disso, saem ${valor(reserva.valor)} por dia da sua reserva pessoal.</p>` : ''}`;
}

export function telaFrente(dados, hoje) {
  const g = possoGastar(dados, hoje), meses = apertoPorMes(g);
  const ruim = meses.find((m) => falta(m.aperto.saldo)), pior = meses.reduce((a, m) => (m.aperto.saldo < a.aperto.saldo ? m : a));
  const s = g.previsao.sugestao;
  // adiar uma conta só vale como saída quando cobre o mesmo valor que a tela diz que falta
  const adiar = ruim && s?.adiar && Math.abs(s.falta + ruim.aperto.saldo) < 0.005 ? s.adiar : null;
  const piso = Math.min(0, ...meses.map((m) => m.aperto.saldo)), faixa = Math.max(0, ...meses.map((m) => m.aperto.saldo)) - piso || 1;
  const em = (v) => ((v - piso) / faixa) * 100;
  const aberto = ruim || pior;
  return html`
  <section class="ana-bloco frente"><h2>O dia mais apertado de cada mês</h2>
    ${ruim ? html`<p class="frente__alerta" role="status"><b>Vai faltar dinheiro em ${nomeMes(ruim.mes)}</b><span>No dia ${ruim.aperto.data.getDate()}, faltam ${valor(-ruim.aperto.saldo)}.${adiar
      ? html` Adiar ${adiar.nome} (${valor(adiar.valor)}) para ${dia(adiar.para)}, quando entra dinheiro, cobre essa falta.`
      : html`${ruim.entra ? ` Só volta a entrar dinheiro em ${dia(ruim.entra)}.` : ''} Segure gastos ou antecipe uma entrada até lá.`}</span></p>`
    : html`<p class="frente__ok"><b>Não falta dinheiro até ${diaMes(meses.at(-1).dias.at(-1).data)}</b><span>No dia mais apertado, ${dia(pior.aperto.data)}, ainda sobram ${valor(pior.aperto.saldo)}.</span></p>`}
    <p class="suave pequeno">É o dia em que você fica com menos dinheiro livre. O que falta em um mês passa para o seguinte. Toque no mês para ver o que entra e o que sai.</p>
    <div class="frente__meses" data-meses>${meses.map((m) => {
      const v = m.aperto.saldo, de = em(Math.min(0, v)), ate = em(Math.max(0, v));
      return html`<details name="frente" class="frente__mes" ${m === aberto ? 'open' : ''}><summary>
        <span class="frente__nome"><b>${Mes(m.mes)}${m.ano === hoje.getFullYear() ? '' : ` de ${m.ano}`}</b><small>dia ${m.aperto.data.getDate()}</small></span>
        <span class="frente__quanto ${falta(v) ? 'sai' : ''}">${quanto(v)}</span>${icone('seta', 16)}
        <span class="frente__trilho" aria-hidden="true"><i class="${falta(v) ? 'falta' : ''}" style="left:${de.toFixed(1)}%;width:${(ate - de).toFixed(1)}%"></i><u style="left:${em(0).toFixed(1)}%"></u></span>
      </summary>${movimentos(m)}</details>`;
    })}</div>
    ${meses.length === 1 ? html`<p class="suave pequeno">Lance o que você ainda vai receber para ver os próximos meses.</p>` : ''}
  </section>`;
}
