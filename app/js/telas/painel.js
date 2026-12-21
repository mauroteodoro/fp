// Início do Norte (pedido do Mauro, 21/dez/2026): sóbrio e direto.
// 1) Quanto você tem hoje: total, disponível e guardado em cofrinhos, e logo
//    abaixo as contas por banco (pedido do Mauro: o panorama vem primeiro).
// 2) Quanto pode gastar agora sem deixar nenhum mês à frente no vermelho, já
//    descontadas as metas e a reserva pessoal do mês.
// 2b) Metas (juntar um valor até um mês) e a reserva pessoal (quanto separar
//    por mês para si: lanche, combustível), que não são gastos lançados.
// 3) As contas por banco, com os cofrinhos de cada banco (espelho manual do
//    que aparece no app do banco: tocar numa conta permite atualizar o saldo).
// 4) Mês a mês: quanto entra, sai e sobra em cada mês, com a sobra passando
//    para o mês seguinte e a frase que explica de onde veio a diferença.
// Contas e cofrinhos gravam pela mesma porta do resto (dados/gravacao.js).
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { projecaoMensal, explicarMes, avaliarMetas } from '../motor/projecao.js';
import { salvarConta, podeApagarConta, ajusteDeConta, contasPorBanco, ehCofrinho, bancoDaConta, tipoDaConta, TIPOS_CONTA } from '../motor/contas.js';
import { paraNumero, formatarNumero, formatarMoeda } from '../motor/dinheiro.js';
import { nomeMes, lerDataBR } from '../motor/datas.js';
import { BANCOS, BANCOS_ORDEM, logoDoBanco } from '../dados/bancos.js';
import { gravarContas, gravarMudancas, gravarRaiz } from '../dados/gravacao.js';
import { salvarMeta, apagarMeta, salvarReserva } from '../motor/metas.js';

const Maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const nomeDoMes = (m) => Maiuscula(nomeMes(m.mes));
const proximoMes = (m) => nomeMes((m.mes + 1) % 12);
const comSinal = (n) => html`<span class="${n < 0 ? 'sai' : n > 0 ? 'entra' : ''}">${n > 0 ? '+' : ''}${valor(n)}</span>`;
const bancoValido = (c) => (BANCOS[bancoDaConta(c)] ? bancoDaConta(c) : 'outros');

function selo(bancoId) {
  const id = BANCOS[bancoId] ? bancoId : 'outros';
  const src = logoDoBanco(id);
  return src
    ? html`<span class="selo"><img src="${src}" alt="" loading="lazy"></span>`
    : html`<span class="selo selo--icone">${icone(BANCOS[id]?.icone || 'carteira', 18)}</span>`;
}

/** Frase com valores: os números viram .valor (o olho esconde). */
const arredondarTela = (n) => Math.round(n * 100) / 100;
const frase = (partes) => partes.map((p) => (typeof p === 'string' ? p : valor(p.v)));

// ---------- Blocos da tela ----------

function blocoHoje(p) {
  const h = p.hoje;
  const oculto = valoresOcultos();
  return html`
  <div class="ini-hoje">
    <div class="ini-hoje__topo">
      <span>Você tem hoje</span>
      <button type="button" class="ext-olho" data-olho aria-pressed="${oculto}" aria-label="${oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(oculto ? 'olhoFechado' : 'olho', 20)}</button>
    </div>
    <div class="ini-hoje__valor ${h.total < 0 ? 'negativo' : ''}">${valorGrande(h.total)}</div>
    <dl class="ini-hoje__partes ${h.paraMetas > 0 ? 'ini-hoje__partes--3' : ''}">
      <div><dt>Livre</dt><dd class="${h.livre < 0 ? 'sai' : ''}">${valor(h.livre)}</dd></div>
      ${h.paraMetas > 0 ? html`<div><dt>Para metas</dt><dd>${valor(h.paraMetas)}</dd></div>` : ''}
      <div><dt>Em cofrinhos</dt><dd>${valor(h.cofrinhosLivres)}</dd></div>
    </dl>
  </div>`;
}

function blocoPodeGastar(p) {
  const m = p.mesMaisApertado;
  const ok = p.podeGastar >= 0.005;
  const ultimo = p.ultimoComEntrada;
  const ate = `${nomeMes(ultimo.mes)}${ultimo.ano !== p.meses[0].ano ? ` de ${ultimo.ano}` : ''}`;
  const texto = ok
    ? (m.atual
      ? html`O mês mais apertado até ${ate} é este: ${nomeMes(m.mes)} termina com ${valor(m.fim)} se nada mudar.`
      : html`${nomeDoMes(m)} é o mês mais apertado até ${ate}: termina com ${valor(m.fim)}. Gastar mais que isso agora deixa ${nomeMes(m.mes)} no vermelho.`)
    : html`Não dá para gastar nada além do que já está lançado. ${m.fim < 0
      ? html`${nomeDoMes(m)} fecha em ${valor(m.fim)}: para cobrir, é preciso entrar mais dinheiro, cortar gastos ou adiar uma meta.`
      : html`${nomeDoMes(m)} fecha no zero.`}`;
  const metas = arredondarTela(p.metas.reduce((s, x) => s + x.falta, 0) + p.hoje.paraMetas);
  const descontos = [
    metas > 0 ? html`${valor(metas)} das metas` : null,
    p.reserva > 0 ? html`${valor(p.reserva)} por mês da reserva pessoal` : null,
  ].filter(Boolean);
  return html`
  <section class="ini-gastar ${ok ? '' : 'ini-gastar--falta'}" aria-labelledby="ini-gastar-titulo">
    <h2 id="ini-gastar-titulo">${ok ? 'Pode gastar agora' : m.fim < 0 ? 'No vermelho' : 'Sem folga'}</h2>
    <div class="ini-gastar__valor">${ok ? valorGrande(p.podeGastar) : valorGrande(Math.min(0, p.podeGastar))}</div>
    <p>${texto}</p>
    ${descontos.length ? html`<p class="ini-gastar__descontos">Já descontados: ${descontos.length === 2 ? html`${descontos[0]} e ${descontos[1]}` : descontos[0]}.</p>` : ''}
    <button type="button" class="ini-gastar__link" data-rolar="mes-a-mes">${icone('calendario', 16)}<span class="rot">Ver mês a mês</span></button>
  </section>`;
}

const prazoMeta = (m) => {
  const quando = `${nomeMes(m.mesAlvo)}${m.ano !== new Date().getFullYear() ? ` de ${m.ano}` : ''}`;
  if (m.vencida) return `Era para ${quando}`;
  if (m.alvoIdx === 0) return `Até ${quando} (este mês)`;
  return `Até ${quando} · ${m.alvoIdx} ${m.alvoIdx === 1 ? 'mês' : 'meses'}`;
};

function situacaoMeta(m) {
  if (m.falta <= 0.005) return html`<span class="entra">Meta alcançada</span>`;
  if (m.chega) return html`<span class="entra">As sobras até lá cobrem</span> · guarde ${valor(m.porMes)}${m.alvoIdx > 1 ? ' por mês' : ''}`;
  return html`<span class="sai">Faltam ${valor(m.deficit)} até lá</span>`;
}

function blocoMetas(p) {
  return html`
  <section class="ini-secao" aria-labelledby="ini-metas-titulo">
    <header class="ini-secao__topo">
      <h2 id="ini-metas-titulo">Metas e reserva</h2>
      <button type="button" class="ini-mais" data-nova-meta>${icone('mais', 16)}<span class="rot">Meta</span></button>
    </header>
    <ul class="ini-lista">
      ${p.metas.map((m) => html`
      <li>
        <button type="button" class="ini-meta" data-meta="${m.id}">
          <span class="ini-meta__topo"><b>${m.nome}</b><span>${valor(m.guardado)} <small>de ${valor(m.valor)}</small></span></span>
          <span class="ini-meta__barra" aria-hidden="true"><i style="width:${m.pct.toFixed(1)}%"></i></span>
          <span class="ini-meta__info"><span>${prazoMeta(m)}</span><span>Falta ${valor(m.falta)}</span></span>
          <span class="ini-meta__situacao">${situacaoMeta(m)}</span>
          ${m.excedente > 0.005 ? html`<span class="ini-meta__alerta">${icone('alerta', 14)}<span class="rot">${valor(m.excedente)} separados não estão mais nas contas</span></span>` : ''}
        </button>
      </li>`)}
      <li>
        <button type="button" class="ini-conta ini-reserva" data-reserva>
          <span class="selo selo--icone">${icone('dinheiro', 18)}</span>
          <span class="ini-conta__texto"><b>Reserva pessoal</b><small>${p.reserva > 0 ? 'Separado todo mês para você' : 'Quanto separar por mês para você'}</small></span>
          <span class="ini-conta__valor">${p.reserva > 0 ? html`${valor(p.reserva)}<small class="ini-por-mes">/mês</small>` : html`<span class="ini-definir">Definir</span>`}</span>
        </button>
      </li>
    </ul>
    ${p.metas.length ? '' : html`<p class="ini-nota">Crie uma meta para juntar um valor até um mês (ex.: uma viagem em julho). O que ela precisa sai do “pode gastar”.</p>`}
  </section>`;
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

function blocoContas(dados, p) {
  const grupos = contasPorBanco(dados.contas, p.hoje.saldos);
  return html`
  <section class="ini-secao" aria-labelledby="ini-contas-titulo">
    <header class="ini-secao__topo">
      <h2 id="ini-contas-titulo">Contas e cofrinhos</h2>
      <button type="button" class="ini-mais" data-nova-conta>${icone('mais', 16)}<span class="rot">Conta</span></button>
    </header>
    <ul class="ini-bancos">
      ${grupos.map((g) => {
        const todas = [...g.contas, ...g.cofrinhos];
        const nome = BANCOS[g.banco]?.nome || 'Outras contas';
        if (todas.length === 1) return html`<li class="ini-banco"><ul class="ini-lista">${linhaConta(todas[0], p)}</ul></li>`;
        const resumo = [
          g.contas.length ? `${g.contas.length} ${g.contas.length === 1 ? 'conta' : 'contas'}` : null,
          g.cofrinhos.length ? `${g.cofrinhos.length} ${g.cofrinhos.length === 1 ? 'cofrinho' : 'cofrinhos'}` : null,
        ].filter(Boolean).join(' · ');
        return html`
        <li class="ini-banco">
          <button type="button" class="ini-conta ini-banco__topo" data-banco="${g.banco}">${selo(g.banco)}<span class="ini-conta__texto"><b>${nome}</b><small>${resumo}</small></span><span class="ini-conta__valor">${valor(g.total)}</span></button>
          <ul class="ini-lista ini-lista--dentro">${todas.map((c) => linhaConta(c, p, true))}</ul>
        </li>`;
      })}
    </ul>
    <p class="ini-nota">Os saldos são um espelho do que você vê no app de cada banco. Toque num banco ou numa conta para conferir, atualizar ou criar um cofrinho.</p>
  </section>`;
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
  // Depois do último mês com entrada lançada, a projeção só tem saídas: mostra
  // um mês desses e guarda o resto atrás de um botão.
  const limite = p.meses.indexOf(p.ultimoComEntrada) + 1;
  const visiveis = todosOsMeses ? p.meses : p.meses.slice(0, limite + 1);
  const escondidos = p.meses.length - visiveis.length;
  return html`
  <section class="ini-secao" id="mes-a-mes" aria-labelledby="ini-meses-titulo">
    <header class="ini-secao__topo"><h2 id="ini-meses-titulo">Mês a mês</h2></header>
    <p class="ini-nota ini-nota--topo">Quanto você terá no fim de cada mês. A sobra de um mês passa para o seguinte. Toque no mês para ver a conta.</p>
    <ul class="ini-meses">${visiveis.map((m, i) => linhaMes(m, i, p))}</ul>
    ${escondidos > 0 ? html`<button type="button" class="ini-mais ini-mais--meses" data-todos-meses>${icone('baixo', 16)}<span class="rot">Ver mais ${escondidos} ${escondidos === 1 ? 'mês' : 'meses'} (sem entradas lançadas)</span></button>` : ''}
  </section>`;
}

export function telaInicio(dados, hoje = new Date()) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  return html`
  <section class="inicio">
    <header class="extrato__topo"><h1 class="extrato__titulo">Início</h1></header>
    ${blocoHoje(p)}
    ${blocoContas(dados, p)}
    ${blocoPodeGastar(p)}
    ${blocoMetas(p)}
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
  const holerite = m.holerite.map((h) => ({ descricao: `${h.nome} (holerite)`, valor: h.valor }));
  const entradas = [...holerite, ...m.receitas];
  const despesas = m.despesas.filter((x) => !x.reserva && !x.meta).sort((a, b) => (lerDataBR(a.vencimento || '') || 0) - (lerDataBR(b.vencimento || '') || 0));
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${m.atual ? 'Este mês' : 'Projeção'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${nomeDoMes(m)} de ${m.ano}</h2>
  <p class="suave pequeno">${m.fim >= 0 ? `Fica para ${proximoMes(m)}` : `Falta no fim de ${nomeMes(m.mes)}`}</p>
  <div class="folha__valor ${m.fim < 0 ? 'sai' : ''}">${valorGrande(m.fim)}</div>
  ${m.considerado ? html`<p class="ini-explica">${frase(explicarMes(m))}</p>` : html`<p class="ini-explica">Nenhuma entrada lançada para este mês. Salve o holerite do mês ou lance as receitas para a conta ficar completa.</p>`}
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

/** Quanto cada conta ainda pode separar para a meta `idMeta` (saldo menos o que as outras metas já separaram). */
function livreParaMeta(dados, p, idMeta) {
  const outras = (dados.metas || []).filter((m) => m.id !== idMeta);
  const { comprometido } = avaliarMetas(outras, dados.contas, p.hoje.saldos);
  return new Map(dados.contas.map((c) => [c.id, Math.max(0, (p.hoje.saldos.get(c.id) ?? 0) - (comprometido.get(c.id) ?? 0))]));
}

function formMeta(m, dados, p, hoje) {
  const mesPadrao = (() => { const d = new Date(hoje.getFullYear(), hoje.getMonth() + 3, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
  const minimo = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  const livre = livreParaMeta(dados, p, m?.id);
  const atual = new Map();
  const avaliada = m ? p.metas.find((x) => x.id === m.id) : null;
  for (const x of avaliada?.partes || []) atual.set(x.contaId, (atual.get(x.contaId) || 0) + x.valor);
  const contas = dados.contas.filter((c) => (livre.get(c.id) || 0) > 0.005 || atual.has(c.id));
  const antigo = !m?.separacoes?.length && !m?.contaId ? paraNumero(m?.guardado) : 0;
  return html`
  <form class="form-lanc" data-form-meta="${m?.id || ''}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${m ? 'Editar meta' : 'Nova meta'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <label class="campo"><span>Para quê</span><input name="nome" value="${m?.nome || ''}" placeholder="Ex.: Viagem" autocomplete="off"></label>
    <label class="campo"><span>Quanto precisa juntar</span><div class="valor-campo valor-campo--p"><span>R$</span><input name="valor" inputmode="numeric" data-moeda value="${m ? formatarNumero(paraNumero(m.valor)) : ''}" placeholder="0,00"></div></label>
    <label class="campo"><span>Até quando</span><input type="month" name="mes" value="${m?.mes || mesPadrao}" min="${minimo}"></label>
    <div class="campo"><span>Quanto já tem: separe do saldo das suas contas</span>
      <ul class="ini-separar">${contas.map((c) => html`
        <li>
          ${selo(bancoValido(c))}
          <span class="ini-conta__texto"><b>${c.nome}</b><small>${TIPOS_CONTA[tipoDaConta(c)]} · pode separar ${valor(livre.get(c.id) || 0)}</small></span>
          <span class="ini-separar__campo"><span>R$</span><input data-separar="${c.id}" data-max="${livre.get(c.id) || 0}" data-nome="${c.nome}" inputmode="numeric" data-moeda value="${atual.get(c.id) ? formatarNumero(Math.min(atual.get(c.id), livre.get(c.id) || 0)) : ''}" placeholder="0,00" aria-label="Separar de ${c.nome}, até ${formatarMoeda(livre.get(c.id) || 0)}" aria-describedby="sep-${c.id}"></span>
          <small class="ini-separar__erro" id="sep-${c.id}" role="status" hidden></small>
        </li>`)}
      </ul>
      ${antigo > 0 ? html`<p class="ini-aviso">Antes você informou ${valor(antigo)} sem dizer de qual conta. Separe acima de quais contas vem esse dinheiro: ao salvar, só vale o que estiver nas contas.</p>` : ''}
    </div>
    <p class="ini-separar__total" data-total-separado></p>
    <p class="dica suave pequeno">O que você separar fica comprometido com a meta: sai do livre da conta e do “pode gastar”. O que faltar juntar sai das sobras dos meses até o prazo.</p>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${m ? 'Salvar meta' : 'Criar meta'}</button></div>
  </form>`;
}

function detalheMeta(m, p) {
  const quando = `${nomeMes(m.mesAlvo)} de ${m.ano}`;
  const explica = m.falta <= 0.005
    ? html`Você já tem o valor da meta. Ele fica separado e não entra no “pode gastar”.`
    : m.chega
      ? html`Faltam ${valor(m.falta)} em ${m.alvoIdx || 'menos de 1'} ${m.alvoIdx === 1 ? 'mês' : 'meses'}. Com as receitas e despesas lançadas até ${quando}, as sobras cobrem: guardando ${valor(m.porMes)}${m.alvoIdx > 1 ? ' por mês' : ''} você chega lá, e ${nomeMes(m.mesAlvo)} ainda termina com ${valor(m.folgaNoMes)}.`
      : html`Faltam ${valor(m.falta)} até ${quando}. Com o que está lançado, as sobras não cobrem: falta ${valor(m.deficit)} no caminho. Dá para entrar mais dinheiro, cortar gastos ou mudar o prazo.`;
  return html`
  <header class="folha__topo"><span class="etiqueta ${m.falta <= 0.005 || m.chega ? 'etiqueta--ok' : 'etiqueta--perigo'}">${m.falta <= 0.005 ? 'Alcançada' : m.chega ? 'No caminho' : 'Não fecha'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${m.nome}</h2>
  <p class="suave pequeno">Falta juntar</p>
  <div class="folha__valor">${valorGrande(m.falta)}</div>
  <span class="ini-meta__barra ini-meta__barra--g" aria-hidden="true"><i style="width:${m.pct.toFixed(1)}%"></i></span>
  <p class="ini-explica">${explica}</p>
  <dl class="ini-conta-mes">
    <div><dt>Meta</dt><dd>${valor(m.valor)}</dd></div>
    <div><dt>Já tem</dt><dd>${valor(m.guardado)}</dd></div>
    <div><dt>Prazo</dt><dd>${prazoMeta(m)}</dd></div>
    ${m.partes.filter((x) => x.valor > 0).map((x) => html`<div class="ini-conta-mes__sub"><dt>Separado de ${x.conta.nome}</dt><dd>${valor(x.valor)}</dd></div>`)}
    ${m.avulso > 0 ? html`<div class="ini-conta-mes__sub"><dt>Separado (sem conta)</dt><dd>${valor(m.avulso)}</dd></div>` : ''}
    ${m.excedente > 0.005 ? html`<div class="ini-conta-mes__alerta"><dt>Não está mais nas contas</dt><dd>${valor(m.excedente)}</dd></div>` : ''}
    ${m.falta > 0.005 ? html`<div><dt>Guardar por mês</dt><dd>${valor(m.porMes)}</dd></div>` : ''}
  </dl>
  <div class="folha__acoes">
    <div class="acoes-linha">
      <button type="button" class="botao botao--vidro" data-editar-meta="${m.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar-meta="${m.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    </div>
  </div>`;
}

function formReserva(valorAtual) {
  return html`
  <form class="form-lanc" data-form-reserva novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">Reserva pessoal</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <h2 class="folha__titulo">Quanto separar por mês para você?</h2>
    <p class="suave">Não é uma conta a pagar: é o mínimo para viver o mês (lanche, combustível, um churrasco). Pode gastar mais ou menos; o valor só fica separado e sai do “pode gastar” de cada mês.</p>
    <div class="valor-campo"><span>R$</span><input name="valor" inputmode="numeric" data-moeda value="${valorAtual > 0 ? formatarNumero(valorAtual) : ''}" placeholder="0,00"></div>
    <p class="dica suave pequeno">Se você lançou isso como uma despesa fixa, apague a despesa para não contar duas vezes. Deixe vazio para desligar.</p>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Salvar</button></div>
  </form>`;
}

// ---------- Interação ----------

const mascara = (input) => {
  const d = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  input.value = d ? formatarNumero(parseInt(d, 10) / 100) : '';
};

/** Não deixa digitar mais do que a conta tem livre: corta no máximo e explica embaixo. */
function limitarSeparacao(input) {
  const max = Number(input.dataset.max) || 0;
  const msg = input.closest('li').querySelector('.ini-separar__erro');
  const passou = paraNumero(input.value || '0') > max + 0.005;
  if (passou) input.value = max > 0 ? formatarNumero(max) : '';
  msg.hidden = !passou;
  msg.textContent = passou ? `${input.dataset.nome} só tem ${formatarMoeda(max)} livre para separar.` : '';
}

/** Mostra quanto a meta já tem com o que foi digitado em cada conta. */
function totalSeparado(corpo) {
  const alvo = corpo.querySelector('[data-total-separado]');
  if (!alvo) return;
  const soma = [...corpo.querySelectorAll('[data-separar]')].reduce((s, i) => s + paraNumero(i.value || '0'), 0);
  const meta = paraNumero(corpo.querySelector('[name=valor]')?.value || '0');
  montar(alvo, html`Já tem ${valor(soma)}${meta > 0 ? html` · falta ${valor(Math.max(0, meta - soma))}` : ''}`);
}

/** Monta o Início em `alvo`. `irParaExtrato()` troca para o extrato (no mês de `estado`). */
export function montarInicio(alvo, dados, { irParaExtrato } = {}) {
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
      if (e.target.matches('[data-separar]')) limitarSeparacao(e.target);
      if (e.target.matches('[data-separar], [name=valor]')) totalSeparado(folha.corpo);
    });
    folha.corpo.addEventListener('change', (e) => {
      if (e.target.name !== 'tipo') return;
      const cofre = e.target.value === 'cofrinho';
      folha.corpo.querySelector('[data-rotulo-nome]').textContent = cofre ? 'Nome do cofrinho (igual ao do banco)' : 'Nome (opcional)';
      folha.corpo.querySelector('[name=nome]').placeholder = cofre ? 'Ex.: Reserva, Viagem' : 'Usa o nome do banco';
    });
    totalSeparado(folha.corpo);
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
    } else if (form.dataset.formMeta !== undefined) {
      const id = form.dataset.formMeta || null;
      const campos = [...form.querySelectorAll('[data-separar]')];
      const demais = campos.find((i) => paraNumero(i.value || '0') > Number(i.dataset.max) + 0.005);
      if (demais) {
        const c = dados.contas.find((x) => x.id === demais.dataset.separar);
        avisar(`${c?.nome || 'Essa conta'} só tem ${formatarMoeda(Number(demais.dataset.max))} para separar.`, 'erro');
        demais.focus(); return;
      }
      const separacoes = campos.map((i) => ({ contaId: i.dataset.separar, valor: paraNumero(i.value || '0') }));
      // O limite vem da conta de agora (não do que a tela mostrou): o saldo pode ter mudado.
      const limites = livreParaMeta(dados, proj(), id);
      const nomes = new Map(dados.contas.map((c) => [c.id, c.nome]));
      const r = salvarMeta({ id, nome: form.nome.value, valor: paraNumero(form.valor.value), mes: form.mes.value, separacoes }, dados.metas || [], { limites, nomes });
      if (r.erro) { avisar(r.erro, 'erro'); if (r.contaId) form.querySelector(`[data-separar="${r.contaId}"]`)?.focus(); return; }
      botao.disabled = true;
      if (await salvar(() => gravarRaiz(dados, { metas: r.metas }), id ? 'Meta salva.' : 'Meta criada.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else if (form.hasAttribute('data-form-reserva')) {
      botao.disabled = true;
      const r = salvarReserva(paraNumero(form.valor.value || '0'));
      if (await salvar(() => gravarRaiz(dados, { reservaPessoal: r }), r.valor ? 'Reserva pessoal salva.' : 'Reserva pessoal desligada.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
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
    else if (d.novaContaBanco) abrir(formConta(null, { banco: d.novaContaBanco }), 'Nova conta');
    else if (d.atualizar) abrir(formAtualizar(contaComSaldo(d.atualizar)), 'Atualizar saldo');
    else if (d.editar) abrir(formConta(bruta(d.editar)), 'Editar');
    else if (d.novoCofre) abrir(formConta(null, { banco: d.novoCofre, cofrinho: true }), 'Novo cofrinho');
    else if (d.editarMeta) abrir(formMeta((dados.metas || []).find((m) => m.id === d.editarMeta), dados, proj(), hoje()), 'Editar meta');
    else if (d.apagarMeta) {
      b.disabled = true;
      if (await salvar(() => gravarRaiz(dados, { metas: apagarMeta(d.apagarMeta, dados.metas || []) }), 'Meta apagada.')) { fl.fechar(); renderizar(); } else b.disabled = false;
    } else if (d.apagar) {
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

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-conta],[data-banco],[data-nova-conta],[data-novo-cofre],[data-mes-proj],[data-olho],[data-rolar],[data-todos-meses],[data-meta],[data-nova-meta],[data-reserva]');
    if (!b) return;
    const d = b.dataset;
    if (d.conta) abrir(detalheConta(contaComSaldo(d.conta), proj()), 'Conta');
    else if (d.banco) abrir(detalheBanco(d.banco, dados, proj()), 'Banco');
    else if (b.hasAttribute('data-nova-conta')) abrir(formConta(null), 'Nova conta');
    else if (d.novoCofre) abrir(formConta(null, { banco: d.novoCofre, cofrinho: true }), 'Novo cofrinho');
    else if (d.mesProj) {
      const p = projecaoMensal(dados, hoje(), { meses: 12 });
      abrir(detalheMes(p.meses[Number(d.mesProj)], p), 'Mês');
    } else if (b.hasAttribute('data-olho')) { alternarOcultos(); renderizar(); }
    else if (d.meta) {
      const p = projecaoMensal(dados, hoje(), { meses: 12 });
      abrir(detalheMeta(p.metas.find((m) => m.id === d.meta), p), 'Meta');
    } else if (b.hasAttribute('data-nova-meta')) abrir(formMeta(null, dados, proj(), hoje()), 'Nova meta');
    else if (b.hasAttribute('data-reserva')) abrir(formReserva(paraNumero(dados.reservaPessoal?.valor)), 'Reserva pessoal');
    else if (b.hasAttribute('data-todos-meses')) { todosOsMeses = true; renderizar(); }
    else if (d.rolar) document.getElementById(d.rolar)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  renderizar();
}
