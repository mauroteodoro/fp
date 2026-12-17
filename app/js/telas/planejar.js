// Planejar (Fase 6): simulador de holerite com o anel do mês, orçamentos por
// categoria e despesas fixas. Cálculo em motor/holerite.js (igual ao app atual);
// gravação via dados/gravacao.js, com backup antes.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, animarContagens } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { seletorMes } from '../ui/seletor-mes.js';
import { calcularFolha, entradaDoMes, salvarProjecao, QTD_DESCONTOS } from '../motor/holerite.js';
import { fixasDoMes, gastosPorCategoria, definirTeto } from '../motor/mes.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { chaveMesBarra, chaveMesCompacta, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { alternarPago } from '../motor/acoes.js';
import { encerrarFixa, reativarFixa } from '../motor/lancamentos.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { gravarRaiz, gravarMudancas, aplicarNaMemoria } from '../dados/gravacao.js';
import { abrirLancamento } from './lancamento.js';

/** Se o Planejar pode gravar holerite e orçamentos (decisão do Mauro). */
export const PLANEJAR_GRAVA = true;

const ABAS = [['holerite', 'Holerite'], ['orcamentos', 'Orçamentos'], ['fixas', 'Fixas']];
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dataCurta = (d) => `${d.getDate()} ${nomeMesCurto(d.getMonth())}`;
const limitar = (p) => Math.max(0, Math.min(100, p));

let aba = 'holerite';
/** Rascunho do simulador: valores digitados e ainda não salvos, por mês. */
let rascunho = null;

function entradaAtual(dados) {
  const chave = chaveMesBarra(estado.ano, estado.mes);
  if (rascunho?.chave !== chave) rascunho = { chave, entrada: entradaDoMes(dados, estado.ano, estado.mes), alterado: false };
  return rascunho;
}

export function telaPlanejar(dados, hoje = new Date()) {
  return html`
  <section class="tela tela--planejar">
    <div class="mov-cabeca"><h1 class="titulo">Planejar</h1>${seletorMes(hoje)}</div>
    <div class="chips abas-planejar" role="tablist">
      ${ABAS.map(([id, t]) => html`<button type="button" role="tab" class="chip ${aba === id ? 'ativo' : ''}" aria-selected="${aba === id}" data-aba-planejar="${id}">${t}</button>`)}
    </div>
    <div data-aba-conteudo>${aba === 'holerite' ? abaHolerite(dados) : aba === 'orcamentos' ? abaOrcamentos(dados) : abaFixas(dados, hoje)}</div>
  </section>`;
}

// ---------- Holerite ----------

/** Anel: de cada real bruto, quanto vira líquido, impostos, vale e outros descontos. */
function anel(calc) {
  const total = Math.max(calc.proventos, 0.01);
  const outros = Math.max(0, calc.descontos - calc.impostos - calc.vale);
  const fatias = [
    ['liquido', 'Líquido', Math.max(0, calc.liquido)],
    ['vale', 'Vale', calc.vale],
    ['impostos', 'Impostos', calc.impostos],
    ['outros', 'Outros descontos', outros],
  ].filter(([, , v]) => v > 0.005);
  const r = 82, volta = 2 * Math.PI * r, folga = fatias.length > 1 ? 4 : 0;
  let andou = 0;
  const arcos = fatias.map(([id, , v]) => {
    const tam = (v / total) * volta;
    const arco = html`<circle class="anel__fatia anel__fatia--${id}" r="${r}" cx="100" cy="100" stroke-dasharray="${Math.max(0, tam - folga)} ${volta}" stroke-dashoffset="${-andou}"></circle>`;
    andou += tam;
    return arco;
  });
  return html`
  <div class="anel">
    <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="anel__trilho" r="${r}" cx="100" cy="100"></circle><g transform="rotate(-90 100 100)">${arcos}</g></svg>
    <div class="anel__centro"><small class="suave">${calc.clt ? 'Líquido do mês' : 'Sobra do mês'}</small><b class="${calc.liquido < 0 ? 'perigo' : ''}">${valorGrande(calc.liquido, { contar: true })}</b><small class="suave">de ${valor(calc.proventos)} brutos</small></div>
  </div>
  <ul class="anel__legenda">${fatias.map(([id, nome, v]) => html`<li><i class="anel__cor anel__cor--${id}"></i><span>${nome}</span><b>${valor(v)}</b><small class="suave">${Math.round((v / total) * 100)}%</small></li>`)}</ul>`;
}

function datasDoMes(calc, dados) {
  if (!calc.clt) return '';
  const { salario, vale, motivoVale } = calc.datas;
  const temVale = dados.perfil.temVale !== 'Não';
  return html`
  <div class="datas-hol">
    <div class="data-hol"><span class="data-hol__ic">${icone('calendario', 18)}</span><span><small class="suave">Salário · 5º dia útil</small><b>${dataCurta(salario)}, ${SEMANA[salario.getDay()]}</b></span><b class="data-hol__valor">${valor(calc.liquido)}</b></div>
    ${temVale ? html`<div class="data-hol"><span class="data-hol__ic">${icone('calendario', 18)}</span><span><small class="suave">Vale · dia 20</small><b>${dataCurta(vale)}, ${SEMANA[vale.getDay()]}</b>${motivoVale ? html`<small class="atencao-txt">${maiuscula(motivoVale)}.</small>` : ''}</span><b class="data-hol__valor">${valor(calc.vale)}</b></div>` : ''}
  </div>`;
}

function resultadoHolerite(calc, r, dados) {
  const prov = calc.linhas.filter((l) => l.tipo === 'provento');
  const desc = calc.linhas.filter((l) => l.tipo === 'desconto');
  const naoSalvo = r.alterado || !calc.salvo;
  return html`
  <article class="vidro cartao cartao--anel">
    <header class="cartao__topo"><span class="cartao__titulo">${icone('planejar', 18)}<span class="rot">${calc.clt ? 'Holerite' : 'Mês PJ'} de ${nomeMes(estado.mes)}</span></span>
      ${calc.tem13 ? html`<span class="etiqueta etiqueta--ok">13º neste mês</span>` : calc.salvo && !r.alterado ? html`<span class="etiqueta etiqueta--neutro">Projeção salva</span>` : ''}
    </header>
    <div class="anel-area">${anel(calc)}</div>
    ${datasDoMes(calc, dados)}
  </article>
  ${PLANEJAR_GRAVA && calc.clt && naoSalvo ? html`
  <div class="aviso-leve aviso-leve--acao">
    ${icone('alerta', 18)}
    <span>${calc.salvo ? 'Você mudou valores. Salve para o Início e o app atual usarem esta projeção.' : 'Este mês ainda não tem projeção salva. Salve para o Início usar estes valores.'}
      ${calc.diferencas.length ? html`<span class="difs">${calc.diferencas.map((d) => html`<span>${d.rotulo} <b class="${d.valor > 0 ? 'entra' : 'perigo'}">${d.valor > 0 ? '+' : '−'}${valor(Math.abs(d.valor))}</b></span>`)}</span>` : ''}</span>
    <button type="button" class="pilula pilula--branca" data-salvar-hol>Salvar</button>
  </div>` : ''}
  <article class="vidro cartao">
    <header class="cartao__topo"><span class="cartao__titulo">${icone('documento', 18)}<span class="rot">Detalhe</span></span></header>
    <ul class="holerite">
      ${prov.map((l) => html`<li><span>${l.rotulo}</span><b class="entra">+${valor(l.valor)}</b></li>`)}
      <li class="holerite__total"><span>Proventos</span><b>${valor(calc.proventos)}</b></li>
      ${desc.map((l) => html`<li><span>${l.rotulo}</span><b>−${valor(l.valor)}</b></li>`)}
      <li class="holerite__total"><span>Descontos</span><b>−${valor(calc.descontos)}</b></li>
      <li class="holerite__liquido"><span>${calc.clt ? 'Líquido a receber' : 'Sobra'}</span><b class="${calc.liquido < 0 ? 'perigo' : 'entra'}">${valor(calc.liquido)}</b></li>
    </ul>
  </article>`;
}

const campoMoeda = (nome, rotulo, v, dica) => html`
  <label class="campo"><span>${rotulo}</span><div class="campo__caixa"><small>R$</small><input name="${nome}" inputmode="numeric" data-moeda value="${v ? formatarNumero(v) : ''}" placeholder="0,00" autocomplete="off"></div>${dica ? html`<small class="suave">${dica}</small>` : ''}</label>`;
const campoNumero = (nome, rotulo, v, sufixo) => html`
  <label class="campo"><span>${rotulo}</span><div class="campo__caixa"><input name="${nome}" inputmode="decimal" value="${v ? String(v).replace('.', ',') : ''}" placeholder="0" autocomplete="off"><small>${sufixo}</small></div></label>`;

function formHolerite(e, dados) {
  const pj = dados.perfil.regime === 'PJ';
  const ap = e.apurado;
  const feriados = ap.feriados.filter((f) => !f.noSabado);
  const descUsados = e.descontos.filter((d) => d.nome || d.valor).length;
  if (pj) {
    return html`
    <form class="vidro cartao form-hol" data-form-hol novalidate>
      <header class="cartao__topo"><span class="cartao__titulo">${icone('ajuste', 18)}<span class="rot">Valores do mês</span></span></header>
      ${campoMoeda('bruto', 'Faturamento bruto', e.bruto)}
      <div class="duas"><label class="campo"><span>Receita extra</span><input name="bonusNome" value="${e.bonusNome}" placeholder="Nome" autocomplete="off"></label>${campoMoeda('bonusVal', 'Valor', e.bonusVal)}</div>
      ${campoMoeda('despesasPJ', 'Custos e despesas do mês', e.despesasPJ)}
      <p class="dica suave pequeno">No PJ, o simulador só calcula, como no app atual.</p>
    </form>`;
  }
  return html`
  <form class="vidro cartao form-hol" data-form-hol novalidate>
    <header class="cartao__topo"><span class="cartao__titulo">${icone('ajuste', 18)}<span class="rot">Valores do mês</span></span></header>
    <p class="calendario-hol suave pequeno">Mês apurado: ${nomeMes(ap.mes)} · ${ap.uteis} dias úteis · ${ap.dsr} de DSR${feriados.length ? html`<br>Feriados: ${feriados.map((f) => `${f.dia} ${f.nome}`).join(' · ')}` : ''}</p>
    ${campoMoeda('bruto', `Salário bruto de ${nomeMes(ap.mes)}`, e.bruto)}
    <div class="duas">
      ${campoNumero('horas', 'Jornada', e.horas, 'h/mês')}
      ${campoNumero('fretadoPct', 'Fretado', e.fretadoPct, '%')}
    </div>
    <div class="duas">
      ${campoMoeda('convMed', 'Convênio médico', e.convMed)}
      ${campoMoeda('convOdo', 'Convênio odonto', e.convOdo)}
    </div>
    <div class="duas">
      ${campoNumero('ext50', 'Horas extras 50%', e.ext50, 'h')}
      ${campoNumero('ext100', 'Horas extras 100%', e.ext100, 'h')}
    </div>
    <div class="duas">
      <label class="campo"><span>Bônus</span><input name="bonusNome" value="${e.bonusNome}" placeholder="PLR, prêmio…" autocomplete="off"></label>
      ${campoMoeda('bonusVal', 'Valor do bônus', e.bonusVal)}
    </div>
    <details class="descontos-hol" ${descUsados ? 'open' : ''}>
      <summary><span>Outros descontos${descUsados ? html` <span class="suave">(${descUsados})</span>` : ''}</span>${icone('baixo', 16)}</summary>
      ${Array.from({ length: QTD_DESCONTOS }, (_, i) => html`
      <div class="duas"><label class="campo"><span>Desconto ${i + 1}</span><input name="descNome${i + 1}" value="${e.descontos[i].nome}" placeholder="Nome" autocomplete="off"></label>${campoMoeda(`descVal${i + 1}`, 'Valor', e.descontos[i].valor)}</div>`)}
    </details>
    <label class="interruptor"><span><b>Férias neste mês</b><small>Soma férias + 1/3 e reduz o salário do mês seguinte</small></span><input type="checkbox" name="ferias" ${e.ferias.ativa ? 'checked' : ''}><i></i></label>
    <div class="duas" data-ferias-campos ${e.ferias.ativa ? '' : 'hidden'}>
      ${campoNumero('feriasDias', 'Dias de férias', e.ferias.dias, 'dias')}
      ${campoNumero('feriasInicio', 'Começam no dia', e.ferias.inicio, `/${String(estado.mes + 1).padStart(2, '0')}`)}
    </div>
    ${PLANEJAR_GRAVA ? html`<div class="folha__acoes"><button type="submit" class="botao botao--branco" data-salvar-hol>Salvar projeção</button></div>` : html`<p class="dica suave pequeno">Por enquanto o Planejar só simula. Para salvar, use o app atual.</p>`}
  </form>`;
}

function lerFormHolerite(form, base) {
  const v = (n) => form.elements[n]?.value ?? '';
  if (!form.elements.horas) {
    return { ...base, bruto: paraNumero(v('bruto')), bonusNome: v('bonusNome').trim(), bonusVal: paraNumero(v('bonusVal')), despesasPJ: paraNumero(v('despesasPJ')) };
  }
  let inicio = parseInt(v('feriasInicio'), 10);
  if (!Number.isNaN(inicio)) inicio = Math.min(31, Math.max(1, inicio));
  return {
    ...base,
    bruto: paraNumero(v('bruto')), horas: paraNumero(v('horas')), fretadoPct: paraNumero(v('fretadoPct')),
    convMed: paraNumero(v('convMed')), convOdo: paraNumero(v('convOdo')),
    ext50: paraNumero(v('ext50')), ext100: paraNumero(v('ext100')),
    bonusNome: v('bonusNome').trim(), bonusVal: paraNumero(v('bonusVal')),
    descontos: Array.from({ length: QTD_DESCONTOS }, (_, i) => ({ nome: v(`descNome${i + 1}`).trim(), valor: paraNumero(v(`descVal${i + 1}`)) })),
    ferias: { ativa: form.elements.ferias.checked, dias: parseInt(v('feriasDias'), 10) || 30, inicio: Number.isNaN(inicio) ? 1 : inicio },
  };
}

function abaHolerite(dados) {
  const r = entradaAtual(dados);
  const calc = calcularFolha(r.entrada, dados, estado.ano, estado.mes);
  return html`
  <div class="planejar-grade">
    <div class="planejar-col" data-hol-resultado>${resultadoHolerite(calc, r, dados)}</div>
    <div class="planejar-col">${formHolerite(r.entrada, dados)}</div>
  </div>`;
}

// ---------- Orçamentos ----------

function abaOrcamentos(dados) {
  const orc = dados.orcamentos || {};
  const gastos = gastosPorCategoria(dados.lancamentos, estado.ano, estado.mes);
  const nomes = listaDeCategorias(dados).map((c) => c.nome);
  // Tetos de categorias que já não existem continuam visíveis, para poder tirar.
  Object.keys(orc).forEach((k) => { if (k !== '_total' && !nomes.includes(k)) nomes.push(k); });
  const linhas = nomes.map((cat) => {
    const teto = orc[cat] > 0.005 ? orc[cat] : 0;
    const gasto = gastos[cat] || 0;
    return { cat, teto, gasto, pct: teto ? (gasto / teto) * 100 : 0 };
  });
  const comTeto = linhas.filter((l) => l.teto).sort((a, b) => b.pct - a.pct);
  const semTeto = linhas.filter((l) => !l.teto).sort((a, b) => b.gasto - a.gasto || a.cat.localeCompare(b.cat));
  const somaTetos = comTeto.reduce((s, l) => s + l.teto, 0);
  const gastoComTeto = comTeto.reduce((s, l) => s + l.gasto, 0);
  const nivel = (p) => (p >= 100 ? 'perigo' : p >= 80 ? 'atencao' : 'ok');
  const pctGeral = somaTetos ? (gastoComTeto / somaTetos) * 100 : 0;

  const linha = (l) => html`
  <li class="orc ${l.teto ? '' : 'orc--sem'}">
    <div class="orc__info">
      <div class="orcamentos__linha"><span>${l.cat}</span><span class="suave">${l.teto ? html`${valor(l.gasto)} <small>de ${valor(l.teto)}</small>` : html`<small>gastou</small> ${valor(l.gasto)}`}</span></div>
      ${l.teto ? html`<div class="barra-fina barra-fina--${nivel(l.pct)}"><i style="width:${limitar(l.pct)}%"></i></div>` : ''}
    </div>
    ${l.teto ? html`<small class="suave orc__sobra">${l.pct >= 100 ? html`Passou ${valor(l.gasto - l.teto)}` : html`Sobram ${valor(l.teto - l.gasto)}`}</small>` : ''}
    ${PLANEJAR_GRAVA ? html`<div class="orc__teto">
      <div class="campo__caixa campo__caixa--mini"><small>R$</small><input data-teto="${l.cat}" inputmode="numeric" data-moeda value="${l.teto ? formatarNumero(l.teto) : ''}" placeholder="Sem teto" aria-label="Teto de ${l.cat}" enterkeyhint="done"></div>
      ${l.teto ? html`<button type="button" class="botao-ic botao-ic--p" data-tirar-teto="${l.cat}" aria-label="Tirar teto de ${l.cat}">${icone('lixeira', 16)}</button>` : ''}
    </div>` : ''}
  </li>`;

  return html`
  <div class="planejar-grade">
    <div class="planejar-col">
      <article class="vidro cartao">
        <header class="cartao__topo"><span class="cartao__titulo">${icone('alvo', 18)}<span class="rot">${maiuscula(nomeMes(estado.mes))}</span></span>${orc._total > 0 ? html`<span class="suave pequeno">Teto geral ${valor(orc._total)}</span>` : ''}</header>
        ${comTeto.length ? html`
        <div class="orc-resumo"><div><small class="suave">Gasto nas categorias com teto</small><div class="orc-resumo__valor">${valorGrande(gastoComTeto, { contar: true })}</div></div><div class="orc-resumo__de"><small class="suave">de</small><b>${valor(somaTetos)}</b></div></div>
        <div class="barra-fina barra-fina--grossa barra-fina--${nivel(pctGeral)}"><i style="width:${limitar(pctGeral)}%"></i></div>
        <p class="suave pequeno orc-resumo__frase">${comTeto.filter((l) => l.pct >= 100).length ? `${comTeto.filter((l) => l.pct >= 100).length} ${comTeto.filter((l) => l.pct >= 100).length === 1 ? 'categoria passou' : 'categorias passaram'} do teto.` : comTeto.filter((l) => l.pct >= 80).length ? 'Alguma categoria já passou de 80% do teto.' : 'Tudo dentro do planejado até aqui.'}</p>`
        : html`<p class="suave vazio-curto">Nenhum teto definido. Digite um valor ao lado de uma categoria para criar.</p>`}
      </article>
      ${comTeto.length ? html`<div class="secao"><h2>Com teto</h2></div><ul class="vidro cartao lista-orc">${comTeto.map(linha)}</ul>` : ''}
    </div>
    <div class="planejar-col">
      <div class="secao"><h2>${comTeto.length ? 'Sem teto' : 'Categorias'}</h2><span class="suave pequeno">${PLANEJAR_GRAVA ? 'Salva ao sair do campo' : ''}</span></div>
      <ul class="vidro cartao lista-orc">${semTeto.map(linha)}</ul>
    </div>
  </div>`;
}

// ---------- Fixas ----------

function abaFixas(dados, hoje) {
  const f = fixasDoMes(dados.lancamentos, estado.ano, estado.mes);
  const conta = (l) => dados.contas.find((c) => c.id === l.contaId)?.nome;
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const linha = (l, encerrada = false) => {
    const atrasada = !encerrada && !l._pago && !l._receita && l._vencimento && l._vencimento < inicioHoje;
    return html`
    <li class="linha-mov linha-mov--toque ${l._pago || encerrada ? '' : 'pendente'}">
      <button type="button" class="linha-mov__abrir" data-fixa="${l.id}" aria-label="Ver ${l.descricao || 'fixa'}">
        <span class="linha-mov__ic ${l._receita ? 'entra' : atrasada ? 'atrasado' : ''}">${icone(l._receita ? 'entrada' : 'repetir', 18)}</span>
        <span class="linha-mov__texto"><b>${l.descricao || 'Sem descrição'}</b><small>${encerrada ? `Até ${ultimoMes(l.encerradoEm)}` : `Dia ${l._dia}`}${[l.categoria, conta(l)].filter(Boolean).map((t) => ` · ${t}`).join('')}${atrasada ? html` <span class="marca marca--perigo">Atrasada</span>` : ''}</small></span>
        <span class="linha-mov__valor ${l._receita ? 'entra' : ''}">${l._receita ? '+' : '−'}${valor(l._valor)}</span>
      </button>
      ${encerrada ? '' : html`<button type="button" class="check ${l._pago ? 'check--ok' : ''}" data-pagar-fixa="${l.id}" aria-pressed="${l._pago}" aria-label="${l._pago ? 'Desmarcar pagamento' : 'Marcar como pago'}">${icone('pagar', 16)}</button>`}
    </li>`;
  };
  const despesas = f.ativas.filter((l) => !l._receita);
  const receitas = f.ativas.filter((l) => l._receita);
  return html`
  <div class="planejar-grade">
    <div class="planejar-col">
      <article class="vidro cartao">
        <header class="cartao__topo"><span class="cartao__titulo">${icone('repetir', 18)} Fixas de ${nomeMes(estado.mes)}</span><span class="suave pequeno">${f.pagas} de ${f.qtdDespesas} pagas</span></header>
        <div class="orc-resumo"><div><small class="suave">Total das despesas fixas</small><div class="orc-resumo__valor">${valorGrande(f.totalDespesas, { contar: true })}</div></div><div class="orc-resumo__de"><small class="suave">falta pagar</small><b>${valor(f.faltaPagar)}</b></div></div>
        <div class="barra-fina barra-fina--grossa"><i style="width:${f.totalDespesas ? limitar(((f.totalDespesas - f.faltaPagar) / f.totalDespesas) * 100) : 0}%"></i></div>
        ${f.totalReceitas ? html`<p class="suave pequeno orc-resumo__frase">Entradas fixas: <span class="entra">${valor(f.totalReceitas)}</span></p>` : ''}
      </article>
      ${receitas.length ? html`<div class="secao"><h2>Entradas fixas</h2></div><ul class="vidro cartao lista-mov">${receitas.map((l) => linha(l))}</ul>` : ''}
      ${f.encerradas.length ? html`<div class="secao"><h2>Encerradas</h2><span class="suave pequeno">${f.encerradas.length}</span></div><ul class="vidro cartao lista-mov lista-mov--apagada">${f.encerradas.map((l) => linha(l, true))}</ul>` : ''}
    </div>
    <div class="planejar-col">
      <div class="secao"><h2>Despesas fixas</h2><span class="suave pequeno">${despesas.length}</span></div>
      ${despesas.length ? html`<ul class="vidro cartao lista-mov">${despesas.map((l) => linha(l))}</ul>` : html`<div class="vidro cartao"><p class="suave vazio-curto">Nenhuma despesa fixa neste mês. Crie uma em Novo lançamento, tipo "Fixa".</p></div>`}
    </div>
  </div>`;
}

function ultimoMes(encerradoEm) {
  const d = new Date(Math.floor(encerradoEm / 100), (encerradoEm % 100) - 2, 1);
  return `${nomeMesCurto(d.getMonth())}/${d.getFullYear()}`;
}

function detalheFixa(l, dados, encerrada) {
  const conta = dados.contas.find((c) => c.id === l.contaId)?.nome;
  const campos = [
    ['Todo mês, dia', String(l._dia)],
    ['Conta', conta],
    ['Categoria', [l.categoria, l.subcategoria].filter(Boolean).join(' › ')],
    ['Desde', l.vencimentoOriginal ? `${nomeMes(parseInt(l.vencimentoOriginal.split('/')[1], 10) - 1)} de ${l.vencimentoOriginal.split('/')[2]}` : null],
    ['Repete', l.encerradoEm ? `Até ${ultimoMes(l.encerradoEm)}` : 'Sem data para acabar'],
    [`Em ${nomeMes(estado.mes)}`, encerrada ? 'Encerrada' : l._pago ? (l._receita ? 'Recebida' : 'Paga') : (l._receita ? 'A receber' : 'A pagar')],
  ].filter(([, v]) => v);
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--${encerrada ? 'neutro' : l._pago ? 'ok' : 'atencao'}">${l._receita ? 'Entrada fixa' : 'Despesa fixa'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${l.descricao || 'Sem descrição'}</h2>
  <div class="folha__valor ${l._receita ? 'entra' : ''}">${valorGrande(l._receita ? l._valor : -l._valor)}</div>
  <dl class="folha__campos">${campos.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
  <div class="folha__acoes">
    ${encerrada ? '' : html`<button type="button" class="botao ${l._pago ? 'botao--vidro' : 'botao--branco'}" data-pagar-fixa="${l.id}">${icone('pagar', 18)}<span class="rot">${l._pago ? 'Desmarcar pagamento' : (l._receita ? 'Marcar como recebida' : 'Marcar como paga')}</span></button>`}
    ${dados.brutos.despesas.has(String(l.id)) ? html`<button type="button" class="botao botao--vidro" data-editar-fixa="${l.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>` : ''}
    ${l.encerradoEm
      ? html`<button type="button" class="botao botao--fantasma" data-reativar-fixa="${l.id}">Reativar esta fixa</button>`
      : html`<button type="button" class="botao botao--fantasma" data-encerrar-fixa="${l.id}">Encerrar depois de ${nomeMes(estado.mes)}</button>`}
  </div>`;
}

// ---------- Interação ----------

const mascara = (input) => {
  const d = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  input.value = d ? formatarNumero(parseInt(d, 10) / 100) : '';
};

export function ligarPlanejar(tela, dados, renderizar, signal) {
  let folha = null;
  let gravando = false;
  const bruto = (id) => dados.brutos.despesas.get(String(id));
  const todos = () => [...dados.brutos.despesas.values()];
  // Remonta só o conteúdo da aba (a folha aberta continua ligada a esta tela).
  const atualizar = () => {
    const conteudo = tela.querySelector('[data-aba-conteudo]');
    if (!conteudo) return;
    montar(conteudo, aba === 'holerite' ? abaHolerite(dados) : aba === 'orcamentos' ? abaOrcamentos(dados) : abaFixas(dados, new Date()));
    animarContagens(conteudo);
  };

  async function gravar(acao, mensagem) {
    if (gravando) return false;
    gravando = true;
    try { await acao(); avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    } finally { gravando = false; }
  }

  // Holerite: recalcula a cada tecla, sem remontar o formulário (o foco fica onde está).
  function recalcular() {
    const form = tela.querySelector('[data-form-hol]');
    const alvo = tela.querySelector('[data-hol-resultado]');
    if (!form || !alvo) return;
    const r = entradaAtual(dados);
    r.entrada = lerFormHolerite(form, r.entrada);
    r.alterado = true;
    montar(alvo, resultadoHolerite(calcularFolha(r.entrada, dados, estado.ano, estado.mes), r, dados));
  }

  async function salvarHolerite(botao) {
    const r = entradaAtual(dados);
    const form = tela.querySelector('[data-form-hol]');
    if (form) r.entrada = lerFormHolerite(form, r.entrada);
    const calc = calcularFolha(r.entrada, dados, estado.ano, estado.mes);
    const raiz = dados.brutos.raiz;
    const novo = salvarProjecao(calc, r.entrada, { perfil: dados.perfil, configHolerite: raiz.configHolerite || {}, saldoBaseMensal: raiz.saldoBaseMensal || {} }, estado.ano, estado.mes);
    if (botao) botao.disabled = true;
    if (await gravar(() => gravarRaiz(dados, novo), `Projeção de ${nomeMes(estado.mes)} salva.`)) { rascunho = null; atualizar(); } else if (botao) botao.disabled = false;
  }

  async function salvarTeto(input) {
    const cat = input.dataset.teto;
    const atual = dados.orcamentos?.[cat] > 0.005 ? dados.orcamentos[cat] : 0;
    const novoValor = paraNumero(input.value);
    if (Math.abs(novoValor - atual) < 0.005 || (novoValor <= 0.005 && !atual)) return;
    const novo = definirTeto(dados.brutos.raiz.orcamentos || {}, cat, novoValor);
    if (await gravar(() => gravarRaiz(dados, { orcamentos: novo }), novoValor > 0.005 ? `Teto de ${cat}: ${formatarNumero(novoValor)}.` : `Teto de ${cat} removido.`)) atualizar();
    else input.value = atual ? formatarNumero(atual) : '';
  }

  // Fixas
  const fixa = (id) => {
    const f = fixasDoMes(dados.lancamentos, estado.ano, estado.mes);
    const ativa = f.ativas.find((l) => String(l.id) === String(id));
    return ativa ? [ativa, false] : [f.encerradas.find((l) => String(l.id) === String(id)), true];
  };
  const abrirFixa = (id) => {
    const [l, encerrada] = fixa(id);
    if (!l) { folha?.fechar(); return; }
    if (folha && document.body.contains(folha.el)) { folha.trocar(detalheFixa(l, dados, encerrada)); return; }
    folha = abrirFolha(detalheFixa(l, dados, encerrada), { rotulo: l.descricao || 'Fixa', aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
  };
  async function pagarFixa(id) {
    const doc = bruto(id);
    if (!doc || gravando) return;
    const novos = alternarPago(doc, todos(), chaveMesCompacta(estado.ano, estado.mes));
    if (!novos.length) return;
    const antes = novos.map((n) => bruto(n.id));
    const pago = !!novos[0].pagamentos?.[chaveMesCompacta(estado.ano, estado.mes)];
    aplicarNaMemoria(dados, novos);
    atualizar();
    if (!(await gravar(() => gravarMudancas(dados, { docs: novos }), pago ? `${doc.descricao || 'Fixa'} marcada como ${doc.tipo === 'Receita' || doc.natureza === 'Receita' ? 'recebida' : 'paga'}.` : 'Pagamento desmarcado.'))) {
      aplicarNaMemoria(dados, antes);
      atualizar();
    }
    if (folha) abrirFixa(id);
  }

  async function aoClicarFolha(e, fl) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.pagarFixa) await pagarFixa(d.pagarFixa);
    else if (d.editarFixa) {
      const [l] = fixa(d.editarFixa);
      fl.fechar();
      abrirLancamento(dados, { modo: 'editar', item: { ...bruto(d.editarFixa), vencimento: l.vencimento }, aoSalvar: renderizar });
    } else if (d.encerrarFixa) {
      b.disabled = true;
      if (await gravar(() => gravarMudancas(dados, { docs: encerrarFixa(bruto(d.encerrarFixa), todos(), { ano: estado.ano, mes: estado.mes }) }), 'Fixa encerrada. Ela some a partir do mês que vem.')) { atualizar(); abrirFixa(d.encerrarFixa); } else b.disabled = false;
    } else if (d.reativarFixa) {
      b.disabled = true;
      if (await gravar(() => gravarMudancas(dados, { docs: reativarFixa(bruto(d.reativarFixa), todos()) }), 'Fixa reativada.')) { atualizar(); abrirFixa(d.reativarFixa); } else b.disabled = false;
    }
  }

  tela.addEventListener('input', (e) => {
    if (e.target.matches('[data-moeda]')) mascara(e.target);
    if (e.target.closest('[data-form-hol]')) {
      if (e.target.name === 'ferias') tela.querySelector('[data-ferias-campos]').hidden = !e.target.checked;
      recalcular();
    }
  }, { signal });
  tela.addEventListener('change', (e) => {
    if (e.target.matches('[data-teto]')) salvarTeto(e.target);
  }, { signal });
  tela.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('[data-teto]')) { e.preventDefault(); e.target.blur(); }
  }, { signal });
  tela.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-form-hol]')) return;
    e.preventDefault();
    if (PLANEJAR_GRAVA && dados.perfil.regime !== 'PJ') salvarHolerite(e.submitter);
  }, { signal });
  tela.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-aba-planejar],[data-salvar-hol],[data-tirar-teto],[data-fixa],[data-pagar-fixa]');
    if (!b) return;
    const d = b.dataset;
    if (d.abaPlanejar) {
      aba = d.abaPlanejar;
      tela.querySelectorAll('[data-aba-planejar]').forEach((x) => { const ativo = x.dataset.abaPlanejar === aba; x.classList.toggle('ativo', ativo); x.setAttribute('aria-selected', ativo); });
      atualizar();
    } else if (b.hasAttribute('data-salvar-hol') && b.type !== 'submit') salvarHolerite(b);
    else if (d.tirarTeto) {
      const novo = definirTeto(dados.brutos.raiz.orcamentos || {}, d.tirarTeto, 0);
      b.disabled = true;
      if (await gravar(() => gravarRaiz(dados, { orcamentos: novo }), `Teto de ${d.tirarTeto} removido.`)) atualizar(); else b.disabled = false;
    } else if (d.fixa) abrirFixa(d.fixa);
    else if (d.pagarFixa) pagarFixa(d.pagarFixa);
  }, { signal });
  signal.addEventListener('abort', () => { folha?.fechar(); });
}
