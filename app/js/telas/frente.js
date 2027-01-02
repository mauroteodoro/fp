// "À frente": o saldo livre dia a dia pelos próximos 90 ou 180 dias, o primeiro
// dia em que falta dinheiro e o que dá para ajustar. Conta em motor/caixa.js.
import { html, montar } from '../ui/dom.js';
import { valor, valoresOcultos } from '../ui/valores.js';
import { previsaoDiaria, possoGastar, diasEntre, O_QUE_E } from '../motor/caixa.js';
import { icone } from '../ui/icones.js';
import { nomeMes, nomeMesCurto } from '../motor/datas.js';

const L = 340, A = 190, TOPO = 14, PE = 18, LADO = 46;
const dia = (d) => `${d.getDate()} ${nomeMesCurto(d.getMonth())}`;
/** O mesmo formato da Carteira: a data tem de se reconhecer de uma tela para a outra. */
const diaMes = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const curto = (v) => `${v < 0 ? '−' : ''}R$ ${Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(Math.abs(v))}`;
/** O dia com o ano, quando não é o deste ano. */
const diaAno = (d, hoje) => `${dia(d)}${d.getFullYear() === hoje.getFullYear() ? '' : ` de ${d.getFullYear()}`}`;
/** Linhas da escala em números redondos: de duas a cinco, sempre passando pelo zero. */
function escala(piso, teto) {
  const bruto = (teto - piso || 1) / 4, base = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((k) => k * base).find((v) => v >= bruto);
  const de = Math.floor(piso / passo + 1e-9), ate = Math.ceil(teto / passo - 1e-9);
  return Array.from({ length: ate - de + 1 }, (_, i) => (de + i) * passo);
}
const xDe = (i, n) => LADO + (i / (n - 1)) * (L - LADO - 4);
let ultima = null;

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

export function telaFrente(dados, hoje, prazo) {
  // vai pelo menos até o dia mais apertado do "pode gastar": os dois falam do mesmo dia
  const { quando } = possoGastar(dados, hoje);
  const f = previsaoDiaria(dados, hoje, { dias: Math.max(prazo, diasEntre(hoje, quando) + 1) });
  ultima = f;
  const saldos = f.dias.map((d) => d.saldo);
  const linhas = escala(Math.min(0, ...saldos), Math.max(1, ...saldos));
  const piso = linhas[0], teto = linhas.at(-1);
  const x = (i) => xDe(i, saldos.length);
  const y = (v) => TOPO + ((teto - v) / (teto - piso || 1)) * (A - TOPO - PE);
  // o saldo vale o dia inteiro: a linha anda em degraus
  const linha = saldos.map((v, i) => (i ? `H${x(i).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(0).toFixed(1)} ${y(v).toFixed(1)}`)).join('');
  const meses = f.dias.map((d, i) => [d, i]).filter(([d, i]) => d.data.getDate() === 1 && x(i) < L - 24);
  const n = f.negativo, s = f.sugestao;
  // o dia apertado: o primeiro em que falta; sem falta, o mais baixo
  const aperto = n || f.minimo, px = x(f.dias.indexOf(aperto)), py = y(aperto.saldo);
  const ancora = px > L - 110 ? 'end' : 'start'; // ao lado da guia, nunca por cima dela
  const acima = py > A - PE - 26;
  const reserva = f.dias[1]?.saidas.find((e) => e.reserva);
  const eventos = f.dias.flatMap((d) => [...d.entradas.map((e) => ({ ...e, d, sinal: 1 })), ...d.saidas.filter((e) => !e.reserva).map((e) => ({ ...e, d, sinal: -1 }))]);
  return html`
  <div class="ana-modo ana-modo--prazo" role="group" aria-label="Até quando">${[90, 180].map((v) => html`<button type="button" data-prazo="${v}" aria-pressed="${String(prazo === v)}">${v} dias</button>`)}</div>
  <section class="ana-bloco frente"><h2>Seu dinheiro livre, dia a dia</h2>
    ${n ? html`<p class="frente__alerta" role="status"><b>Falta dinheiro em ${dia(n.data)} de ${n.data.getFullYear()}</b><span>${s.adiar
      ? html`Faltam ${valor(s.falta)}. Adiar ${s.adiar.nome} (${valor(s.adiar.valor)}) para ${dia(s.adiar.para)}, quando entra dinheiro, resolve.`
      : html`Faltam ${valor(s.falta)}. Segure gastos ou antecipe uma entrada até lá.`}</span></p>`
    : html`<p class="frente__ok"><b>Não falta dinheiro até ${diaAno(f.dias.at(-1).data, hoje)}.</b><span>O ponto mais baixo é ${valor(f.minimo.saldo)}, em ${diaAno(f.minimo.data, hoje)}.</span></p>`}
    <p class="suave pequeno">${O_QUE_E.livre} A linha mostra como ele fica em cada dia; o que ainda vai entrar é previsão.</p>
    <p class="frente__dica">Passe o dedo ou o mouse no gráfico para ver cada dia.</p>
    <div class="frente__caixa"><svg class="frente__graf" viewBox="0 0 ${L} ${A}" data-graf role="img" tabindex="0" aria-label="Saldo livre dia a dia pelos próximos ${f.dias.length} dias">
      ${linhas.map((v) => html`<line class="${v === 0 ? 'frente__zero' : 'frente__grade'}" x1="${LADO}" x2="${L}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>${valoresOcultos() && v !== 0 ? '' : html`<text class="frente__eixo" x="${LADO - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v === 0 ? 'zero' : curto(v)}</text>`}`)}
      <path class="frente__linha" d="${linha}"/>
      <g data-aperto><line class="frente__guia" x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${py.toFixed(1)}" y2="${A - PE}"/>
      <circle class="frente__ponto ${n ? 'frente__ponto--falta' : ''}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5"/>
      <text class="frente__marca" x="${(px + (ancora === 'end' ? -8 : 8)).toFixed(1)}" y="${(acima ? py - 10 : py + 16).toFixed(1)}" text-anchor="${ancora}">${dia(aperto.data)}${valoresOcultos() ? '' : ` · ${curto(aperto.saldo)}`}</text></g>
      <line class="frente__mira" data-mira x1="0" x2="0" y1="${TOPO}" y2="${A - PE}" hidden/>
      ${meses.map(([d, i]) => html`<text x="${x(i).toFixed(1)}" y="${A - 4}">${nomeMesCurto(d.data.getMonth())}</text>`)}
    </svg><div class="frente__bolha" data-bolha role="status" hidden></div></div>
  </section>
  <section class="ana-bloco"><h2>O que mexe no saldo</h2>
    <p class="suave pequeno">O saldo de cada linha já é o de depois daquele movimento.${reserva ? html` De um dia para o outro ele também desce ${valor(reserva.valor)}, a sua reserva pessoal.` : ''}</p>
    <ul class="ana-itens frente__itens">${eventos.slice(0, 40).map((e) => html`<li><span><b>${e.nome}</b><small>${e.meta ? 'prazo ' : e.evento ? 'evento, previsto · ' : ''}${diaAno(e.d.data, hoje)} · saldo ${valor(e.depois)}</small></span><span class="frente__v ${e.sinal > 0 ? 'entra' : 'sai'}">${e.sinal > 0 ? '+' : '−'}${valor(e.valor)}</span></li>`)}</ul>
    ${eventos.length ? '' : html`<p class="suave pequeno">Nada lançado para este período.</p>`}</section>`;
}

/** O dedo, o mouse ou as setas no gráfico mostram o dia: data, saldo e o que mexeu nele. */
export function ligarFrente(raiz) {
  const mostrarDia = (g, i) => {
    const n = ultima.dias.length, d = ultima.dias[i], px = xDe(i, n);
    g.dataset.dia = i;
    const mira = g.querySelector('[data-mira]');
    mira.setAttribute('x1', px); mira.setAttribute('x2', px);
    mira.removeAttribute('hidden');
    const bolha = g.parentNode.querySelector('[data-bolha]');
    const fatos = [...d.entradas.map((e) => [e, '+']), ...d.saidas.filter((e) => !e.reserva).map((e) => [e, '−'])];
    montar(bolha, html`<b>${diaAno(d.data, ultima.dias[0].data)}</b><span>${valor(d.saldo)} livres</span>${fatos.slice(0, 3).map(([e, s]) => html`<small>${s} ${valor(e.valor)} ${e.nome}</small>`)}${fatos.length > 3 ? html`<small>e mais ${fatos.length - 3}</small>` : ''}`);
    bolha.hidden = false;
    const caixa = g.parentNode.clientWidth, meio = (px / L) * g.getBoundingClientRect().width;
    bolha.style.left = `${Math.max(0, Math.min(caixa - bolha.offsetWidth, meio + (meio > caixa / 2 ? -bolha.offsetWidth - 10 : 10)))}px`;
  };
  const mostrar = (e) => {
    const g = e.target.closest?.('[data-graf]');
    if (!g || !ultima) return;
    const r = g.getBoundingClientRect(), n = ultima.dias.length;
    const em = (((e.clientX - r.left) / r.width) * L - LADO) / (L - LADO - 4);
    mostrarDia(g, Math.max(0, Math.min(n - 1, Math.round(em * (n - 1)))));
  };
  raiz.addEventListener('pointermove', mostrar);
  raiz.addEventListener('pointerdown', mostrar);
  raiz.addEventListener('pointerout', (e) => {
    const g = e.pointerType === 'mouse' && e.target.closest?.('[data-graf]');
    if (!g || g.contains(e.relatedTarget)) return;
    g.parentNode.querySelector('[data-bolha]').hidden = true;
    g.querySelector('[data-mira]').setAttribute('hidden', '');
  });
  raiz.addEventListener('keydown', (e) => {
    const g = e.target.closest?.('[data-graf]'), passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!g || !ultima || !passo) return;
    e.preventDefault();
    mostrarDia(g, Math.max(0, Math.min(ultima.dias.length - 1, Number(g.dataset.dia ?? -1) + passo)));
  });
}
