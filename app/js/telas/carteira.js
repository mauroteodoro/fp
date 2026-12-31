// Carteira (Fase 5): total nas contas, distribuição, cada conta com saldo e
// previsão do mês, extrato curto por conta, e gestão das contas (criar,
// editar, apagar, reordenar, reajustar saldo). Gravação via dados/gravacao.js.
import { contar } from '../dados/uso.js';
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado, filtrosMov } from '../ui/estado.js';
import { saldoDaConta, saldoTotal, estaPagoNoMes, ehReceita } from '../motor/saldos.js';
import { lancamentosDoMes } from '../motor/mes.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { lerDataBR, nomeMes, nomeMesCurto } from '../motor/datas.js';
import { salvarConta, podeApagarConta, reordenarContas, ajusteDeConta } from '../motor/contas.js';
import { BANCOS, BANCOS_ORDEM, logoDoBanco } from '../dados/bancos.js';
import { gravarContas, gravarMudancas } from '../dados/gravacao.js';

/** Se a Carteira pode gravar (decisão do Mauro). */
export const CARTEIRA_GRAVA = true;

const idBanco = (c) => { const id = c.banco || (c.id === 'c_padrao' ? 'carteira' : 'outros'); return BANCOS[id] ? id : 'outros'; };
function selo(c, tamanho = '') {
  const id = idBanco(c);
  const src = logoDoBanco(id);
  return src
    ? html`<span class="selo ${tamanho}"><img src="${src}" alt="" loading="lazy"></span>`
    : html`<span class="selo selo--icone ${tamanho}">${icone(BANCOS[id]?.icone || 'carteira', 18)}</span>`;
}

/** Saldo, previsão e movimento do mês de cada conta. */
function resumoContas(dados, hoje) {
  const ano = hoje.getFullYear(), mes = hoje.getMonth();
  const doMes = lancamentosDoMes(dados.lancamentos, ano, mes);
  return dados.contas.map((c) => {
    const saldo = saldoDaConta(c, dados.lancamentos);
    let previsto = saldo, entrou = 0, saiu = 0;
    for (const l of doMes) {
      if ((l.contaId || 'c_padrao') !== c.id || l.isAjuste) continue;
      const v = paraNumero(l.valor);
      const pago = estaPagoNoMes(l, ano, mes);
      if (!pago) previsto += ehReceita(l) ? v : -v;
      else if (ehReceita(l)) entrou += v; else saiu += v;
    }
    return { ...c, saldo, previsto: Math.round(previsto * 100) / 100, entrou, saiu };
  });
}

let reordenando = false;
let ordemTemporaria = null;

export function telaCarteira(dados, hoje = new Date()) {
  const contas = resumoContas(dados, hoje);
  const lista = reordenando && ordemTemporaria ? ordemTemporaria.map((id) => contas.find((c) => c.id === id)).filter(Boolean) : contas;
  const total = saldoTotal(dados.contas, dados.lancamentos);
  const previsto = contas.reduce((s, c) => s + c.previsto, 0);
  const positivos = contas.filter((c) => c.saldo > 0);
  const somaPos = positivos.reduce((s, c) => s + c.saldo, 0) || 1;
  return html`
  <section class="tela tela--carteira">
    <div class="mov-cabeca">
      <h1 class="titulo">Carteira</h1>
      ${CARTEIRA_GRAVA ? html`<div class="carteira-acoes">
        ${reordenando
          ? html`<button type="button" class="pilula pilula--vidro" data-reordenar="cancelar">Cancelar</button><button type="button" class="pilula pilula--branca" data-reordenar="salvar">Salvar ordem</button>`
          : html`<button type="button" class="pilula pilula--vidro" data-reordenar="iniciar">${icone('ordenar', 16)}<span class="rot">Ordenar</span></button><button type="button" class="pilula pilula--branca" data-nova-conta>${icone('mais', 16)}<span class="rot">Nova conta</span></button>`}
      </div>` : ''}
    </div>

    <div class="vidro cartao patrimonio">
      <div class="patrimonio__topo">
        <div><small class="suave">Total em ${contas.length} ${contas.length === 1 ? 'conta' : 'contas'}</small><div class="patrimonio__valor">${valorGrande(total)}</div></div>
        <div class="patrimonio__prev"><small class="suave">Previsto no fim de ${nomeMes(hoje.getMonth())}</small><b>${valor(previsto)}</b></div>
      </div>
      <div class="distribuicao" aria-hidden="true">${positivos.map((c, i) => html`<i style="width:${(c.saldo / somaPos) * 100}%;--o:${1 - i * (0.7 / Math.max(1, positivos.length))}" title="${c.nome}"></i>`)}</div>
      <ul class="legenda">${positivos.map((c, i) => html`<li><i style="--o:${1 - i * (0.7 / Math.max(1, positivos.length))}"></i>${c.nome} <span class="suave">${Math.round((c.saldo / somaPos) * 100)}%</span></li>`)}</ul>
    </div>

    <div class="grade-contas grade-contas--grande ${reordenando ? 'reordenando' : ''}">
      ${lista.map((c, i) => html`
      <article class="vidro conta conta--grande">
        <button type="button" class="conta__abrir" data-conta-abrir="${c.id}" ${reordenando ? 'disabled' : ''}>
          <span class="conta__topo">${selo(c)}<span class="conta__nome"><b>${c.nome}</b>${logoDoBanco(c.banco) && BANCOS[c.banco].nome !== c.nome ? html`<small>${BANCOS[c.banco].nome}</small>` : ''}</span></span>
          <span class="conta__saldo ${c.saldo < 0 ? 'perigo' : ''}">${valorGrande(c.saldo)}</span>
          <span class="conta__mes"><span>${icone('entrada', 14)}<span class="rot">${valor(c.entrou)}</span></span><span>${icone('saida', 14)}<span class="rot">${valor(c.saiu)}</span></span><span class="suave">prev. ${valor(c.previsto)}</span></span>
        </button>
        ${reordenando ? html`<span class="conta__setas">
          <button type="button" class="botao-ic botao-ic--p" data-mover="${c.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${c.nome}">${icone('cima', 16)}</button>
          <button type="button" class="botao-ic botao-ic--p" data-mover="${c.id}" data-dir="1" ${i === lista.length - 1 ? 'disabled' : ''} aria-label="Descer ${c.nome}">${icone('baixo', 16)}</button>
        </span>` : ''}
      </article>`)}
    </div>
  </section>`;
}

// ---------- Folhas ----------

function detalheConta(c, dados) {
  const movs = dados.lancamentos
    .filter((l) => (l.contaId || 'c_padrao') === c.id && !l.ocultoExtrato)
    .map((l) => ({ ...l, _data: lerDataBR(l.vencimento || l.vencimentoOriginal || l.dataLancamento) }))
    .filter((l) => l._data && (l.isRecorrente ? Object.values(l.pagamentos || {}).some(Boolean) : l.pago))
    .sort((a, b) => b._data - a._data)
    .slice(0, 6);
  return html`
  <header class="folha__topo">${selo(c)}<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${c.nome}</h2>
  <div class="folha__valor ${c.saldo < 0 ? 'perigo' : ''}">${valorGrande(c.saldo)}</div>
  <dl class="folha__campos">
    <div><dt>Banco</dt><dd>${BANCOS[idBanco(c)]?.nome || 'Outra'}</dd></div>
    <div><dt>Previsto no fim do mês</dt><dd>${valor(c.previsto)}</dd></div>
    <div><dt>Entrou este mês</dt><dd class="entra">${valor(c.entrou)}</dd></div>
    <div><dt>Saiu este mês</dt><dd>${valor(c.saiu)}</dd></div>
    <div><dt>Saldo inicial</dt><dd>${valor(paraNumero(c.saldoInicial))}</dd></div>
  </dl>
  ${movs.length ? html`<div class="folha__anexos"><span class="suave pequeno">Últimos movimentos</span>
    <ul class="lista-mov">${movs.map((l) => html`<li class="linha-mov">
      <span class="linha-mov__ic ${l.isAjuste ? 'neutro' : ehReceita(l) ? 'entra' : 'sai'}">${icone(l.isAjuste ? 'ajuste' : ehReceita(l) ? 'entrada' : 'saida', 16)}</span>
      <span class="linha-mov__texto"><b>${l.descricao || 'Sem descrição'}</b><small>${l._data.getDate()} ${nomeMesCurto(l._data.getMonth())}${l.categoria ? ` · ${l.categoria}` : ''}</small></span>
      <span class="linha-mov__valor ${ehReceita(l) ? 'entra' : ''}">${ehReceita(l) ? '+' : '−'}${valor(paraNumero(l.valor))}</span></li>`)}</ul></div>` : ''}
  <div class="folha__acoes">
    <a class="botao botao--branco" href="#/movimentos" data-ver-movs="${c.id}">${icone('movimentos', 18)}<span class="rot">Ver movimentos da conta</span></a>
    ${CARTEIRA_GRAVA ? html`
    <div class="acoes-linha">
      <button type="button" class="botao botao--vidro" data-reajustar="${c.id}">${icone('ajuste', 18)}<span class="rot">Reajustar saldo</span></button>
      <button type="button" class="botao botao--vidro" data-editar-conta="${c.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>
    </div>
    <button type="button" class="botao botao--fantasma botao--perigo" data-apagar-conta="${c.id}">${icone('lixeira', 16)}<span class="rot">Apagar conta</span></button>` : ''}
  </div>`;
}


function formConta(c) {
  // Banco que já não está na lista fica sem escolha marcada e é mantido ao salvar.
  const banco = c ? (c.banco || (c.id === 'c_padrao' ? 'carteira' : 'outros')) : BANCOS_ORDEM[0];
  return html`
  <form class="form-lanc" data-form-conta="${c?.id || ''}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${c ? 'Editar conta' : 'Nova conta'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <div class="campo"><span>Banco</span>
      <div class="bancos" role="radiogroup">${BANCOS_ORDEM.map((id) => html`
        <label class="banco-op" title="${BANCOS[id].nome}"><input type="radio" name="banco" value="${id}" ${id === banco ? 'checked' : ''}>
          ${logoDoBanco(id) ? html`<span class="selo"><img src="${logoDoBanco(id)}" alt="" loading="lazy"></span>` : html`<span class="selo selo--icone">${icone(BANCOS[id].icone, 18)}</span>`}
          <small>${BANCOS[id].nome}</small></label>`)}
      </div>
    </div>
    <label class="campo"><span>Nome (opcional)</span><input name="nome" value="${c?.nome || ''}" placeholder="Usa o nome do banco" autocomplete="off"></label>
    <label class="campo"><span>Saldo inicial</span><div class="valor-campo valor-campo--p"><span>R$</span><input name="saldoInicial" inputmode="numeric" data-moeda value="${c ? formatarNumero(paraNumero(c.saldoInicial)) : ''}" placeholder="0,00"></div></label>
    <p class="dica suave pequeno">O saldo de hoje é o saldo inicial mais tudo que já foi pago ou recebido nesta conta.</p>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${c ? 'Salvar conta' : 'Criar conta'}</button></div>
  </form>`;
}

function formReajuste(c) {
  return html`
  <form class="form-lanc" data-form-reajuste="${c.id}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">Reajustar saldo</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <h2 class="folha__titulo">${c.nome}</h2>
    <p class="suave">Hoje o Vard calcula ${valor(c.saldo)}. Digite o saldo que aparece no banco: a diferença vira um lançamento de ajuste.</p>
    <div class="valor-campo"><button type="button" class="sinal" data-sinal aria-label="Trocar sinal">${c.saldo < 0 ? '−' : '+'}</button><span>R$</span><input name="novoSaldo" inputmode="numeric" data-moeda value="${formatarNumero(Math.abs(c.saldo))}"></div>
    <label class="campo"><span>Motivo (opcional)</span><input name="descricao" placeholder="Ajuste Manual da Conta" autocomplete="off"></label>
    <label class="interruptor"><span><b>Esconder do extrato</b><small>O ajuste muda o saldo, mas não aparece em Movimentos</small></span><input type="checkbox" name="oculto" checked><i></i></label>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Reajustar</button></div>
  </form>`;
}

function confirmarApagarConta(c) {
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--perigo">Apagar conta</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">Apagar "${c.nome}"?</h2>
  <p class="suave">Os lançamentos desta conta continuam existindo, como no app atual, mas deixam de aparecer no saldo das contas. Um backup é feito antes.</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--perigo-cheio" data-confirmar-apagar-conta="${c.id}">${icone('lixeira', 18)}<span class="rot">Apagar conta</span></button>
    <button type="button" class="botao botao--vidro" data-conta-abrir="${c.id}">Voltar</button>
  </div>`;
}

// ---------- Interação ----------

const mascara = (input) => {
  const d = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  input.value = d ? formatarNumero(parseInt(d, 10) / 100) : '';
};

export function ligarCarteira(tela, dados, renderizar, signal) {
  let folha = null;
  const conta = (id) => resumoContas(dados, new Date()).find((c) => c.id === id);
  const bruta = (id) => dados.brutos.contas.find((c) => c.id === id);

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
    folha.corpo.addEventListener('input', (e) => { if (e.target.matches('[data-moeda]')) mascara(e.target); });
    folha.corpo.addEventListener('submit', aoEnviar);
  };

  async function aoEnviar(e) {
    e.preventDefault();
    const form = e.target;
    const botao = form.querySelector('[type=submit]');
    if (form.dataset.formConta !== undefined) {
      const id = form.dataset.formConta || null;
      const r = salvarConta({ id, nome: form.nome.value, banco: form.querySelector('[name=banco]:checked')?.value || bruta(id)?.banco || 'outros', saldoInicial: paraNumero(form.saldoInicial.value) }, dados.brutos.contas.length ? dados.brutos.contas : dados.contas);
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      botao.disabled = true;
      if (await salvar(() => gravarContas(dados, { docs: [r.doc] }), id ? 'Conta salva.' : 'Conta criada.')) { if (!id) contar('criar.conta'); folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else if (form.dataset.formReajuste) {
      const c = conta(form.dataset.formReajuste);
      const negativo = form.querySelector('[data-sinal]').textContent === '−';
      const novo = (negativo ? -1 : 1) * paraNumero(form.novoSaldo.value);
      const hoje = new Date();
      const doc = ajusteDeConta({ contaId: c.id, saldoAtual: c.saldo, novoSaldo: novo, descricao: form.descricao.value, oculto: form.oculto.checked, ano: hoje.getFullYear(), mes: hoje.getMonth(), hoje });
      if (!doc) { avisar('O saldo já é esse. Nada a ajustar.'); folha?.fechar(); return; }
      botao.disabled = true;
      if (await salvar(() => gravarMudancas(dados, { docs: [doc] }), `Saldo de ${c.nome} ajustado.`)) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    }
  }

  async function aoClicarFolha(e, fl) {
    const b = e.target.closest('button, a[data-ver-movs]');
    if (!b) return;
    const d = b.dataset;
    if (d.verMovs) { Object.assign(filtrosMov, { busca: '', status: 'todos', conta: d.verMovs }); fl.fechar(); return; }
    if (d.contaAbrir) abrir(detalheConta(conta(d.contaAbrir), dados), 'Conta');
    else if (d.editarConta) abrir(formConta(bruta(d.editarConta) || conta(d.editarConta)), 'Editar conta');
    else if (d.reajustar) abrir(formReajuste(conta(d.reajustar)), 'Reajustar saldo');
    else if (d.apagarConta) {
      const erro = podeApagarConta(dados.contas);
      if (erro) { avisar(erro, 'erro'); return; }
      abrir(confirmarApagarConta(conta(d.apagarConta)), 'Apagar conta');
    } else if (d.confirmarApagarConta) {
      b.disabled = true;
      if (await salvar(() => gravarContas(dados, { apagar: [d.confirmarApagarConta] }), 'Conta apagada.')) { fl.fechar(); renderizar(); } else b.disabled = false;
    } else if (b.hasAttribute('data-sinal')) b.textContent = b.textContent === '−' ? '+' : '−';
  }

  tela.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-conta-abrir],[data-nova-conta],[data-reordenar],[data-mover]');
    if (!b) return;
    const d = b.dataset;
    if (d.contaAbrir) abrir(detalheConta(conta(d.contaAbrir), dados), 'Conta');
    else if (b.hasAttribute('data-nova-conta')) abrir(formConta(null), 'Nova conta');
    else if (d.reordenar === 'iniciar') { reordenando = true; ordemTemporaria = dados.contas.map((c) => c.id); renderizar(); }
    else if (d.reordenar === 'cancelar') { reordenando = false; ordemTemporaria = null; renderizar(); }
    else if (d.mover) {
      const i = ordemTemporaria.indexOf(d.mover);
      const j = i + Number(d.dir);
      [ordemTemporaria[i], ordemTemporaria[j]] = [ordemTemporaria[j], ordemTemporaria[i]];
      renderizar();
    } else if (d.reordenar === 'salvar') {
      const fontes = dados.brutos.contas.length ? dados.brutos.contas : dados.contas;
      const novas = reordenarContas(ordemTemporaria.map((id) => fontes.find((c) => c.id === id)).filter(Boolean))
        .map(({ _saldoInicial, _ordem, ...resto }) => resto);
      b.disabled = true;
      if (await salvar(() => gravarContas(dados, { docs: novas }), 'Ordem das contas salva.')) { reordenando = false; ordemTemporaria = null; renderizar(); } else b.disabled = false;
    }
  }, { signal });
  signal.addEventListener('abort', () => { folha?.fechar(); if (!tela.isConnected || location.hash !== '#/carteira') { reordenando = false; ordemTemporaria = null; } });
}
