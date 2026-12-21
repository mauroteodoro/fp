// Salário (dez/2026): o simulador de holerite do app antigo, no desenho do Norte.
// Três abas: o mês (recibo em blocos: salário, horas extras, 13º, férias e
// descontos, cada um com seu "Editar"), o 13º do ano (1ª e 2ª parcelas e a média
// de horas extras) e o ano mês a mês. Mudar um valor só simula; "Salvar" grava a
// projeção do mês, que o Início usa. Contas em motor/holerite.js e motor/decimo.js.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado, mudarMes, voltarParaHoje } from '../ui/estado.js';
import { calcularFolha, entradaDoMes, salvarProjecao, zerarProjecao, salvarDecimo, QTD_DESCONTOS } from '../motor/holerite.js';
import { calcularDecimo, mediaDoAno, mediaDasFerias, avosDe } from '../motor/decimo.js';
import { salvarPerfil } from '../motor/ajustes.js';
import { paraNumero, formatarNumero, formatarMoeda, arredondar } from '../motor/dinheiro.js';
import { chaveMesBarra, dataBR, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const CIDADES = ['Iperó - SP', 'Sorocaba - SP'];
const ABAS = { mes: 'Mês', decimo: '13º', ano: 'Ano' };
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dataCurta = (d) => `${d.getDate()} de ${nomeMesCurto(d.getMonth())}`;
const nHoras = (n) => String(arredondar(n)).replace('.', ',');

let aba = 'mes';
/** Valores mudados e ainda não salvos, por mês ("MM/AAAA" → entrada). */
let rascunhos = new Map();

const entradaDe = (dados, ano, mes) => rascunhos.get(chaveMesBarra(ano, mes)) || entradaDoMes(dados, ano, mes);
const calcular = (dados, ano, mes) => calcularFolha(entradaDe(dados, ano, mes), dados, ano, mes);
/** Tem algo a salvar: mexeu, nunca salvou ou o cálculo de hoje difere do salvo. */
const pendente = (dados, calc, ano, mes) => calc.clt && (rascunhos.has(chaveMesBarra(ano, mes)) || !calc.salvo || calc.diferencas.length > 0);

// ---------- Peças ----------

const linhaValor = (rotulo, v, sinal, nota) => html`
  <li><span>${rotulo}${nota ? html`<small>${nota}</small>` : ''}</span><b class="${sinal > 0 ? 'entra' : sinal < 0 ? 'sai' : ''}">${sinal > 0 ? '+' : sinal < 0 ? '−' : ''}${valor(v)}</b></li>`;

const linhas = (lista, notas = {}) => lista.map((l) => linhaValor(l.rotulo, l.valor, l.tipo === 'provento' ? 1 : -1, notas[l.rotulo]));

/** Bloco do recibo: título, total, linhas e o botão de editar. */
function bloco({ id, titulo, total, corpo, vazio, editar = 'Editar' }) {
  return html`
  <section class="sal-bloco" data-bloco="${id}">
    <header class="sal-bloco__topo">
      <h2>${titulo}</h2>
      <button type="button" class="ini-mais sal-editar" data-editar="${id}" aria-label="${vazio ? 'Adicionar' : editar}: ${titulo}">${icone(vazio ? 'mais' : editar === 'Editar' ? 'editar' : 'seta', 14)}<span class="rot">${vazio ? 'Adicionar' : editar}</span></button>
    </header>
    ${vazio ? html`<p class="sal-vazio">${vazio}</p>` : html`<ul class="sal-linhas">${corpo}${total === undefined ? '' : html`<li class="sal-linhas__total"><span>Total</span><b class="${total < 0 ? 'sai' : 'entra'}">${valor(total)}</b></li>`}</ul>`}
  </section>`;
}

// ---------- Aba Mês ----------

function resumoMes(calc) {
  const oculto = valoresOcultos();
  return html`
  <div class="ext-saldo">
    <div class="ext-saldo__topo">
      <span>${calc.clt ? 'Líquido' : 'Sobra'} de ${nomeMes(estado.mes)}</span>
      <button type="button" class="ext-olho" data-olho aria-pressed="${oculto}" aria-label="${oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(oculto ? 'olhoFechado' : 'olho', 20)}</button>
    </div>
    <div class="ext-saldo__valor ${calc.liquido < 0 ? 'negativo' : ''}">${valorGrande(calc.liquido)}</div>
    <dl class="ext-saldo__partes ${calc.vale > 0 ? '' : 'sal-partes--2'}">
      <div class="entra"><dt>${icone('entrada', 14)}<span class="rot">Proventos</span></dt><dd>${valor(calc.proventos)}</dd></div>
      <div class="sai"><dt>${icone('saida', 14)}<span class="rot">Descontos</span></dt><dd>${valor(calc.descontos)}</dd></div>
      ${calc.vale > 0 ? html`<div><dt>Vale no dia ${calc.datas.vale.getDate()}</dt><dd>${valor(calc.vale)}</dd></div>` : ''}
    </dl>
  </div>`;
}

function avisoSalvar(dados, calc) {
  if (!pendente(dados, calc, estado.ano, estado.mes)) return '';
  const mexeu = rascunhos.has(chaveMesBarra(estado.ano, estado.mes));
  const texto = mexeu && calc.salvo ? 'Você mudou valores. O Início só usa depois de salvar.'
    : calc.salvo ? 'O cálculo de hoje dá um valor diferente do que está salvo.'
      : `${maiuscula(nomeMes(estado.mes))} ainda não está salvo. Salve para o Início usar estes valores.`;
  return html`
  <div class="sal-aviso" role="status">
    <p>${texto}</p>
    ${calc.diferencas.length ? html`<ul>${calc.diferencas.map((d) => html`<li>${d.rotulo} <b class="${d.valor > 0 ? 'entra' : 'sai'}">${d.valor > 0 ? '+' : '−'}${valor(Math.abs(d.valor))}</b></li>`)}</ul>` : ''}
    ${mexeu ? html`<button type="button" class="sal-link" data-descartar>Desfazer mudanças</button>` : ''}
  </div>`;
}

/** Quando cada parte do dinheiro do mês cai na conta. */
function quandoCai(calc, entrada) {
  if (!calc.clt) return '';
  const { decimo, datas } = calc;
  const itens = [{ d: datas.salario, nome: 'Salário', nota: '5º dia útil', v: calc.liquido - calc.liquido13 - calc.liquidoFerias }];
  if (calc.vale > 0.005) itens.push({ d: datas.vale, nome: 'Vale', nota: datas.motivoVale ? maiuscula(datas.motivoVale) : 'Dia 20', v: calc.vale });
  if (calc.tem13) {
    const primeira = estado.mes === 10;
    itens.push({ d: primeira ? decimo.datas.parcela1 : decimo.datas.parcela2, ate: true, nome: `13º, ${primeira ? '1ª' : '2ª'} parcela`, nota: primeira ? 'Sem descontos' : 'Já com INSS e IRRF', v: calc.liquido13 });
  }
  if (entrada.ferias.ativa) {
    itens.push({ d: new Date(estado.ano, estado.mes, (parseInt(entrada.ferias.inicio, 10) || 1) - 2), ate: true, nome: 'Férias', nota: '2 dias antes de começar', v: calc.liquidoFerias });
  }
  itens.sort((a, b) => a.d - b.d);
  return html`
  <section class="sal-bloco">
    <header class="sal-bloco__topo"><h2>Quando cai</h2></header>
    <ul class="ext-lista">${itens.map((i) => html`
      <li class="sal-cai">
        <span class="ext-linha__data" aria-hidden="true"><b>${i.d.getDate()}</b><small>${nomeMesCurto(i.d.getMonth())}</small></span>
        <span class="ext-linha__texto"><b>${i.nome}</b><small>${i.ate ? 'Até ' : ''}${SEMANA[i.d.getDay()]} · ${i.nota}</small></span>
        <b class="${i.v < 0 ? 'sai' : 'entra'}">${valor(i.v)}</b>
      </li>`)}
    </ul>
  </section>`;
}

function reciboMes(dados, calc, e) {
  const de = (...g) => calc.linhas.filter((l) => g.includes(l.grupo));
  const soma = (xs) => xs.reduce((s, l) => s + (l.tipo === 'provento' ? l.valor : -l.valor), 0);
  if (!calc.clt) {
    return html`
    ${bloco({ id: 'salario', titulo: 'Faturamento', corpo: linhas(de('salario', 'extras')), total: soma(de('salario', 'extras')) })}
    ${bloco({ id: 'descontos', titulo: 'Custos e despesas', corpo: linhas(de('outros')), vazio: de('outros').length ? '' : 'Nenhum custo informado neste mês.' })}
    <p class="ini-nota">No PJ a tela só simula, como no app antigo: nada é salvo.</p>`;
  }
  const ehHora = (l) => l.rotulo.startsWith('Horas extras') || l.rotulo.startsWith('DSR');
  const bonus = de('extras').filter((l) => !ehHora(l));
  const horas = de('extras').filter(ehHora);
  const ap = e.apurado;
  const feriados = ap.feriados.filter((f) => !f.noSabado);
  const salario = [...de('salario'), ...bonus];
  const descontos = de('impostos', 'vale', 'beneficios', 'outros');
  return html`
  ${bloco({ id: 'salario', titulo: 'Salário', corpo: linhas(salario, { 'Salário base': `Trabalho de ${nomeMes(ap.mes)}` }), total: bonus.length ? soma(salario) : undefined })}
  ${bloco({ id: 'horas', titulo: 'Horas extras', vazio: horas.length ? '' : `Nenhuma hora extra de ${nomeMes(ap.mes)}.`, total: soma(horas),
    corpo: linhas(horas, { 'Horas extras 50%': `${nHoras(paraNumero(e.ext50))} h`, 'Horas extras 100%': `${nHoras(paraNumero(e.ext100))} h`, 'DSR sobre extras': `${ap.dsr} dias de descanso em ${nomeMes(ap.mes)}` }) })}
  ${calc.tem13 ? bloco({ id: 'decimo', titulo: `13º salário · ${estado.mes === 10 ? '1ª' : '2ª'} parcela`, editar: 'Ver o 13º', corpo: linhas(de('decimo')), total: calc.liquido13 }) : ''}
  ${bloco({ id: 'ferias', titulo: 'Férias', corpo: linhas(de('ferias')), total: calc.liquidoFerias, vazio: de('ferias').length ? '' : `Sem férias em ${nomeMes(estado.mes)}.` })}
  ${bloco({ id: 'descontos', titulo: 'Descontos', corpo: linhas(descontos, { 'Vale (adiantamento)': 'Já recebido no mês anterior' }), total: soma(descontos) })}
  <dl class="sal-fecho">
    <div><dt>Proventos</dt><dd class="entra">${valor(calc.proventos)}</dd></div>
    <div><dt>Descontos</dt><dd class="sai">−${valor(calc.descontos)}</dd></div>
    <div class="sal-fecho__liquido"><dt>Líquido a receber</dt><dd class="${calc.liquido < 0 ? 'sai' : 'entra'}">${valor(calc.liquido)}</dd></div>
  </dl>
  <p class="ini-nota">Mês trabalhado: ${nomeMes(ap.mes)}, com ${ap.uteis} dias úteis e ${ap.dsr} de descanso${feriados.length ? ` (feriados: ${feriados.map((f) => `${f.dia}, ${f.nome}`).join('; ')})` : ''}.</p>`;
}

function acoesMes(calc) {
  return html`
  <div class="sal-acoes">
    <button type="button" class="botao botao--vidro" data-editar="perfil">${icone('ajuste', 18)}<span class="rot">Dados do trabalho</span></button>
    <button type="button" class="botao botao--vidro" data-recibo>${icone('documento', 18)}<span class="rot">Recibo em PDF</span></button>
    ${calc.clt && calc.salvo ? html`<button type="button" class="botao botao--fantasma" data-zerar>${icone('lixeira', 16)}<span class="rot">Zerar ${nomeMes(estado.mes)}</span></button>` : ''}
  </div>`;
}

function abaMes(dados) {
  const e = entradaDe(dados, estado.ano, estado.mes);
  const calc = calcular(dados, estado.ano, estado.mes);
  return html`${resumoMes(calc)}${avisoSalvar(dados, calc)}${quandoCai(calc, e)}${reciboMes(dados, calc, e)}${acoesMes(calc)}`;
}

// ---------- Aba 13º ----------

const frasesParcela1 = {
  informada: 'Valor que você informou',
  novembro: 'Valor salvo em novembro',
  metade: 'Metade do 13º, sem descontos',
};

function abaDecimo(dados) {
  const { ano } = estado;
  const d = calcular(dados, ano, 11).decimo;
  const params = dados.decimoTerceiro?.[ano] || {};
  const auto = mediaDoAno(dados.configHolerite, ano, d.avos);
  const oculto = valoresOcultos();
  const m = d.media;
  const sugerir = auto.comHoras > 0 && !m.total;
  return html`
  <div class="ext-saldo">
    <div class="ext-saldo__topo"><span>13º líquido de ${ano}</span>
      <button type="button" class="ext-olho" data-olho aria-pressed="${oculto}" aria-label="${oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(oculto ? 'olhoFechado' : 'olho', 20)}</button></div>
    <div class="ext-saldo__valor">${valorGrande(d.liquido)}</div>
    <dl class="ext-saldo__partes sal-partes--2">
      <div class="entra"><dt>${icone('entrada', 14)}<span class="rot">Bruto</span></dt><dd>${valor(d.total)}</dd></div>
      <div class="sai"><dt>${icone('saida', 14)}<span class="rot">INSS e IRRF</span></dt><dd>${valor(d.inss + d.irrf)}</dd></div>
    </dl>
  </div>
  ${sugerir ? html`
  <div class="sal-aviso"><p>Você salvou horas extras em ${auto.comHoras} ${auto.comHoras === 1 ? 'mês' : 'meses'} de ${ano}. A média delas também entra no 13º.</p>
    <button type="button" class="sal-link" data-editar="decimo-media">Usar a média</button></div>` : ''}
  <section class="sal-bloco">
    <header class="sal-bloco__topo"><h2>1ª parcela</h2><span class="sal-prazo">Até ${dataCurta(d.datas.parcela1)}</span></header>
    <ul class="sal-linhas">${linhaValor('Valor a receber', d.parcela1, 1, frasesParcela1[d.origemParcela1])}</ul>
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
  ${bloco({ id: 'decimo-media', titulo: 'Média de horas extras', total: m.total, vazio: m.total ? '' : 'Sem média no 13º. Coloque se você fez hora extra no ano.',
    corpo: m.direto ? linhaValor('Média do holerite', m.total, 1, 'Valor que você informou') : [
      linhaValor('Horas extras', m.horas, 1, [params.media50 ? `${nHoras(params.media50)} h a 50%` : '', params.media100 ? `${nHoras(params.media100)} h a 100%` : ''].filter(Boolean).join(' + ') + ' por mês'),
      linhaValor('Descanso (DSR)', m.dsr, 1),
    ] })}
  ${bloco({ id: 'decimo', titulo: 'Como chega no bruto', corpo: [
    linhaValor('Salário', d.salario, 1, d.avos === 12 ? 'Ano inteiro' : `${d.avos} de 12 meses`),
    m.total ? linhaValor('Média de horas extras', d.mediaNoTotal, 1, d.avos === 12 ? '' : `${d.avos} de 12 meses`) : '',
  ], total: d.total })}
  <p class="ini-nota">O 13º entra no mês em que é pago: a 1ª parcela em novembro e a 2ª em dezembro.</p>`;
}

// ---------- Aba Ano ----------

function abaAno(dados, hoje) {
  const { ano } = estado;
  const meses = Array.from({ length: 12 }, (_, mes) => ({ mes, calc: calcular(dados, ano, mes), mexeu: rascunhos.has(chaveMesBarra(ano, mes)) }));
  const total = meses.reduce((s, m) => s + m.calc.liquido + m.calc.vale, 0);
  const salvos = meses.filter((m) => m.calc.salvo).length;
  return html`
  <div class="ext-saldo">
    <div class="ext-saldo__topo"><span>Recebido e previsto em ${ano}</span></div>
    <div class="ext-saldo__valor">${valorGrande(total)}</div>
    <p class="suave pequeno">${meses[0].calc.clt ? `Salário, vale, férias e 13º. ${salvos} de 12 meses salvos; os outros usam o salário dos dados do trabalho.` : 'Faturamento menos custos.'}</p>
  </div>
  <ul class="ini-meses">${meses.map(({ mes, calc, mexeu }) => {
    const partes = [calc.vale > 0.005 ? 'com vale' : '', calc.tem13 ? `${mes === 10 ? '1ª' : '2ª'} parcela do 13º` : '', calc.liquidoFerias > 0.005 ? 'férias' : ''].filter(Boolean).join(', ');
    return html`
    <li><button type="button" class="ini-mes" data-ir-mes="${mes}">
      <span class="ini-mes__nome"><b>${maiuscula(nomeMes(mes))}</b>${ano === hoje.getFullYear() && mes === hoje.getMonth() ? html`<em class="ini-mes__etq">Agora</em>` : ''}${mexeu ? html`<em class="ini-mes__etq ini-mes__etq--aviso">Não salvo</em>` : ''}</span>
      <span class="ini-mes__fim ${calc.liquido + calc.vale < 0 ? 'sai' : ''}">${valor(calc.liquido + calc.vale)}</span>
      <span class="ini-mes__conta">${!calc.clt ? 'Simulação' : calc.salvo ? 'Salvo' : 'Estimativa'}${partes ? ` · ${partes}` : ''}</span>
      <span class="ini-mes__seta" aria-hidden="true">${icone('seta', 16)}</span>
    </button></li>`;
  })}</ul>`;
}

// ---------- Tela ----------

export function telaSalario(dados, hoje = new Date()) {
  const pj = dados.perfil.regime === 'PJ';
  if (pj && aba === 'decimo') aba = 'mes';
  const porAno = aba !== 'mes';
  const atual = estado.ano === hoje.getFullYear() && (porAno || estado.mes === hoje.getMonth());
  const calc = aba === 'mes' ? calcular(dados, estado.ano, estado.mes) : null;
  return html`
  <section class="extrato salario">
    <header class="extrato__topo">
      <h1 class="extrato__titulo">Salário</h1>
      <button type="button" class="ext-hoje" data-mes="hoje" ${atual ? html`hidden aria-hidden="true" tabindex="-1"` : ''}>${icone('calendario', 16)}<span class="rot">Hoje</span></button>
    </header>
    <div class="ext-abas sal-abas" role="tablist" aria-label="Ver">
      ${Object.entries(ABAS).filter(([id]) => !(pj && id === 'decimo')).map(([id, nome]) => html`<button type="button" role="tab" class="ext-aba" data-aba="${id}" aria-selected="${id === aba}">${nome}</button>`)}
    </div>
    <div class="ext-mes" role="group" aria-label="${porAno ? 'Ano exibido' : 'Mês exibido'}">
      <button type="button" class="ext-mes__seta" data-mes="-1" aria-label="${porAno ? 'Ano anterior' : 'Mês anterior'}">${icone('voltar', 20)}</button>
      <span class="ext-mes__nome" aria-live="polite">${porAno ? estado.ano : html`${maiuscula(nomeMes(estado.mes))} <span class="suave">${estado.ano}</span>`}</span>
      <button type="button" class="ext-mes__seta" data-mes="1" aria-label="${porAno ? 'Próximo ano' : 'Próximo mês'}">${icone('seta', 20)}</button>
    </div>
    ${aba === 'mes' ? abaMes(dados) : aba === 'decimo' ? abaDecimo(dados) : abaAno(dados, hoje)}
  </section>
  ${calc && pendente(dados, calc, estado.ano, estado.mes) ? html`<button type="button" class="botao-novo" data-salvar>${icone('pagar', 20)}<span class="rot">Salvar ${nomeMes(estado.mes)}</span></button>` : ''}`;
}

// ---------- Folhas ----------

const campoMoeda = (nome, rotulo, v, { dica, exemplo = '0,00' } = {}) => html`
  <label class="campo"><span>${rotulo}</span><div class="campo__caixa"><small>R$</small><input name="${nome}" inputmode="numeric" data-moeda value="${v ? formatarNumero(v) : ''}" placeholder="${exemplo}" autocomplete="off"></div>${dica ? html`<small class="suave">${dica}</small>` : ''}</label>`;
const campoNumero = (nome, rotulo, v, sufixo) => html`
  <label class="campo"><span>${rotulo}</span><div class="campo__caixa"><input name="${nome}" inputmode="decimal" data-numero value="${v ? nHoras(v) : ''}" placeholder="0" autocomplete="off"><small>${sufixo}</small></div></label>`;
const campoTexto = (nome, rotulo, v, exemplo) => html`
  <label class="campo"><span>${rotulo}</span><input name="${nome}" value="${v || ''}" placeholder="${exemplo}" autocomplete="off"></label>`;
const segmento = (nome, opcoes, atual) => html`
  <div class="segmento" role="radiogroup">${opcoes.map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="${nome}" value="${v}" ${v === atual ? 'checked' : ''}><span>${t}</span></label>`)}</div>`;

const folhaForm = (id, titulo, corpo, botao, { previa = true, intro } = {}) => html`
  <form class="form-lanc" data-form-sal="${id}" novalidate>
    <header class="folha__topo"><h2 class="sal-folha-titulo">${titulo}</h2><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    ${intro ? html`<p class="suave pequeno">${intro}</p>` : ''}
    ${corpo}
    ${previa ? html`<p class="sal-previa" data-previa role="status"></p>` : ''}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${botao}</button></div>
  </form>`;

/** Horas da média, com o botão que preenche a partir das projeções salvas. */
function camposMedia(m, auto, explica) {
  return html`
    <div class="duas">
      ${campoNumero('media50', 'Média a 50%', m.media50, 'h/mês')}
      ${campoNumero('media100', 'Média a 100%', m.media100, 'h/mês')}
    </div>
    ${auto.comHoras ? html`<button type="button" class="botao botao--vidro botao--p" data-usar-media data-m50="${auto.media50}" data-m100="${auto.media100}">Usar a média dos meses salvos: ${nHoras(auto.media50 + auto.media100)} h</button>
    <p class="suave pequeno">${explica} Mês sem projeção salva conta como zero hora.</p>` : ''}
    ${campoMoeda('mediaValor', 'Ou o valor em reais que veio no holerite', m.mediaValor, { dica: 'Se preencher, ele vale no lugar das horas.' })}`;
}

const FORMS = {
  salario: (e, dados) => (dados.perfil.regime === 'PJ'
    ? folhaForm('salario', 'Faturamento', html`${campoMoeda('bruto', 'Faturamento bruto', e.bruto)}<div class="duas">${campoTexto('bonusNome', 'Receita extra', e.bonusNome, 'Nome')}${campoMoeda('bonusVal', 'Valor', e.bonusVal)}</div>`, 'Aplicar')
    : folhaForm('salario', 'Salário', html`
      ${campoMoeda('bruto', `Salário bruto de ${nomeMes(e.apurado.mes)}`, e.bruto)}
      ${campoNumero('horas', 'Jornada', e.horas, 'h/mês')}
      <div class="duas">${campoTexto('bonusNome', 'Bônus', e.bonusNome, 'PLR, prêmio…')}${campoMoeda('bonusVal', 'Valor', e.bonusVal)}</div>`, 'Aplicar')),
  horas: (e) => folhaForm('horas', 'Horas extras', html`
    <div class="duas">${campoNumero('ext50', 'A 50%', e.ext50, 'horas')}${campoNumero('ext100', 'A 100%', e.ext100, 'horas')}</div>`, 'Aplicar', { intro: `Feitas em ${nomeMes(e.apurado.mes)}. O descanso (DSR) é calculado sozinho.` }),
  ferias: (e, dados) => folhaForm('ferias', 'Férias', html`
    <label class="interruptor"><span><b>Férias em ${nomeMes(estado.mes)}</b><small>Soma férias e 1/3; os dias que passam para o mês seguinte saem do salário</small></span><input type="checkbox" name="ferias" ${e.ferias.ativa ? 'checked' : ''}><i></i></label>
    <div class="sal-grupo" data-se-ferias ${e.ferias.ativa ? '' : 'hidden'}>
      <div class="duas">${campoNumero('feriasDias', 'Dias', e.ferias.dias, 'dias')}${campoNumero('feriasInicio', 'Começam no dia', e.ferias.inicio, `/${String(estado.mes + 1).padStart(2, '0')}`)}</div>
      <h3 class="ini-sub">Média de horas extras nas férias</h3>
      ${camposMedia(e.ferias, mediaDasFerias(dados.configHolerite, estado.ano, estado.mes), 'Soma das horas dos 12 holerites anteriores, dividida por 12.')}
    </div>`, 'Aplicar'),
  descontos: (e, dados) => (dados.perfil.regime === 'PJ'
    ? folhaForm('descontos', 'Custos e despesas', campoMoeda('despesasPJ', 'Total do mês', e.despesasPJ), 'Aplicar')
    : folhaForm('descontos', 'Descontos', html`
      <div class="duas">${campoMoeda('convMed', 'Convênio médico', e.convMed)}${campoMoeda('convOdo', 'Odontológico', e.convOdo)}</div>
      ${campoNumero('fretadoPct', 'Fretado', e.fretadoPct, '% do salário')}
      <h3 class="ini-sub">Outros descontos</h3>
      ${Array.from({ length: QTD_DESCONTOS }, (_, i) => html`<div class="duas">${campoTexto(`descNome${i + 1}`, `Desconto ${i + 1}`, e.descontos[i].nome, 'Falta, farmácia…')}${campoMoeda(`descVal${i + 1}`, 'Valor', e.descontos[i].valor)}</div>`)}`,
    'Aplicar', { intro: 'INSS, IRRF e vale são calculados sozinhos.' })),
};

function formDecimo(dados, soMedia) {
  const { ano } = estado;
  const p = dados.decimoTerceiro?.[ano] || {};
  const media = html`
    <h3 class="ini-sub">Média de horas extras</h3>
    ${camposMedia(p, mediaDoAno(dados.configHolerite, ano, avosDe(p.avos)), `Horas feitas de janeiro a novembro de ${ano}, divididas pelos meses trabalhados até novembro.`)}`;
  const resto = html`
    ${campoNumero('avos', `Meses trabalhados em ${ano}`, avosDe(p.avos), 'de 12')}
    ${campoMoeda('parcela1', '1ª parcela que você já recebeu (opcional)', p.parcela1, { exemplo: 'Metade do 13º', dica: 'A 2ª parcela é o 13º inteiro menos este valor.' })}`;
  return folhaForm('decimo', `13º de ${ano}`, soMedia ? html`${media}${resto}` : html`${resto}${media}`, 'Salvar 13º', { intro: 'Ao salvar, novembro e dezembro já salvos são recalculados, menos os meses que já passaram.' });
}

function formTrabalho(p) {
  const pj = p.regime === 'PJ';
  return folhaForm('perfil', 'Dados do trabalho', html`
    <div class="campo"><span>Regime</span>${segmento('regime', [['CLT', 'CLT'], ['PJ', 'Autônomo (PJ)']], pj ? 'PJ' : 'CLT')}</div>
    <div class="campo" data-so-clt ${pj ? 'hidden' : ''}><span>Recebe vale (40% do salário)?</span>${segmento('temVale', [['Sim', 'Sim, dia 20'], ['Não', 'Não']], p.temVale === 'Não' ? 'Não' : 'Sim')}</div>
    ${campoMoeda('salario', pj ? 'Faturamento mensal' : 'Salário bruto', paraNumero(p.salario))}
    <div class="duas" data-so-clt ${pj ? 'hidden' : ''}>${campoNumero('horas', 'Jornada', paraNumero(p.horas) || 220, 'h/mês')}${campoNumero('dependentes', 'Dependentes', paraNumero(p.dependentes), '')}</div>
    <label class="campo"><span>Cidade (para os feriados)</span><select name="cidade">${CIDADES.map((c) => html`<option ${c === (p.cidade || CIDADES[0]) ? 'selected' : ''}>${c}</option>`)}</select></label>`,
  'Salvar', { previa: false, intro: 'Valem para os meses sem projeção salva. Se o salário mudar, os meses já salvos depois do que você está vendo recebem o novo bruto; confira e salve cada um.' });
}

const confirmarZerar = () => html`
  <header class="folha__topo"><span class="etiqueta etiqueta--perigo">Zerar</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">Zerar ${nomeMes(estado.mes)}?</h2>
  <p class="suave">A projeção salva deste mês é apagada e o Início passa a contar só o que está lançado no Extrato.</p>
  <div class="folha__acoes"><button type="button" class="botao botao--perigo-cheio" data-confirmar-zerar>${icone('lixeira', 18)}<span class="rot">Zerar</span></button></div>`;

/** Lê só os campos que a folha tem; o resto da entrada fica como está. */
function lerForm(form, e) {
  const el = form.elements;
  const v = (n) => el[n]?.value ?? '';
  const nova = { ...e };
  for (const n of ['bruto', 'horas', 'bonusVal', 'ext50', 'ext100', 'convMed', 'convOdo', 'fretadoPct', 'despesasPJ']) if (el[n]) nova[n] = paraNumero(v(n));
  if (el.bonusNome) nova.bonusNome = v('bonusNome').trim();
  if (el.descVal1) nova.descontos = e.descontos.map((_, i) => ({ nome: v(`descNome${i + 1}`).trim(), valor: paraNumero(v(`descVal${i + 1}`)) }));
  if (el.ferias) {
    nova.ferias = {
      ativa: el.ferias.checked,
      dias: Math.min(30, Math.max(1, parseInt(v('feriasDias'), 10) || 30)),
      inicio: Math.min(new Date(estado.ano, estado.mes + 1, 0).getDate(), Math.max(1, parseInt(v('feriasInicio'), 10) || 1)),
      media50: paraNumero(v('media50')), media100: paraNumero(v('media100')), mediaValor: paraNumero(v('mediaValor')),
    };
  }
  return nova;
}
const lerDecimo = (form) => Object.fromEntries(['avos', 'media50', 'media100', 'mediaValor', 'parcela1'].map((n) => [n, paraNumero(form.elements[n].value)]));

const mascara = (input) => {
  const d = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  input.value = d ? formatarNumero(parseInt(d, 10) / 100) : '';
};

// ---------- Recibo para imprimir ou salvar em PDF ----------

function imprimirRecibo(dados) {
  const calc = calcular(dados, estado.ano, estado.mes);
  const pendencia = pendente(dados, calc, estado.ano, estado.mes);
  let folha = document.getElementById('impressao');
  if (!folha) { folha = document.createElement('div'); folha.id = 'impressao'; document.body.append(folha); }
  montar(folha, html`
    <h1>Recibo de pagamento</h1>
    <p>${dados.perfil.nome || ''}${dados.perfil.nome ? ' · ' : ''}${maiuscula(nomeMes(estado.mes))} de ${estado.ano}${pendencia ? ' · simulação não salva' : ''}</p>
    <table>${calc.linhas.map((l) => html`<tr><td>${l.rotulo}</td><td>${l.tipo === 'provento' ? '+' : '−'} ${formatarMoeda(l.valor)}</td></tr>`)}
      <tr class="total"><td>Proventos</td><td>${formatarMoeda(calc.proventos)}</td></tr>
      <tr class="total"><td>Descontos</td><td>${formatarMoeda(calc.descontos)}</td></tr>
      <tr class="liquido"><td>${calc.clt ? 'Líquido a receber' : 'Sobra do mês'}</td><td>${formatarMoeda(calc.liquido)}</td></tr></table>
    <small>Gerado pelo Norte em ${dataBR(new Date())}. É uma simulação, não substitui o holerite da empresa.</small>`);
  window.print();
}

// ---------- Interação ----------

export function montarSalario(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let folha = null;
  // Rascunhos são da pessoa que está dentro: outra conta começa do zero.
  if (rascunhos.dono !== dados.uid) { rascunhos = new Map(); rascunhos.dono = dados.uid; }
  const renderizar = () => montar(raiz, telaSalario(dados, new Date()));
  const chave = () => chaveMesBarra(estado.ano, estado.mes);
  const brutos = () => ({
    perfil: dados.perfil,
    configHolerite: dados.brutos.raiz.configHolerite || {},
    saldoBaseMensal: dados.brutos.raiz.saldoBaseMensal || {},
    decimoTerceiro: dados.brutos.raiz.decimoTerceiro || {},
  });

  async function gravar(campos, mensagem) {
    try { await gravarRaiz(dados, campos); avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    }
  }

  function previa(form) {
    const alvoPrevia = form.querySelector('[data-previa]');
    if (!alvoPrevia) return;
    if (form.dataset.formSal === 'decimo') {
      const e = entradaDe(dados, estado.ano, 11);
      const d = calcularDecimo({ bruto: paraNumero(e.bruto), horas: e.horas }, lerDecimo(form), { perfil: dados.perfil, parcela1Salva: dados.configHolerite[chaveMesBarra(estado.ano, 10)]?.valor13 }, estado.ano);
      montar(alvoPrevia, html`1ª parcela <b>${valor(d.parcela1)}</b> · 2ª líquida <b>${valor(d.parcela2Liquida)}</b>`);
      return;
    }
    const calc = calcularFolha(lerForm(form, entradaDe(dados, estado.ano, estado.mes)), dados, estado.ano, estado.mes);
    montar(alvoPrevia, html`${calc.clt ? 'Líquido' : 'Sobra'} de ${nomeMes(estado.mes)}: <b>${valor(calc.liquido)}</b>`);
  }

  function abrir(conteudo, rotulo) {
    folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
    const { corpo } = folha;
    corpo.addEventListener('input', (e) => {
      const el = e.target;
      if (el.matches('[data-moeda]')) mascara(el);
      if (el.matches('[data-numero]')) el.value = el.value.replace(/[^\d.,]/g, '').replace('.', ',').slice(0, 6);
      if (el.name === 'ferias') corpo.querySelector('[data-se-ferias]').hidden = !el.checked;
      if (el.name === 'regime') corpo.querySelectorAll('[data-so-clt]').forEach((x) => { x.hidden = el.value === 'PJ'; });
      previa(el.form);
    });
    corpo.addEventListener('submit', aoEnviar);
    const form = corpo.querySelector('form');
    if (form) previa(form);
  }

  function editar(id) {
    if (id === 'decimo' && aba === 'mes') { aba = 'decimo'; renderizar(); scrollTo(0, 0); return; }
    if (id.startsWith('decimo')) abrir(formDecimo(dados, id === 'decimo-media'), '13º salário');
    else if (id === 'perfil') abrir(formTrabalho(dados.perfil), 'Dados do trabalho');
    else abrir(FORMS[id](entradaDe(dados, estado.ano, estado.mes), dados), 'Editar');
  }

  async function aoEnviar(ev) {
    ev.preventDefault();
    const form = ev.target;
    const botao = form.querySelector('[type=submit]');
    const id = form.dataset.formSal;
    if (id === 'decimo') {
      const { campos, meses } = salvarDecimo(lerDecimo(form), brutos(), estado.ano, new Date());
      botao.disabled = true;
      if (await gravar(campos, meses.length ? `13º salvo; ${meses.map(nomeMes).join(' e ')} ${meses.length > 1 ? 'recalculados' : 'recalculado'}.` : '13º salvo.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else if (id === 'perfil') {
      const v = (n) => form.querySelector(`[name=${n}]:checked`)?.value ?? form.elements[n].value;
      const antes = dados.brutos.raiz.perfil || dados.perfil;
      const r = salvarPerfil({ nome: antes.nome, regime: v('regime'), temVale: v('regime') === 'PJ' ? (antes.temVale || 'Sim') : v('temVale'), cidade: v('cidade'), salario: v('salario'), horas: v('horas') || '220', dependentes: String(parseInt(v('dependentes'), 10) || 0) },
        { ...brutos(), perfil: antes }, estado.ano, estado.mes);
      const campos = { perfil: { ...antes, ...r.perfil, email: antes.email ?? '', foto: antes.foto ?? '' } };
      if (r.mesesVale || r.mesesSalario) { campos.configHolerite = r.configHolerite; campos.saldoBaseMensal = r.saldoBaseMensal; }
      botao.disabled = true;
      if (await gravar(campos, 'Dados do trabalho salvos.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else {
      rascunhos.set(chave(), lerForm(form, entradaDe(dados, estado.ano, estado.mes)));
      folha?.fechar();
      renderizar();
    }
  }

  async function aoClicarFolha(e, fl) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-usar-media')) {
      const form = b.form;
      form.elements.media50.value = Number(b.dataset.m50) ? nHoras(Number(b.dataset.m50)) : '';
      form.elements.media100.value = Number(b.dataset.m100) ? nHoras(Number(b.dataset.m100)) : '';
      form.elements.mediaValor.value = '';
      previa(form);
    } else if (b.hasAttribute('data-confirmar-zerar')) {
      b.disabled = true;
      if (await gravar(zerarProjecao(brutos(), estado.ano, estado.mes), `${maiuscula(nomeMes(estado.mes))} zerado.`)) { rascunhos.delete(chave()); fl.fechar(); renderizar(); } else b.disabled = false;
    }
  }

  async function salvarMes(botao) {
    const e = entradaDe(dados, estado.ano, estado.mes);
    const ctx = brutos();
    const novo = salvarProjecao(calcularFolha(e, ctx, estado.ano, estado.mes), e, ctx, estado.ano, estado.mes);
    const k = chave();
    botao.disabled = true;
    if (await gravar(novo, `${maiuscula(nomeMes(estado.mes))} salvo. O Início já usa estes valores.`)) { rascunhos.delete(k); renderizar(); } else botao.disabled = false;
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.mes) {
      if (d.mes === 'hoje') voltarParaHoje(); else mudarMes(Number(d.mes) * (aba === 'mes' ? 1 : 12));
      renderizar();
    } else if (d.aba) { aba = d.aba; renderizar(); }
    else if (d.irMes) { estado.mes = Number(d.irMes); aba = 'mes'; renderizar(); scrollTo(0, 0); }
    else if (d.editar) editar(d.editar);
    else if (b.hasAttribute('data-olho')) { alternarOcultos(); renderizar(); }
    else if (b.hasAttribute('data-descartar')) { rascunhos.delete(chave()); renderizar(); }
    else if (b.hasAttribute('data-salvar')) salvarMes(b);
    else if (b.hasAttribute('data-recibo')) imprimirRecibo(dados);
    else if (b.hasAttribute('data-zerar')) abrir(confirmarZerar(), 'Zerar');
  });
  renderizar();
}
