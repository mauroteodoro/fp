// Início (Fase 1): a fotografia do mês. Saldo real nas contas, previsão para o
// fim do mês, ritmo de gastos, envelopes Salário e Vale, o que vence nos
// próximos dias, orçamentos e contas. Tudo calculado pelo motor, só leitura.
import { html } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valorGrande, valor } from '../ui/valores.js';
import { estado } from '../ui/estado.js';
import { seletorMes } from '../ui/seletor-mes.js';
import { saldoDaConta, saldoTotal, estaPagoNoMes } from '../motor/saldos.js';
import {
  resumoDoMes, previsaoFimDoMes, ritmoDoMes, gastoPorDia, statusOrcamentos,
  agendaDePagamentos, proximasRendas, lancamentosDoMes, saldosNoFimDoMes,
} from '../motor/mes.js';
import { diasNoMes, nomeMes, nomeMesCurto, lerDataBR } from '../motor/datas.js';
import { paraNumero } from '../motor/dinheiro.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (n) => `${Math.round(n)}%`;
const limitar = (n) => Math.max(0, Math.min(100, n));

function seloConta(conta) {
  const id = conta.banco || (conta.id === 'c_padrao' ? 'carteira' : 'outros');
  const src = logoDoBanco(id);
  return src
    ? html`<span class="selo"><img src="${src}" alt="" loading="lazy"></span>`
    : html`<span class="selo selo--icone">${icone(BANCOS[id]?.icone || 'carteira', 18)}</span>`;
}

/** "hoje", "amanhã", "seg, 15" */
function quando(data, hoje) {
  const dias = Math.round((data - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 864e5);
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  if (dias < 0) return `${data.getDate()} ${nomeMesCurto(data.getMonth())}`;
  return `${DIAS_SEMANA[data.getDay()]}, ${data.getDate()}`;
}

function emDias(data, hoje) {
  const dias = Math.round((data - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 864e5);
  return dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`;
}

const nomeLanc = (l) => {
  const parcela = l.totalParcelas ? ` ${l.parcelaAtual}/${l.totalParcelas}` : '';
  return `${l.descricao || 'Sem descrição'}${parcela}`;
};

// ---------- Blocos ----------

function hero({ total, contas, previsto, ehMesAtual, passado, resumo, renda }) {
  const nContas = `${contas.length} ${contas.length === 1 ? 'conta' : 'contas'}`;
  const titulo = ehMesAtual ? `Saldo hoje em ${nContas}`
    : passado ? `Saldo no fim de ${nomeMes(estado.mes)} em ${nContas}`
      : `Saldo previsto no fim de ${nomeMes(estado.mes)} em ${nContas}`;
  const rodape = ehMesAtual
    ? html`<span>Previsto para o fim do mês</span><b>${valor(previsto)}</b>`
    : html`<span>Saldo hoje</span><b>${valor(total)}</b>`;
  return html`
  <div class="hero com-padrao">
    <div class="hero__topo"><span>${titulo}</span></div>
    <div class="hero__valor">${valorGrande(ehMesAtual ? total : previsto, { contar: true })}</div>
    <div class="hero__previsao">${rodape}</div>
    <div class="hero__pilulas">
      <span class="pilula pilula--clara">${icone('bussola', 16)}<span class="rot">Sobra do mês</span> <b>${valor(resumo.total)}</b></span>
      ${renda.proxima ? html`<span class="pilula pilula--clara">${icone('entrada', 16)}<span class="rot">${renda.proxima.tipo} ${emDias(renda.proxima.data, renda.hoje)}</span></span>` : ''}
    </div>
    <div class="atalhos">
      <button type="button" class="atalho" data-novo="saida"><span>${icone('mais', 22)}</span>Lançar</button>
      <button type="button" class="atalho" data-novo="transferencia"><span>${icone('transferir', 22)}</span>Transferir</button>
      <a class="atalho" href="#/movimentos" data-filtro-mov="apagar"><span>${icone('pagar', 22)}</span>Pagar</a>
      <button type="button" class="atalho" data-novo="saida" data-com-arquivo><span>${icone('camera', 22)}</span>Comprovante</button>
    </div>
  </div>`;
}

const ESTADOS = {
  'no-rumo': { rotulo: 'No rumo', classe: 'ok' },
  atencao: { rotulo: 'Atenção', classe: 'atencao' },
  acima: { rotulo: 'Acima do ritmo', classe: 'perigo' },
  'sem-renda': { rotulo: 'Sem renda no mês', classe: 'neutro' },
};

function cartaoRitmo({ resumo, hoje, ehMesAtual, lancamentos }) {
  const total = diasNoMes(estado.ano, estado.mes);
  const passado = new Date(estado.ano, estado.mes, 1) < new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const diaAtual = ehMesAtual ? hoje.getDate() : passado ? total : 0;
  const renda = resumo.regime === 'PJ'
    ? resumo.salario.base
    : resumo.salario.base + resumo.salario.receita + resumo.vale.base + resumo.vale.receita;
  const r = ritmoDoMes(resumo.despesasDoMes, renda, diaAtual, total);
  const est = ESTADOS[r.estado];
  const barras = gastoPorDia(lancamentos, estado.ano, estado.mes);
  const maior = Math.max(...barras, 1);
  const frase = r.estado === 'sem-renda'
    ? html`Sem holerite ou renda para ${nomeMes(estado.mes)}. Configure em Planejar para acompanhar o ritmo.`
    : html`Você comprometeu <b>${pct(r.pctGasto)}</b> da renda do mês${ehMesAtual ? html` e o mês está em <b>${pct(r.pctMes)}</b>` : ''}.`;
  return html`
  <article class="vidro cartao ritmo ritmo--${est.classe}">
    <header class="cartao__topo">
      <span class="cartao__titulo">${icone('bussola', 18)}<span class="rot">Ritmo do mês</span></span>
      <span class="etiqueta etiqueta--${est.classe}">${est.rotulo}</span>
    </header>
    <p class="ritmo__frase">${frase}</p>
    <div class="trilho" style="--p:${limitar(r.pctGasto)}%">
      <i></i>${ehMesAtual ? html`<b class="trilho__marca" style="left:${limitar(r.pctMes)}%" title="Hoje"></b>` : ''}
    </div>
    <div class="ritmo__dias" aria-hidden="true">
      ${barras.map((v, i) => html`<i class="${i + 1 === diaAtual ? 'hoje' : i + 1 > diaAtual ? 'futuro' : ''}" style="--h:${v > 0 ? Math.max(8, (v / maior) * 100) : 3}%"></i>`)}
    </div>
    <footer class="ritmo__rodape suave pequeno">
      <span>Gastos do mês <b class="claro">${valor(resumo.despesasDoMes)}</b></span>
      <span>Renda <b class="claro">${valor(renda)}</b></span>
    </footer>
  </article>`;
}

function envelope(nome, env, icn) {
  const entrou = env.base + (env.receita || 0) + Math.max(0, env.ajuste || 0);
  const usado = entrou > 0 ? limitar((env.gasto / entrou) * 100) : 0;
  const negativo = env.saldo < 0;
  return html`
  <article class="vidro cartao envelope ${negativo ? 'envelope--negativo' : ''}">
    <span class="cartao__titulo">${icone(icn, 18)}<span class="rot">${nome}</span></span>
    <div class="envelope__valor">${valorGrande(env.saldo)}</div>
    <div class="barra-fina"><i style="width:${usado}%"></i></div>
    <div class="envelope__rodape suave pequeno">
      <span>Gasto ${valor(env.gasto)}</span><span>de ${valor(entrou)}</span>
    </div>
  </article>`;
}

function envelopes(resumo) {
  if (resumo.regime === 'PJ') {
    return html`<div class="envelopes envelopes--um">${envelope('Caixa do mês', { base: resumo.salario.base, gasto: resumo.salario.gasto, saldo: resumo.total }, 'carteira')}</div>`;
  }
  const semVale = resumo.vale.base === 0 && resumo.vale.gasto === 0 && resumo.vale.receita === 0;
  return html`
  <div class="envelopes ${semVale ? 'envelopes--um' : ''}">
    ${envelope('Salário', resumo.salario, 'dinheiro')}
    ${semVale ? '' : envelope('Vale', resumo.vale, 'calendario')}
  </div>
  ${resumo.temHolerite ? '' : html`<p class="suave pequeno aviso-leve">${icone('alerta', 16)} Sem holerite salvo para ${nomeMes(estado.mes)}: os envelopes mostram só os lançamentos.</p>`}`;
}

function linhaAgenda(l, hoje, atrasado) {
  // Leva ao mesmo lançamento em Movimentos (no mês dele), já aberto.
  return html`
  <li class="linha-mov linha-mov--toque">
    <a class="linha-mov__abrir" href="#/movimentos" data-ir-mov="${l.id}" data-ano="${l._data.getFullYear()}" data-mes-mov="${l._data.getMonth()}" aria-label="Abrir ${nomeLanc(l)} em Movimentos">
    <span class="linha-mov__ic ${l._receita ? 'entra' : atrasado ? 'atrasado' : 'sai'}">${icone(l._receita ? 'entrada' : atrasado ? 'alerta' : 'saida', 18)}</span>
    <span class="linha-mov__texto"><b>${nomeLanc(l)}</b><small>${atrasado ? html`<em class="perigo">Venceu ${quando(l._data, hoje)}</em>` : maiuscula(quando(l._data, hoje))}${l.categoria ? ` · ${l.categoria}` : ''}</small></span>
    <span class="linha-mov__valor ${l._receita ? 'entra' : ''}">${l._receita ? '+' : '−'}${valor(Math.abs(l._valor))}</span>
    <span class="linha-mov__ir">${icone('seta', 16)}</span>
    </a>
  </li>`;
}

function proximosDias({ agenda, rendas, hoje }) {
  const rendasNaJanela = rendas.filter((e) => e.valor > 0 && (e.data - hoje) / 864e5 <= 7);
  const vazio = !agenda.atrasados.length && !agenda.proximos.length && !rendasNaJanela.length;
  const aPagar = [...agenda.atrasados, ...agenda.proximos].filter((l) => !l._receita).reduce((s, l) => s + l._valor, 0);
  return html`
  <article class="vidro cartao">
    <header class="cartao__topo">
      <span class="cartao__titulo">${icone('calendario', 18)}<span class="rot">Próximos 7 dias</span></span>
      ${aPagar > 0 ? html`<span class="suave pequeno">A pagar ${valor(aPagar)}</span>` : ''}
    </header>
    ${vazio ? html`<p class="suave vazio-curto">Nada vencendo nos próximos dias.</p>` : html`
    <ul class="lista-mov">
      ${agenda.atrasados.map((l) => linhaAgenda(l, hoje, true))}
      ${rendasNaJanela.map((e) => html`
        <li class="linha-mov linha-mov--toque">
          <a class="linha-mov__abrir" href="#/planejar" aria-label="Ver holerite no Planejar">
          <span class="linha-mov__ic entra">${icone('entrada', 18)}</span>
          <span class="linha-mov__texto"><b>${e.tipo}</b><small>${maiuscula(quando(e.data, hoje))} · previsto pelo holerite</small></span>
          <span class="linha-mov__valor entra">+${valor(e.valor)}</span>
          <span class="linha-mov__ir">${icone('seta', 16)}</span>
          </a>
        </li>`)}
      ${agenda.proximos.map((l) => linhaAgenda(l, hoje, false))}
    </ul>`}
  </article>`;
}

function orcamentos(dados, lancamentos) {
  const st = statusOrcamentos(dados.orcamentos, lancamentos, estado.ano, estado.mes);
  const nivel = (p) => (p >= 100 ? 'perigo' : p >= 80 ? 'atencao' : 'ok');
  return html`
  <article class="vidro cartao">
    <header class="cartao__topo">
      <span class="cartao__titulo">${icone('alvo', 18)}<span class="rot">Orçamentos</span></span>
      ${st.tetoTotal ? html`<span class="suave pequeno">${valor(st.totalGasto)} de ${valor(st.tetoTotal)}</span>` : ''}
    </header>
    ${st.itens.length ? html`
    <ul class="orcamentos">
      ${st.itens.slice(0, 5).map((o) => html`
        <li>
          <div class="orcamentos__linha"><span>${o.cat}</span><span class="suave">${valor(o.gasto)} <small>/ ${valor(o.teto)}</small></span></div>
          <div class="barra-fina barra-fina--${nivel(o.pct)}"><i style="width:${limitar(o.pct)}%"></i></div>
        </li>`)}
    </ul>` : html`<p class="suave vazio-curto">Nenhum orçamento definido. <a class="link" href="#/planejar">Criar no Planejar</a></p>`}
  </article>`;
}

function ultimosMovimentos(lancamentos) {
  const doMes = lancamentosDoMes(lancamentos, estado.ano, estado.mes)
    .filter((l) => !l.isAjuste && estaPagoNoMes(l, estado.ano, estado.mes))
    .map((l) => ({ ...l, _data: lerDataBR(l.vencimento) || new Date(0), _valor: paraNumero(l.valor), _receita: l.tipo === 'Receita' || l.natureza === 'Receita' }))
    .sort((a, b) => b._data - a._data || String(b.id).localeCompare(String(a.id)))
    .slice(0, 6);
  return html`
  <article class="vidro cartao">
    <header class="cartao__topo">
      <span class="cartao__titulo">${icone('movimentos', 18)}<span class="rot">Últimos movimentos</span></span>
      <a class="suave pequeno" href="#/movimentos">Ver todos</a>
    </header>
    ${doMes.length ? html`
    <ul class="lista-mov">
      ${doMes.map((l) => html`
        <li class="linha-mov">
          <span class="linha-mov__ic ${l.isTransferencia && !l.isTerceiro ? 'neutro' : l._receita ? 'entra' : 'sai'}">${icone(l.isTransferencia && !l.isTerceiro ? 'transferir' : l._receita ? 'entrada' : 'saida', 18)}</span>
          <span class="linha-mov__texto"><b>${nomeLanc(l)}${l._anexos?.length ? html` <span class="clipe" title="Tem comprovante">${icone('clipe', 14)}</span>` : ''}</b><small>${l._data.getTime() ? `${l._data.getDate()} ${nomeMesCurto(l._data.getMonth())}` : ''}${l.categoria ? ` · ${l.categoria}` : ''}</small></span>
          <span class="linha-mov__valor ${l._receita ? 'entra' : ''}">${l._receita ? '+' : '−'}${valor(Math.abs(l._valor))}</span>
        </li>`)}
    </ul>` : html`<p class="suave vazio-curto">Nenhum movimento pago neste mês ainda.</p>`}
  </article>`;
}

function carteira(contas, ehMesAtual, passado) {
  const quando = ehMesAtual ? '' : `${passado ? 'fim de' : 'previsto em'} ${nomeMesCurto(estado.mes)}${estado.ano !== new Date().getFullYear() ? `/${String(estado.ano).slice(2)}` : ''}`;
  return html`
  <section>
    <div class="secao"><h2>Carteira${quando ? html` <small class="suave">· ${quando}</small>` : ''}</h2><a href="#/carteira">Ver contas</a></div>
    <div class="grade-contas">
      ${contas.map((c) => html`
        <div class="vidro conta">
          ${seloConta(c)}
          <small>${c.nome}</small>
          <b class="${c.saldo < 0 ? 'perigo' : ''}">${valor(c.saldo)}</b>
        </div>`)}
    </div>
  </section>`;
}

// ---------- Tela ----------

export function telaInicio(dados, hoje = new Date()) {
  const { lancamentos } = dados;
  const ehMesAtual = estado.ano === hoje.getFullYear() && estado.mes === hoje.getMonth();
  const passado = new Date(estado.ano, estado.mes, 1) < new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const total = saldoTotal(dados.contas, lancamentos);
  // Mês atual: saldo de hoje. Outros meses: como cada conta fica no fim dele.
  const fim = ehMesAtual ? null : saldosNoFimDoMes(dados.contas, lancamentos, estado.ano, estado.mes, hoje);
  const contas = dados.contas.map((c) => ({ ...c, saldo: fim ? fim.contas.find((x) => x.id === c.id).saldo : saldoDaConta(c, lancamentos) }));
  const resumo = resumoDoMes(dados, estado.ano, estado.mes);
  const previsto = fim ? fim.total : previsaoFimDoMes(total, lancamentos, hoje.getFullYear(), hoje.getMonth());
  const rendas = proximasRendas(dados, hoje, 3);
  const agenda = agendaDePagamentos(lancamentos, hoje, 7);

  return html`
  <section class="tela tela--inicio">
    ${seletorMes(hoje)}
    <div class="inicio-grade">
      <div class="inicio-col">
        ${hero({ total, contas, previsto, ehMesAtual, passado, resumo, renda: { proxima: rendas.find((e) => e.valor > 0), hoje } })}
        ${cartaoRitmo({ resumo, hoje, ehMesAtual, lancamentos })}
        ${envelopes(resumo)}
        ${proximosDias({ agenda, rendas, hoje })}
      </div>
      <div class="inicio-col">
        ${carteira(contas, ehMesAtual, passado)}
        ${orcamentos(dados, lancamentos)}
        ${ultimosMovimentos(lancamentos)}
      </div>
    </div>
  </section>`;
}
