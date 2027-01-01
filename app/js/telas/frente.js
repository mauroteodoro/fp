// "À frente": o saldo livre dia a dia pelos próximos 90 ou 180 dias, o primeiro
// dia em que falta dinheiro e o que dá para ajustar. Conta em motor/caixa.js.
import { html } from '../ui/dom.js';
import { valor, valoresOcultos } from '../ui/valores.js';
import { previsaoDiaria, possoGastar, O_QUE_E } from '../motor/caixa.js';
import { icone } from '../ui/icones.js';
import { nomeMes, nomeMesCurto } from '../motor/datas.js';
import { formatarMoeda } from '../motor/dinheiro.js';

const L = 340, A = 170, TOPO = 8, PE = 18;
const dia = (d) => `${d.getDate()} ${nomeMesCurto(d.getMonth())}`;
/** O mesmo formato da Carteira: a data tem de se reconhecer de uma tela para a outra. */
const diaMes = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const curto = (v) => `R$ ${Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(v)}`;
let ultima = null;

/** O mesmo "pode gastar" da Carteira (motor/caixa.js), com o mesmo prazo. Fora do À frente, uma linha que leva até ele. */
export function faixaPodeGastar(dados, hoje, { curta = false } = {}) {
  const g = possoGastar(dados, hoje);
  const rotulo = g.falta > 0 ? 'Falta' : 'Pode gastar', quanto = valor(g.falta > 0 ? g.falta : g.valor);
  const prazo = g.falta > 0 ? html`em ${diaMes(g.quando)}` : html`até ${diaMes(g.ate)}, ${valor(g.porDia)} por dia`;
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

export function telaFrente(dados, hoje, prazo) {
  const f = previsaoDiaria(dados, hoje, { dias: prazo });
  ultima = f;
  const saldos = f.dias.map((d) => d.saldo);
  const teto = Math.max(0, ...saldos), piso = Math.min(0, ...saldos);
  const x = (i) => (i / (saldos.length - 1)) * L;
  const y = (v) => TOPO + ((teto - v) / (teto - piso || 1)) * (A - TOPO - PE);
  // o saldo vale o dia inteiro: a linha anda em degraus
  const linha = saldos.map((v, i) => (i ? `H${x(i).toFixed(1)}V${y(v).toFixed(1)}` : `M0 ${y(v).toFixed(1)}`)).join('');
  const meses = f.dias.map((d, i) => [d, i]).filter(([d, i]) => d.data.getDate() === 1 && x(i) < L - 24);
  const n = f.negativo, s = f.sugestao;
  const eventos = f.dias.flatMap((d) => [...d.entradas.map((e) => ({ ...e, d, sinal: 1 })), ...d.saidas.filter((e) => !e.reserva).map((e) => ({ ...e, d, sinal: -1 }))]);
  return html`
  <div class="ana-modo ana-modo--prazo" role="group" aria-label="Até quando">${[90, 180].map((v) => html`<button type="button" data-prazo="${v}" aria-pressed="${String(prazo === v)}">${v} dias</button>`)}</div>
  <section class="ana-bloco frente"><h2>Seu dinheiro livre, dia a dia</h2>
    ${n ? html`<p class="frente__alerta" role="status"><b>Falta dinheiro em ${dia(n.data)}</b><span>${s.adiar
      ? html`Faltam ${valor(s.falta)}. Adiar ${s.adiar.nome} (${valor(s.adiar.valor)}) para ${dia(s.adiar.para)}, quando entra dinheiro, resolve.`
      : html`Faltam ${valor(s.falta)}. Segure gastos ou antecipe uma entrada até lá.`}</span></p>`
    : html`<p class="frente__ok"><b>Não falta dinheiro nestes ${prazo} dias.</b><span>O ponto mais baixo é ${valor(f.minimo.saldo)}, em ${dia(f.minimo.data)}.</span></p>`}
    <p class="suave pequeno">${O_QUE_E.livre} A linha mostra como ele fica em cada dia; o que ainda vai entrar é previsão.</p>
    <p class="frente__dica" data-dica aria-live="polite">Hoje: ${valor(saldos[0])} livres</p>
    <svg class="frente__graf" viewBox="0 0 ${L} ${A}" data-graf role="img" tabindex="0" aria-label="Saldo livre dia a dia pelos próximos ${prazo} dias">
      <line class="frente__zero" x1="0" x2="${L}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>
      <path class="frente__linha" d="${linha}"/>
      ${n ? html`<circle class="frente__ponto" cx="${x(f.dias.indexOf(n)).toFixed(1)}" cy="${y(n.saldo).toFixed(1)}" r="4.5"/>` : ''}
      <line class="frente__mira" data-mira x1="0" x2="0" y1="${TOPO}" y2="${A - PE}" hidden/>
      ${valoresOcultos() ? '' : html`<text x="0" y="${(y(teto) - 2).toFixed(1)}">${curto(teto)}</text><text x="${L}" y="${(y(0) - 3).toFixed(1)}" text-anchor="end">zero</text>`}
      ${meses.map(([d, i]) => html`<text x="${x(i).toFixed(1)}" y="${A - 4}">${nomeMesCurto(d.data.getMonth())}</text>`)}
    </svg>
  </section>
  <section class="ana-bloco"><h2>O que mexe no saldo</h2>
    <ul class="ana-itens frente__itens">${eventos.slice(0, 40).map((e) => html`<li><span><b>${e.nome}</b><small>${dia(e.d.data)} · saldo ${valor(e.d.saldo)}</small></span><span class="frente__v ${e.sinal > 0 ? 'entra' : 'sai'}">${e.sinal > 0 ? '+' : '−'}${valor(e.valor)}</span></li>`)}</ul>
    ${eventos.length ? '' : html`<p class="suave pequeno">Nada lançado para este período.</p>`}</section>`;
}

/** O dedo ou o mouse no gráfico mostra o saldo daquele dia. */
export function ligarFrente(raiz) {
  const mostrar = (e) => {
    const g = e.target.closest?.('[data-graf]');
    if (!g || !ultima) return;
    const r = g.getBoundingClientRect();
    const i = Math.max(0, Math.min(ultima.dias.length - 1, Math.round(((e.clientX - r.left) / r.width) * (ultima.dias.length - 1))));
    const d = ultima.dias[i];
    const mira = g.querySelector('[data-mira]');
    mira.setAttribute('x1', (i / (ultima.dias.length - 1)) * L);
    mira.setAttribute('x2', (i / (ultima.dias.length - 1)) * L);
    mira.removeAttribute('hidden');
    raiz.querySelector('[data-dica]').textContent = `${dia(d.data)}: ${valoresOcultos() ? '••' : formatarMoeda(d.saldo)} livres`;
  };
  raiz.addEventListener('pointermove', mostrar);
  raiz.addEventListener('pointerdown', mostrar);
}
