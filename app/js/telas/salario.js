// Simulador (até dez/2026, "Salário"): projeta ganhos e descontos de cada mês. Três abas: o mês (o que cai na conta
// e o recibo), o 13º do ano e o ano mês a mês. Todo mês já vem calculado com o
// Perfil e entra sozinho no Início e no Extrato; o que a pessoa muda num mês é
// gravado na hora, só naquele mês ou dele em diante. Tocar numa linha mostra a
// conta dela e deixa trocar o valor. Contas em motor/holerite.js, decimo.js e
// explicacoes.js.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { ligarPaginas } from '../ui/paginar.js';
import { dobra } from '../ui/dobra.js';
import { estado, simulador, mudarMes, voltarParaHoje } from '../ui/estado.js';
import { campoMoeda, campoNumero, campoTexto, campoLista, campoSegmento, interruptor, folhaForm, topoFolha, passosDaConta, formatarDigitacao, nHoras } from '../ui/campos.js';
import { calcularFolha, entradaDoMes, salvarProjecao, zerarProjecao, salvarDecimo, recalcularSalvos, feriasNoAno, QTD_DESCONTOS } from '../motor/holerite.js';
import { explicarLinha } from '../motor/explicacoes.js';
import { limparParametros, mediaDoAno, mediaDasFerias } from '../motor/decimo.js';
import { recebeVariado, trabalhavaEm, admissaoDe, avosPelaAdmissao, aplicarEmDiante, descontosDoPerfil, comDesconto, chaveISO, faixasExtra, ganhaComissao, ehHorista, TIPOS_DESCONTO, FRETADO_MAXIMO } from '../motor/trabalho.js';
import { mesesDoAno } from '../motor/ano.js';
import { dadosEm, fasesDe, indiceDoMes, inicioDaAtual, juntarNoMes } from '../motor/fases.js';
import { paraNumero, arredondar, formatarMoeda, formatarNumero } from '../motor/dinheiro.js';
import { chaveMesBarra, dataBR, dataISO, diasNoMes, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';
import { montarGanhos } from './ganhos.js';
import { blocoProjecao, abrirProjecao } from './projecao-saldos.js';
import { blocoSeparar, ligarSeparar } from './separar.js';
import { abrirRegrasNoPerfil } from './perfil.js';

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const ABAS = { mes: 'Mês', decimo: '13º', ano: 'Ano' };
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dataCurta = (d) => `${d.getDate()} de ${nomeMesCurto(d.getMonth())}`;

const calcular = (dados, ano, mes) => { const d = dadosEm(dados, ano, mes); return calcularFolha(entradaDoMes(d, ano, mes), d, ano, mes); };
/** O 13º só existe no ano que termina com carteira assinada. */
const temDecimo = (dados, ano) => { const { perfil } = dadosEm(dados, ano, 11); return perfil.regime !== 'PJ' && avosPelaAdmissao(perfil, ano) > 0; };
/** Mês de uma fase que já foi encerrada pela troca de regime. */
const congelado = (dados) => !!dados.perfil.norte?.congelado;

/** Folha que edita cada linha do recibo; sem ela, a linha só aceita outro valor. */
const FORM_DA_LINHA = {
  salario: 'salario', ext50: 'horas', ext100: 'horas', ext3: 'horas', dsr: 'horas', comissao: 'comissao', faltas: 'faltas', atrasos: 'faltas', bonus: 'bonus', custos: 'descontos',
  ferias: 'ferias', feriasMedia: 'ferias', feriasTerco: 'ferias', abono: 'ferias', abonoTerco: 'ferias',
  convMed: 'descontos', convOdo: 'descontos', pensao: 'descontos', fretado: 'descontos',
};
const formDaLinha = (id) => FORM_DA_LINHA[id] || (/^desc\d/.test(id) ? 'descontos' : null);
/** Linhas calculadas em que a pessoa pode pôr o valor que veio no holerite. */
const TROCAVEIS = new Set(['periculosidade', 'insalubridade', 'tempo', 'noturno', 'ext50', 'ext100', 'ext3', 'dsr', 'faltas', 'atrasos', 'inss', 'irrf', 'irrfPLR', 'inssFerias', 'irrfFerias', 'inss13', 'irrf13', 'vale', 'fretado']);
const editado = () => html`<em class="etq-editado">Editado</em>`;

// ---------- Peças ----------

const linhaRecibo = (l) => html`
  <li><button type="button" class="sal-linha" data-linha="${l.id}" ${l.id.startsWith('dif-') ? 'disabled' : ''}>
    <span>${l.rotulo}${l.editado && !l.id.startsWith('dif-') ? editado() : ''}</span>
    <b class="${l.tipo === 'provento' ? 'entra' : 'sai'}">${l.tipo === 'provento' ? '+' : '−'}${valor(l.valor)}</b>
  </button></li>`;

const soma = (xs) => xs.reduce((s, l) => s + (l.tipo === 'provento' ? l.valor : -l.valor), 0);

/** Um grupo do recibo: à vista só o total; as linhas abrem ao tocar. */
function bloco(id, titulo, lista, { editar, rotulo = 'Editar', nota = '' } = {}) {
  if (!lista.length) return '';
  const t = soma(lista);
  return html`<section class="sal-bloco" data-bloco="${id}">${dobra(`sal-${id}`, titulo, html`<b class="${t < 0 ? 'sai' : 'entra'}">${valor(t)}</b>`, html`
    <ul class="sal-linhas">${lista.map(linhaRecibo)}</ul>
    ${nota ? html`<p class="ini-nota">${nota}</p>` : ''}
    ${editar ? html`<button type="button" class="ini-mais sal-editar" data-editar="${editar}" aria-label="${rotulo}: ${titulo}">${icone(rotulo === 'Editar' ? 'editar' : 'seta', 14)}<span class="rot">${rotulo}</span></button>` : ''}`)}</section>`;
}

// ---------- Aba Mês ----------

function resumoMes(calc) {
  const total = calc.recebimentos.reduce((s, r) => s + r.valor, 0);
  return html`
  <div class="grp sal-cai"><div class="ext-saldo sal-saldo">
    <div class="ext-saldo__topo"><span>${calc.clt ? `Você recebe em ${nomeMes(estado.mes)}` : `Sobra de ${nomeMes(estado.mes)}`}</span></div>
    <div class="ext-saldo__valor ${total < 0 ? 'negativo' : ''}">${valorGrande(total)}</div>
  </div>
  <ul class="ext-lista sal-recebe">${calc.recebimentos.map((r) => html`
    <li><button type="button" class="ext-linha" data-cai="${r.tipo}">
      <span class="ext-linha__data" aria-hidden="true"><b>${r.data.getDate()}</b><small>${nomeMesCurto(r.data.getMonth())}</small></span>
      <span class="ext-linha__texto"><b>${r.nome}</b><small>${r.editado ? 'Valor editado' : maiuscula(SEMANA[r.data.getDay()])}</small></span>
      <span class="ext-linha__fim"><b class="entra">${valor(r.valor)}</b></span>
    </button></li>`)}</ul></div>`;
}

/** O que ainda não tem no mês e dá para pôr. */
function acrescentar(calc, e, dados) {
  const falta = calc.clt ? [
    !(e.ext50 || e.ext100 || e.ext3) && ['horas', 'Hora extra'],
    !e.comissao && ganhaComissao(dados.perfil) && ['comissao', 'Comissão'],
    !e.bonusVal && ['bonus', 'Bônus'],
    !e.ferias.ativa && ['ferias', 'Férias'],
    !(e.faltas || e.atrasos) && ['faltas', 'Falta ou atraso'],
    ['descontos', 'Desconto'],
  ].filter(Boolean) : [!e.bonusVal && ['bonus', 'Receita extra'], !e.despesasPJ && ['descontos', 'Custos']].filter(Boolean);
  return html`<div class="sal-por" role="group" aria-label="Acrescentar em ${nomeMes(estado.mes)}">${falta.map(([id, t]) => html`
    <button type="button" class="ini-mais" data-editar="${id}">${icone('mais', 14)}<span class="rot">${t}</span></button>`)}</div>`;
}

/** Férias sem a média de horas extras: o aviso leva ao botão que a usa. */
function avisoDaMedia(calc, dados) {
  if (!calc.ferias || calc.ferias.media.horas || calc.ferias.media.direto) return '';
  const { comHoras } = mediaDasFerias(dados.configHolerite, estado.ano, estado.mes, dados.perfil, calc.ferias.inicio);
  return comHoras ? html`
  <div class="sal-aviso"><p>Você fez horas extras em ${comHoras} ${comHoras === 1 ? 'mês' : 'meses'} antes destas férias. A média delas aumenta o valor das férias.</p>
    <button type="button" class="sal-link" data-editar="ferias">Usar a média</button></div>` : '';
}

function abaMes(dados) {
  const e = entradaDoMes(dados, estado.ano, estado.mes);
  if (!(e.bruto > 0 || e.comissao > 0)) {
    return html`<div class="sal-comece"><h2>Comece por quanto você ganha</h2>
      <p class="suave">Com isso no Perfil, o Vard calcula sozinho o que cai em cada mês.</p>
      <a class="botao botao--branco" href="#/perfil/guia"><span class="rot">Começar</span></a></div>`;
  }
  if (!trabalhavaEm(dados.perfil, estado.ano, estado.mes)) {
    const ad = admissaoDe(dados.perfil), primeiro = new Date(ad.ano, ad.mes + 1, 1);
    return html`<div class="sal-comece"><h2>Antes do primeiro salário</h2>
      <p class="suave">Você entrou na empresa em ${dataBR(new Date(ad.ano, ad.mes, ad.dia))}: o primeiro salário cai em ${nomeMes(primeiro.getMonth())} de ${primeiro.getFullYear()}. A data fica no Perfil, em Contrato.</p></div>`;
  }
  const calc = calcularFolha(e, dados, estado.ano, estado.mes);
  const de = (...g) => calc.linhas.filter((l) => g.includes(l.grupo));
  const ap = e.apurado;
  const pj = !calc.clt;
  return html`
  <div class="col">${resumoMes(calc)}
  ${pj ? blocoSeparar(dados, calc.recebimentos.map((r) => ({ nome: r.nome, valor: r.valor })), estado.mes) : ''}
  ${blocoProjecao(dados, estado.ano, estado.mes, { noMes: true })}
  ${acrescentar(calc, e, dados)}
  ${avisoDaMedia(calc, dados)}</div>
  <div class="col col--b">${bloco('salario', pj ? 'Faturamento' : 'Ganhos', [...de('salario', 'extras', 'bonus')], { editar: 'salario', nota: pj ? '' : html`Pelo trabalho de ${nomeMes(ap.mes)}, com ${nHoras(e.horas)} h no mês. A empresa ainda deposita ${valor(calc.fgts)} no seu FGTS.` })}
  ${bloco('descontos', pj ? 'Custos' : 'Descontos', de('faltas', 'impostos', 'vale', 'beneficios', 'outros'), { editar: 'descontos', nota: !pj && calc.det.provisoria ? `INSS e IRRF de ${estado.ano} ainda não saíram: o cálculo usa os de 2026.` : '' })}
  ${bloco('ferias', 'Férias', de('ferias'), { editar: 'ferias' })}
  ${bloco('decimo', '13º salário', de('decimo'), { editar: 'decimo', rotulo: 'Ver o 13º' })}
  ${pj ? '' : congelado(dados) ? html`<p class="ini-nota">É uma estimativa.</p>` : html`<p class="ini-nota">É uma estimativa. <button type="button" class="sal-link" data-regras>Ajustar às regras da empresa</button></p>`}
  <div class="sal-acoes">
    <button type="button" class="botao botao--vidro" data-recibo>${icone('documento', 18)}<span class="rot">Recibo em PDF</span></button>
    ${calc.salvo ? html`<button type="button" class="botao botao--fantasma" data-zerar>${icone('repetir', 16)}<span class="rot">Voltar ${nomeMes(estado.mes)} ao padrão do Perfil</span></button>` : ''}
  </div></div>`;
}

// ---------- Aba 13º ----------

const FRASE_PARCELA1 = { informada: 'Valor que você informou', novembro: 'Valor de novembro', ferias: 'Paga junto com as férias', metade: 'Metade, sem descontos' };
const linhaValor = (rotulo, v, sinal, nota) => html`
  <li><span>${rotulo}${nota ? html`<small>${nota}</small>` : ''}</span><b class="${sinal > 0 ? 'entra' : sinal < 0 ? 'sai' : ''}">${sinal > 0 ? '+' : sinal < 0 ? '−' : ''}${valor(v)}</b></li>`;

function abaDecimo(dados) {
  const { ano } = estado;
  const d = calcular(dados, ano, 11).decimo;
  const params = dados.decimoTerceiro?.[ano] || {};
  const auto = mediaDoAno(dados.configHolerite, ano, d.avos, dados.perfil);
  const m = d.media;
  const sugerir = auto.comHoras > 0 && !m.horas && !m.direto;
  return html`
  <div class="col"><div class="ext-saldo">
    <div class="ext-saldo__topo"><span>13º líquido de ${ano}</span></div>
    <div class="ext-saldo__valor">${valorGrande(d.liquido)}</div>
    <dl class="ext-saldo__partes sal-partes--2">
      <div class="entra"><dt>${icone('entrada', 14)}<span class="rot">Bruto</span></dt><dd>${valor(d.total)}</dd></div>
      <div class="sai"><dt>${icone('saida', 14)}<span class="rot">INSS e IRRF</span></dt><dd>${valor(d.inss + d.irrf)}</dd></div>
    </dl>
  </div>
  ${sugerir ? html`
  <div class="sal-aviso"><p>Você tem horas extras em ${auto.comHoras} ${auto.comHoras === 1 ? 'mês' : 'meses'} de ${ano}. A média delas também entra no 13º.</p>
    <button type="button" class="sal-link" data-editar="decimo-form">Usar a média</button></div>` : ''}</div>
  <div class="col col--b">  <section class="sal-bloco">
    <header class="sal-bloco__topo"><h2>1ª parcela</h2><span class="sal-prazo">${d.origemParcela1 === 'ferias' ? 'Com as férias' : `Até ${dataCurta(d.datas.parcela1)}`}</span></header>
    <ul class="sal-linhas">${linhaValor('Valor a receber', d.parcela1, 1, FRASE_PARCELA1[d.origemParcela1])}</ul>
  </section>
  <section class="sal-bloco">
    <header class="sal-bloco__topo"><h2>2ª parcela</h2><span class="sal-prazo">Até ${dataCurta(d.datas.parcela2)}</span></header>
    <ul class="sal-linhas">
      ${linhaValor('13º inteiro menos a 1ª parcela', d.parcela2, 1)}
      ${linhaValor('INSS', d.inss, -1, 'Sobre o 13º inteiro')}
      ${d.irrf > 0.005 ? linhaValor('IRRF', d.irrf, -1, 'Sobre o 13º inteiro') : ''}
      <li class="sal-linhas__total"><span>Valor a receber</span><b class="${d.parcela2Liquida < 0 ? 'sai' : 'entra'}">${valor(d.parcela2Liquida)}</b></li>
    </ul>
  </section>
  <section class="sal-bloco" data-bloco="decimo-bruto">
    <header class="sal-bloco__topo"><h2>Como chega no bruto</h2>
      <button type="button" class="ini-mais sal-editar" data-editar="decimo-form" aria-label="Editar o 13º">${icone('editar', 14)}<span class="rot">Editar</span></button></header>
    <ul class="sal-linhas">
      ${linhaValor('Salário', d.salario, 1, d.avos === 12 ? 'Ano inteiro' : `${d.avos} de 12 meses`)}
      ${m.total ? linhaValor(m.comissao ? 'Médias' : 'Média de horas extras', d.mediaNoTotal, 1, m.direto ? 'Valor que você informou' : html`${[m.comissao ? 'Comissão' : '', ...faixasExtra(dados.perfil).map((f) => (params[f.media] ? `${nHoras(params[f.media])} h a ${f.pct}%` : ''))].filter(Boolean).join(' + ')} por mês, com descanso`) : ''}
    </ul>
    ${m.total ? html`<p class="ini-nota">A média vai de janeiro a novembro. Até 10 de janeiro a empresa refaz a conta com dezembro e acerta a diferença.</p>` : ''}
  </section></div>`;
}

// ---------- Aba Ano ----------

function abaAno(dados, hoje) {
  const { ano } = estado;
  const meses = mesesDoAno(dados, ano, hoje);
  return html`
  <div class="col"><div class="ext-saldo">
    <div class="ext-saldo__topo"><span>Seu ano de ${ano}</span></div>
    <div class="ext-saldo__valor">${valorGrande(meses.reduce((s, m) => s + m.valor, 0))}</div>
  </div></div>
  <div class="col col--b"><ul class="ini-meses">${meses.map((m) => html`
    <li><button type="button" class="ini-mes" data-ir-mes="${m.mes}">
      <span class="ini-mes__nome"><b>${maiuscula(nomeMes(m.mes))}</b>${ano === hoje.getFullYear() && m.mes === hoje.getMonth() ? html`<em class="ini-mes__etq">Agora</em>` : ''}</span>
      <span class="ini-mes__fim">${valor(m.valor)}</span>
      <span class="ini-mes__conta">${m.texto}</span>
      <span class="ini-mes__seta" aria-hidden="true">${icone('seta', 16)}</span>
    </button></li>`)}</ul></div>`;
}

// ---------- Tela ----------

/** Quem já trocou de regime vê a que fase o mês pertence. */
function linhaDaFase(dados) {
  const fases = fasesDe(dados.perfil);
  if (!fases.length || simulador.aba !== 'mes') return '';
  const alvo = estado.ano * 12 + estado.mes;
  const f = fases.find((x) => alvo <= indiceDoMes(x.ate));
  const regime = (f?.perfil || dados.perfil).regime === 'PJ' ? 'PJ ou autônomo' : 'CLT';
  const [a, m] = (f?.ate || inicioDaAtual(dados.perfil)).split('-').map(Number);
  return html`<p class="sal-fase"><b>${regime}</b> ${f ? 'até' : 'desde'} ${nomeMes(m - 1)} de ${a}</p>`;
}

/** Título, abas e o mês (ou ano) exibido: iguais nos dois regimes. */
function topoSimulador(dados, hoje = new Date()) {
  const { aba } = simulador;
  const porAno = aba !== 'mes';
  const atual = estado.ano === hoje.getFullYear() && (porAno || estado.mes === hoje.getMonth());
  return html`
    <header class="extrato__topo">
      <h1 class="extrato__titulo">Simulador</h1>
      <button type="button" class="ext-hoje" data-mes="hoje" ${atual ? html`hidden aria-hidden="true" tabindex="-1"` : ''}>${icone('calendario', 16)}<span class="rot">Hoje</span></button>
    </header>
    <div class="ext-abas sal-abas" role="tablist" aria-label="Ver">
      ${Object.entries(ABAS).filter(([id]) => id !== 'decimo' || temDecimo(dados, estado.ano)).map(([id, nome]) => html`<button type="button" role="tab" class="ext-aba" data-aba="${id}" aria-selected="${id === aba}">${nome}</button>`)}
    </div>
    <div class="ext-mes" role="group" aria-label="${porAno ? 'Ano exibido' : 'Mês exibido'}">
      <button type="button" class="ext-mes__seta" data-mes="-1" aria-label="${porAno ? 'Ano anterior' : 'Mês anterior'}">${icone('voltar', 20)}</button>
      <span class="ext-mes__nome" aria-live="polite">${porAno ? estado.ano : html`${maiuscula(nomeMes(estado.mes))} <span class="suave">${estado.ano}</span>`}</span>
      <button type="button" class="ext-mes__seta" data-mes="1" aria-label="${porAno ? 'Próximo ano' : 'Próximo mês'}">${icone('seta', 20)}</button>
    </div>
    ${linhaDaFase(dados)}`;
}

export function telaSalario(dados, hoje = new Date()) {
  const { aba } = simulador;
  return html`
  <section class="extrato salario" data-pagina>
    ${topoSimulador(dados, hoje)}
    ${aba === 'mes' ? abaMes(dadosEm(dados, estado.ano, estado.mes)) : aba === 'decimo' ? abaDecimo(dadosEm(dados, estado.ano, 11)) : abaAno(dados, hoje)}
  </section>`;
}

// ---------- Folhas ----------

/** A conta de uma linha (ou do que cai na conta), com os jeitos de mudar. */
function folhaConta({ id, titulo, valorFinal, ehEditado, provento, explicacao, form, trocavel }) {
  return html`
  ${topoFolha(titulo)}
  <div class="folha__valor ${provento ? 'entra' : 'sai'}">${provento ? '' : '−'}${valorGrande(valorFinal)}</div>
  ${ehEditado ? html`<p class="sal-previa">Você trocou este valor. ${explicacao ? 'O cálculo seria este:' : ''}</p>` : ''}
  ${explicacao ? passosDaConta(explicacao) : ''}
  <div class="folha__acoes">
    ${form ? html`<button type="button" class="botao botao--branco" data-editar="${form}">${icone('editar', 18)}<span class="rot">Editar</span></button>` : ''}
    ${trocavel ? html`<button type="button" class="botao ${form ? 'botao--vidro' : 'botao--branco'}" data-trocar="${id}">${icone('editar', 18)}<span class="rot">${ehEditado ? 'Mudar o valor' : 'Usar outro valor'}</span></button>` : ''}
    ${ehEditado ? html`<button type="button" class="botao botao--vidro" data-voltar-calculo="${id}">${icone('repetir', 18)}<span class="rot">Voltar ao cálculo</span></button>` : ''}
  </div>`;
}

const formTrocar = (id, titulo, atual) => folhaForm('trocar', titulo, html`
  <input type="hidden" name="id" value="${id}">
  ${campoMoeda('valor', `Valor em ${nomeMes(estado.mes)}`, atual)}`, { intro: 'Vale só neste mês. Use quando o holerite ou o banco mostrar um valor diferente.' });

/** Só neste mês ou deste mês em diante (o padrão é só neste). */
const escopo = (dados) => (congelado(dados) ? '' : campoSegmento('Vale para', 'escopo', [['mes', 'Só este mês'], ['diante', 'Daqui em diante']], 'mes'));

/** Horas da média, com o botão que preenche a partir dos meses. */
function camposMedia(m, auto, perfil) {
  const faixas = faixasExtra(perfil);
  const horas = faixas.reduce((s, f) => s + auto[f.media], 0);
  const vazios = auto.semRegistro;
  return html`
    <h3 class="ini-sub">Média de horas extras</h3>
    ${auto.comHoras ? html`<button type="button" class="botao botao--vidro botao--p" data-usar-media data-medias="${JSON.stringify(Object.fromEntries(faixas.map((f) => [f.media, auto[f.media]])))}">Usar a média dos seus meses: ${nHoras(horas)} h</button>
    ${vazios ? html`<p class="suave pequeno">${vazios === 1 ? '1 mês do período ainda não tem' : `${vazios} meses do período ainda não têm`} hora extra anotada e ${vazios === 1 ? 'conta' : 'contam'} como zero. Se você fez, anote no mês ou digite a média abaixo.</p>` : ''}` : ''}
    <div class="duas">${faixas.map((f) => campoNumero(f.media, `A ${f.pct}%`, m[f.media], 'h/mês'))}</div>
    ${ganhaComissao(perfil) ? campoMoeda('mediaComissao', 'Média de comissão por mês', m.mediaComissao, { exemplo: formatarNumero(auto.mediaComissao), dica: 'Em branco, vale a média dos seus meses. Sem o descanso, que é somado sozinho.' }) : ''}
    ${campoMoeda('mediaValor', 'Ou o valor do holerite', m.mediaValor, { dica: ganhaComissao(perfil) ? 'Se preencher, vale no lugar das horas e da comissão.' : 'Se preencher, vale no lugar das horas.' })}`;
}

const campoData = (nome, rotulo, v, min, max) => html`
  <label class="campo"><span>${rotulo}</span><input type="date" name="${nome}" value="${v}" min="${min}" ${max ? html`max="${max}"` : ''}></label>`;
const isoDoMes = (dia) => dataISO(new Date(estado.ano, estado.mes, dia));
const voltaCalculada = (inicio, dias) => dataISO(new Date(estado.ano, estado.mes, inicio + Number(dias)));

/** Convênio, fretado e pensão só aparecem para quem usa. */
function camposDeSempre(e) {
  const usa = ['convMed', 'convOdo', 'fretadoPct', 'pensao'].filter((k) => e[k] > 0);
  if (!usa.length) return html`<p class="suave pequeno">Convênio, fretado e pensão ficam em Perfil, Descontos de todo mês.</p>`;
  return html`<div class="duas">${usa.map((k) => (k === 'fretadoPct' ? campoNumero(k, 'Fretado', e[k], '%', { dica: `Até ${FRETADO_MAXIMO}% do salário` }) : campoMoeda(k, k === 'convOdo' ? 'Odontológico' : TIPOS_DESCONTO[k], e[k])))}</div>`;
}

const FORMS = {
  salario: (e, pj, dados) => folhaForm('salario', pj ? 'Faturamento' : 'Salário bruto', html`
    ${!pj && ehHorista(dados.perfil) ? campoMoeda('valorHora', `Valor da hora no pagamento de ${nomeMes(estado.mes)}`, e.bruto / e.horas) : campoMoeda('bruto', pj ? 'Faturamento do mês' : `Pago em ${nomeMes(estado.mes)}`, e.bruto)}${escopo(dados)}`, { previa: true }),
  horas: (e, _pj, dados) => folhaForm('horas', 'Horas extras', html`
    <div class="duas">${faixasExtra(dados.perfil).map((f) => campoNumero(f.campo, `A ${f.pct}%`, e[f.campo], 'horas'))}</div>
    <p class="suave pequeno">Hora que vai para o banco de horas não entra aqui: ela vira folga.${congelado(dados) ? '' : html` Sua empresa paga outro percentual? <button type="button" class="sal-link" data-regras>Mudar</button>`}</p>`,
  { previa: true, intro: `As que você fez em ${nomeMes(e.apurado.mes)}. O descanso (DSR) é somado sozinho.` }),
  comissao: (e) => folhaForm('comissao', 'Comissão', campoMoeda('comissao', `Comissão de ${nomeMes(e.apurado.mes)}`, e.comissao), { previa: true, intro: 'Só a comissão. O descanso (DSR) sobre ela é somado sozinho.' }),
  faltas: (e) => folhaForm('faltas', 'Falta ou atraso', html`
    <div class="duas">${campoNumero('faltas', 'Dias de falta', e.faltas, 'dias')}${campoNumero('faltasSemanas', 'Em quantas semanas', e.faltasSemanas || (e.faltas ? 1 : 0), 'semanas', { exemplo: '1' })}</div>
    ${campoNumero('atrasos', 'Atrasos', e.atrasos, 'horas')}
    <p class="suave pequeno">Só faltas sem justificativa. Quem falta perde também o descanso daquela semana.</p>`,
  { previa: true, intro: `O que aconteceu em ${nomeMes(e.apurado.mes)}.` }),
  bonus: (e, pj) => folhaForm('bonus', pj ? 'Receita extra' : 'Bônus', html`
    ${campoMoeda('bonusVal', pj ? 'Valor' : 'Valor bruto', e.bonusVal)}
    ${campoTexto('bonusNome', 'Nome (opcional)', e.bonusNome, pj ? 'Projeto' : 'Prêmio')}
    ${pj ? '' : html`
    <label class="campo"><span>Imposto</span><select name="bonusTipo">${[['salario', 'INSS e IRRF, como o salário'], ['plr', 'PLR, com tabela própria'], ['livre', 'Sem imposto']].map(([v, t]) => html`<option value="${v}" ${v === e.bonusTipo ? 'selected' : ''}>${t}</option>`)}</select></label>
    ${campoSegmento('Quando cai', 'bonusQuando', [['junto', 'Com o salário'], ['data', 'Em outro dia']], e.bonusDia ? 'data' : 'junto')}
    <div data-se-bonus-dia ${e.bonusDia ? '' : 'hidden'}>${campoNumero('bonusDia', 'Dia', e.bonusDia, `de ${nomeMes(estado.mes)}`, { exemplo: '15', dica: 'Em outro dia, ele ganha um saldo só dele no Início.' })}</div>`}`,
  { previa: true, intro: e.bonusVal ? 'Apague o valor para tirar.' : '' }),
  ferias: (e, _pj, dados) => folhaForm('ferias', 'Férias', html`
    ${interruptor('ferias', `Férias em ${nomeMes(estado.mes)}`, e.ferias.ativa)}
    <div class="sal-grupo" data-se-ferias ${e.ferias.ativa ? '' : 'hidden'}>
      <div class="duas">${campoData('feriasInicio', 'Saída', isoDoMes(e.ferias.inicio), isoDoMes(1), isoDoMes(diasNoMes(estado.ano, estado.mes)))}${campoLista('feriasDias', 'Descanso', Array.from({ length: 30 }, (_, i) => [30 - i, `${30 - i} ${i === 29 ? 'dia' : 'dias'}`]), e.ferias.dias)}</div>
      ${campoData('feriasVolta', 'Volta ao trabalho', e.ferias.volta || voltaCalculada(e.ferias.inicio, e.ferias.dias), voltaCalculada(e.ferias.inicio, e.ferias.dias))}
      <p class="suave pequeno" data-nota-volta></p>
      ${interruptor('vender', 'Vender 10 dias', e.ferias.vendidos > 0, 'Você descansa até 20 e recebe os outros 10')}
      ${estado.mes < 10 ? interruptor('adiantar13', 'Receber a 1ª parcela do 13º junto', e.ferias.adiantar13) : ''}
      ${camposMedia(e.ferias, mediaDasFerias(dados.configHolerite, estado.ano, estado.mes, dados.perfil, e.ferias.inicio), dados.perfil)}
    </div>`, { previa: true }),
  descontos: (e, pj, dados) => {
    if (pj) return folhaForm('descontos', 'Custos', campoMoeda('despesasPJ', 'Total do mês', e.despesasPJ), { previa: true });
    const usados = e.descontos.filter((d) => d.nome || d.valor).length;
    return folhaForm('descontos', 'Descontos', html`
      ${camposDeSempre(e)}
      <h3 class="ini-sub">Outros</h3>
      ${Array.from({ length: QTD_DESCONTOS }, (_, i) => html`<div class="duas" data-desconto ${i > usados ? 'hidden' : ''}>${campoTexto(`descNome${i + 1}`, 'Nome', e.descontos[i].nome, 'Farmácia')}${campoMoeda(`descVal${i + 1}`, 'Valor', e.descontos[i].valor)}</div>`)}
      ${usados < QTD_DESCONTOS - 1 ? html`<button type="button" class="botao botao--fantasma" data-mais-desconto>${icone('mais', 16)}<span class="rot">Outro desconto</span></button>` : ''}
      ${escopo(dados)}`, { previa: true, intro: 'INSS, IRRF e vale são calculados sozinhos.' });
  },
};

const dias = (n, mes) => Array.from({ length: n }, (_, i) => [i + 1, `${i + 1} de ${mes}`]);
function formDecimo(dados) {
  const { ano } = estado;
  const p = dados.decimoTerceiro?.[ano] || {};
  const d = calcular(dados, ano, 11).decimo;
  return folhaForm('decimo', `13º de ${ano}`, html`
    ${camposMedia(p, mediaDoAno(dados.configHolerite, ano, d.avos, dados.perfil), dados.perfil)}
    <h3 class="ini-sub">Outros ajustes</h3>
    ${campoNumero('avos', `Meses trabalhados em ${ano}`, d.avos, 'de 12')}
    <div class="duas">${campoLista('dia1', '1ª parcela cai em', [[0, 'Último prazo'], ...dias(30, 'nov')], p.dia1 || 0)}${campoLista('dia2', '2ª parcela cai em', [[0, 'Último prazo'], ...dias(31, 'dez')], p.dia2 || 0)}</div>
    ${campoMoeda('parcela1', '1ª parcela que você já recebeu', p.parcela1, { exemplo: 'Metade do 13º', dica: 'A 2ª parcela é o 13º inteiro menos este valor.' })}`, { previa: true });
}

const confirmarZerar = () => html`
  ${topoFolha(`Voltar ${nomeMes(estado.mes)} ao padrão?`)}
  <p class="suave">Saem as horas extras, férias, bônus, descontos e valores que você mudou só em ${nomeMes(estado.mes)}. O mês volta a usar os dados do Perfil.</p>
  <div class="folha__acoes"><button type="button" class="botao botao--branco" data-confirmar-zerar><span class="rot">Voltar ao padrão</span></button></div>`;

/** Lê só os campos que a folha tem; o resto da entrada fica como está. */
function lerForm(form, e) {
  const el = form.elements;
  const v = (n) => el[n]?.value ?? '';
  const nova = { ...e, manual: { ...e.manual } };
  for (const n of ['bruto', 'bonusVal', 'ext50', 'ext100', 'ext3', 'comissao', 'faltas', 'faltasSemanas', 'atrasos', 'convMed', 'convOdo', 'fretadoPct', 'pensao', 'despesasPJ']) if (el[n]) nova[n] = paraNumero(v(n));
  if (el.fretadoPct) nova.fretadoPct = Math.min(FRETADO_MAXIMO, nova.fretadoPct);
  if (el.valorHora) nova.bruto = arredondar(paraNumero(v('valorHora')) * e.horas);
  // Mudou o que gera a linha: o valor trocado à mão nela deixa de valer.
  const mudou = (n) => el[n] && Math.abs(nova[n] - paraNumero(e[n])) > 0.004;
  for (const k of ['ext50', 'ext100', 'ext3', 'comissao']) if (mudou(k)) { delete nova.manual[k]; delete nova.manual.dsr; }
  if (mudou('faltas') || mudou('faltasSemanas')) delete nova.manual.faltas;
  if (mudou('atrasos')) delete nova.manual.atrasos;
  if (mudou('fretadoPct')) delete nova.manual.fretado;
  if (el.bonusNome) nova.bonusNome = v('bonusNome').trim();
  if (el.bonusTipo) {
    nova.bonusTipo = v('bonusTipo');
    nova.bonusDia = form.querySelector('[name=bonusQuando]:checked')?.value === 'data' ? Math.min(diasNoMes(estado.ano, estado.mes), parseInt(v('bonusDia'), 10) || 15) : 0;
    if (!nova.bonusVal) { delete nova.manual.irrfPLR; delete nova.manual.liqBonus; }
  }
  if (el.descVal1) nova.descontos = e.descontos.map((_, i) => ({ nome: v(`descNome${i + 1}`).trim(), valor: paraNumero(v(`descVal${i + 1}`)) }));
  if (el.ferias) {
    const vende = el.vender.checked;
    const descanso = Math.min(vende ? 20 : 30, parseInt(v('feriasDias'), 10) || 30);
    const inicio = Number(v('feriasInicio').slice(8)) || 1;
    const calculada = voltaCalculada(inicio, descanso);
    nova.ferias = {
      ativa: el.ferias.checked, dias: descanso, inicio, vendidos: vende ? 10 : 0,
      volta: v('feriasVolta') > calculada ? v('feriasVolta') : undefined,
      adiantar13: !!el.adiantar13?.checked,
      ...Object.fromEntries(['media50', 'media100', 'media3', 'mediaComissao', 'mediaValor'].filter((n) => paraNumero(v(n)) > 0).map((n) => [n, paraNumero(v(n))])),
    };
    if (!nova.ferias.ativa) for (const k of ['inssFerias', 'irrfFerias', 'liqFerias']) delete nova.manual[k];
  }
  return nova;
}
const lerDecimo = (form) => Object.fromEntries(['avos', 'media50', 'media100', 'media3', 'mediaComissao', 'mediaValor', 'parcela1', 'dia1', 'dia2'].map((n) => [n, paraNumero(form.elements[n]?.value)]));

// ---------- Recibo para imprimir ou salvar em PDF ----------

function imprimirRecibo(dados) {
  const calc = calcular(dados, estado.ano, estado.mes);
  let folha = document.getElementById('impressao');
  if (!folha) { folha = document.createElement('div'); folha.id = 'impressao'; document.body.append(folha); }
  montar(folha, html`
    <h1>Recibo de pagamento</h1>
    <p>${dados.perfil.nome || ''}${dados.perfil.nome ? ' · ' : ''}${maiuscula(nomeMes(estado.mes))} de ${estado.ano}</p>
    <table>${calc.linhas.map((l) => html`<tr><td>${l.rotulo}</td><td>${l.tipo === 'provento' ? '+' : '−'} ${formatarMoeda(l.valor)}</td></tr>`)}
      <tr class="total"><td>Proventos</td><td>${formatarMoeda(calc.proventos)}</td></tr>
      <tr class="total"><td>Descontos</td><td>${formatarMoeda(calc.descontos)}</td></tr>
      <tr class="liquido"><td>${calc.clt ? 'Líquido a receber' : 'Sobra do mês'}</td><td>${formatarMoeda(calc.liquido)}</td></tr></table>
    <small>Gerado pelo Vard em ${dataBR(new Date())}. É uma simulação, não substitui o holerite da empresa.</small>`);
  window.print();
}

// ---------- Interação ----------

/**
 * Cada mês abre na tela do regime que valia nele. Passar de um para o outro (setas,
 * abas ou a lista do ano) troca a tela no lugar.
 */
export function montarSalario(alvo, dados) {
  let aberta = null;
  const trocou = () => {
    if (simulador.aba === 'decimo' && !temDecimo(dados, estado.ano)) simulador.aba = 'mes';
    const variado = simulador.aba === 'mes' && recebeVariado(dadosEm(dados, estado.ano, estado.mes).perfil);
    const montarTela = variado ? montarGanhos : montarHolerite;
    if (montarTela === aberta) return false;
    aberta = montarTela;
    montarTela(alvo, dados, { topo: () => topoSimulador(dados), trocou });
    return true;
  };
  trocou();
}

function montarHolerite(alvo, todos, { trocou }) {
  /** Os dados da fase do mês exibido (o 13º é de dezembro); `todos` só para gravar e trocar de tela. */
  const mesDaTela = () => (simulador.aba === 'decimo' ? 11 : estado.mes);
  const daFase = () => dadosEm(todos, estado.ano, mesDaTela());
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let folha = null;
  const renderizar = () => { if (!trocou()) montar(raiz, telaSalario(todos, new Date())); };
  const entrada = () => entradaDoMes(daFase(), estado.ano, estado.mes);
  const nome = () => maiuscula(nomeMes(estado.mes));

  async function gravar(campos, mensagem) {
    try { await gravarRaiz(todos, juntarNoMes(todos, campos, estado.ano, mesDaTela())); avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    }
  }
  /** Grava e fecha a folha; se falhar, devolve o botão. */
  async function concluir(botao, campos, mensagem) {
    if (botao) botao.disabled = true;
    if (await gravar(campos, mensagem)) { folha?.fechar(); renderizar(); } else if (botao) botao.disabled = false;
  }
  const camposDoMes = (e, ctx = daFase()) => salvarProjecao(calcularFolha(e, ctx, estado.ano, estado.mes), e, ctx, estado.ano, estado.mes);

  /** Troca ou devolve ao cálculo o valor de uma linha do mês. */
  function comManual(id, v) {
    const e = entrada();
    const manual = { ...e.manual };
    if (v === null) delete manual[id]; else manual[id] = v;
    return { ...e, manual };
  }

  function previa(form) {
    const alvoPrevia = form?.querySelector('[data-previa]');
    if (!alvoPrevia) return;
    if (form.dataset.formFolha === 'decimo') {
      const d = calcular({ ...daFase(), decimoTerceiro: { ...daFase().decimoTerceiro, [estado.ano]: limparParametros(lerDecimo(form)) } }, estado.ano, 11).decimo;
      montar(alvoPrevia, html`1ª parcela <b>${valor(d.parcela1)}</b> · 2ª líquida <b>${valor(d.parcela2Liquida)}</b>`);
      return;
    }
    const total = (e) => calcularFolha(e, daFase(), estado.ano, estado.mes).recebimentos.reduce((s, r) => s + r.valor, 0);
    const antes = total(entrada()), depois = total(lerForm(form, entrada()));
    const dif = depois - antes;
    montar(alvoPrevia, html`Você recebe em ${nomeMes(estado.mes)}: <b>${valor(depois)}</b>${Math.abs(dif) > 0.004 ? html` <span class="${dif > 0 ? 'entra' : 'sai'}">(${dif > 0 ? '+' : '−'}${valor(Math.abs(dif))})</span>` : ''}`);
  }

  function abrir(conteudo, rotulo) {
    if (folha && document.body.contains(folha.el)) folha.avancar(conteudo);
    else {
      folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
      folha.corpo.addEventListener('input', (e) => {
        const el = e.target, { corpo } = folha;
        formatarDigitacao(el);
        if (el.name === 'ferias') corpo.querySelector('[data-se-ferias]').hidden = !el.checked;
        if (['feriasInicio', 'feriasDias', 'vender', 'feriasVolta'].includes(el.name)) acertarVolta(el.form, el.name !== 'feriasVolta');
        if (el.name === 'bonusQuando') corpo.querySelector('[data-se-bonus-dia]').hidden = el.value !== 'data';
        previa(el.form);
      });
      folha.corpo.addEventListener('submit', aoEnviar);
    }
    previa(folha.corpo.querySelector('form'));
  }

  /** A volta acompanha a saída; dias a mais (banco de horas) são do salário, não das férias. */
  function acertarVolta(form, recalcular) {
    const el = form.elements;
    if (el.vender.checked && Number(el.feriasDias.value) > 20) el.feriasDias.value = '20';
    const calculada = voltaCalculada(Number(el.feriasInicio.value.slice(8)) || 1, el.feriasDias.value);
    if (recalcular) { el.feriasVolta.min = calculada; el.feriasVolta.value = calculada; }
    const amais = Math.round((new Date(el.feriasVolta.value) - new Date(calculada)) / 864e5);
    form.querySelector('[data-nota-volta]').textContent = amais > 0 ? `${amais} ${amais === 1 ? 'dia' : 'dias'} além das férias (banco de horas): contam como trabalhados.` : '';
  }

  function editar(id) {
    if (id === 'decimo') { folha?.fechar(); simulador.aba = 'decimo'; renderizar(); scrollTo(0, 0); return; }
    if (id === 'decimo-form') abrir(formDecimo(daFase()), '13º salário');
    else abrir(FORMS[id](entrada(), daFase().perfil.regime === 'PJ', daFase()), 'Editar');
  }

  function abrirLinha(id) {
    const calc = calcular(daFase(), estado.ano, estado.mes);
    const l = calc.linhas.find((x) => x.id === id);
    if (!l) return;
    const form = formDaLinha(id);
    const explicacao = explicarLinha(id, calc);
    if (!explicacao && form && !l.editado) { editar(form); return; }
    abrir(folhaConta({ id, titulo: l.rotulo, valorFinal: l.valor, ehEditado: l.editado, provento: l.tipo === 'provento', explicacao, form, trocavel: TROCAVEIS.has(id) }), l.rotulo);
  }
  function abrirRecebimento(tipo) {
    const calc = calcular(daFase(), estado.ano, estado.mes);
    const r = calc.recebimentos.find((x) => x.tipo === tipo);
    abrir(folhaConta({ id: r.campo || '', titulo: r.nome, valorFinal: r.valor, ehEditado: r.editado, provento: true, explicacao: explicarLinha(`cai-${tipo}`, calc), trocavel: !!r.campo }), r.nome);
  }

  /** Lista de descontos do Perfil com o que mudou nesta folha, a partir do mês. */
  function descontosEmDiante(antes, e) {
    const desde = chaveISO(estado.ano, estado.mes);
    let lista = descontosDoPerfil(daFase().perfil, daFase().configHolerite, estado.ano, estado.mes);
    for (const t of ['convMed', 'convOdo', 'fretadoPct', 'pensao']) if (e[t] !== antes[t]) lista = comDesconto(lista, { id: t, tipo: t, nome: TIPOS_DESCONTO[t] }, e[t], desde);
    const dele = (nome) => lista.find((d) => d.tipo === 'outro' && d.nome === nome) || { id: `d${Date.now()}${lista.length}`, tipo: 'outro', nome };
    for (const d of antes.descontos) if (d.nome && !e.descontos.some((x) => x.nome === d.nome && x.valor > 0)) lista = comDesconto(lista, dele(d.nome), 0, desde);
    for (const d of e.descontos) if (d.valor > 0) lista = comDesconto(lista, dele(d.nome || 'Desconto'), d.valor, desde);
    return lista;
  }

  function aoEnviar(ev) {
    ev.preventDefault();
    const form = ev.target;
    const botao = form.querySelector('[type=submit]');
    const id = form.dataset.formFolha;
    if (id === 'decimo') {
      concluir(botao, salvarDecimo(lerDecimo(form), daFase(), estado.ano, new Date()).campos, '13º salvo.');
      return;
    }
    if (id === 'trocar') {
      concluir(botao, camposDoMes(comManual(form.elements.id.value, paraNumero(form.elements.valor.value))), `Valor de ${nomeMes(estado.mes)} salvo.`);
      return;
    }
    const e = lerForm(form, entrada());
    if (id === 'ferias' && e.ferias.ativa) {
      const usados = feriasNoAno(daFase().configHolerite, estado.ano, estado.mes);
      if (usados + e.ferias.dias + e.ferias.vendidos > 30) {
        avisar(usados ? `São no máximo 30 dias de férias por ano. Em ${estado.ano} você já marcou ${usados}: ${usados < 30 ? `restam ${30 - usados}` : 'não resta nenhum'}.` : 'São no máximo 30 dias de férias por ano, com os vendidos.', 'erro');
        return;
      }
    }
    if (form.querySelector('[name=escopo]:checked')?.value === 'diante') {
      const mudancas = id === 'salario' ? { bruto: e.bruto } : { descontos: descontosEmDiante(entrada(), e) };
      const campos = aplicarEmDiante({ perfil: daFase().perfil, perfilNorte: todos.perfilNorte, configHolerite: daFase().configHolerite }, mudancas, estado.ano, estado.mes);
      let ctx = { ...daFase(), ...campos, perfil: { ...daFase().perfil, norte: campos.perfilNorte } };
      // O próprio mês, se já tinha ajustes, também guarda o valor novo.
      if (daFase().configHolerite[chaveMesBarra(estado.ano, estado.mes)]) ctx = { ...ctx, ...camposDoMes(e, ctx) };
      concluir(botao, { perfilNorte: campos.perfilNorte, ...recalcularSalvos(ctx, estado.ano, estado.mes) }, `Vale de ${nomeMes(estado.mes)} em diante.`);
      return;
    }
    concluir(botao, camposDoMes(e), `${nome()} atualizado.`);
  }

  function aoClicarFolha(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (b.hasAttribute('data-regras')) { folha?.fechar(); abrirRegrasNoPerfil(); }
    else if (d.editar) editar(d.editar);
    else if (d.trocar) {
      const calc = calcular(daFase(), estado.ano, estado.mes);
      const x = calc.linhas.find((l) => l.id === d.trocar) || calc.recebimentos.find((r) => r.campo === d.trocar);
      abrir(formTrocar(d.trocar, x.rotulo || x.nome, x.valor), 'Usar outro valor');
    } else if (d.voltarCalculo) concluir(b, camposDoMes(comManual(d.voltarCalculo, null)), 'Voltou ao cálculo.');
    else if (b.hasAttribute('data-usar-media')) {
      const el = b.form.elements;
      for (const [n, h] of Object.entries(JSON.parse(d.medias))) el[n].value = h ? nHoras(h) : '';
      el.mediaValor.value = '';
      previa(b.form);
    } else if (b.hasAttribute('data-mais-desconto')) {
      const escondidos = b.form.querySelectorAll('[data-desconto][hidden]');
      if (escondidos[0]) escondidos[0].hidden = false;
      if (escondidos.length <= 1) b.hidden = true;
    } else if (b.hasAttribute('data-confirmar-zerar')) concluir(b, zerarProjecao(daFase(), estado.ano, estado.mes), `${nome()} voltou ao padrão.`);
  }

  // o dedo para os lados passa de aba (mês, ano, décimo)
  const vizinha = (d) => {
    const abas = [...raiz.querySelectorAll('.sal-abas [data-aba]')];
    return abas[abas.findIndex((x) => x.dataset.aba === simulador.aba) + d];
  };
  ligarPaginas(raiz, {
    area: '[data-pagina]',
    partes: (el) => [...el.children].filter((x) => !x.matches('.extrato__topo, .sal-abas')),
    pode: (d) => !!vizinha(d),
    ir: (d) => vizinha(d)?.click(),
  });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.mes) {
      if (d.mes === 'hoje') voltarParaHoje(); else mudarMes(Number(d.mes) * (simulador.aba === 'mes' ? 1 : 12));
      renderizar();
    } else if (d.aba) { simulador.aba = d.aba; renderizar(); }
    else if (d.irMes) { estado.mes = Number(d.irMes); simulador.aba = 'mes'; renderizar(); scrollTo(0, 0); }
    else if (d.editar) editar(d.editar);
    else if (d.linha) abrirLinha(d.linha);
    else if (d.cai) abrirRecebimento(d.cai);
    else if (d.projecao) abrirProjecao(daFase(), { ano: estado.ano, mes: estado.mes, tipo: d.projecao });
    else if (b.hasAttribute('data-regras')) abrirRegrasNoPerfil();
    else if (b.hasAttribute('data-recibo')) imprimirRecibo(daFase());
    else if (b.hasAttribute('data-zerar')) abrir(confirmarZerar(), 'Voltar ao padrão');
  });
  ligarSeparar(raiz, todos, renderizar);
  renderizar();
}

/** Abre o Salário já na aba do mês (vindo do Início ou do Extrato). */
export const verMesNoSalario = () => { simulador.aba = 'mes'; };
