// Eventos do Calendário: marcar, abrir, ligar gastos, fechar com o valor real e ver se
// todos cabem. As contas estão em motor/eventos.js e motor/cabe.js.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { folhaForm, campoMoeda, topoFolha, botaoFechar } from '../ui/campos.js';
import { paraNumero } from '../motor/dinheiro.js';
import { dataISO, lerDataBR, nomeMes } from '../motor/datas.js';
import { possoGastar } from '../motor/caixa.js';
import { contaDoEvento, seGastar, visaoDosEventos } from '../motor/cabe.js';
import { tiposDeEvento, nomeDoTipo, salvarTipo, tirarTipo, salvarEvento, registrarPassado, fecharEvento, reabrirEvento, apagarEvento, ligarAoEvento, previsaoDoTipo, dataDoEvento, gastosDoEvento, memoriaDoEvento, contarTipo } from '../motor/eventos.js';
import { gravarRaiz, gravarLancamentos } from '../dados/gravacao.js';
import { abrirLancamento } from './lancamento.js';

const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const dois = (n) => String(n).padStart(2, '0');
const diaMes = (d) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;
const comAno = (d) => (d.getFullYear() === new Date().getFullYear() ? diaMes(d) : `${diaMes(d)}/${d.getFullYear()}`);
const porExtenso = (d) => `${SEMANA[d.getDay()]}, ${d.getDate()} de ${nomeMes(d.getMonth())}${d.getFullYear() === new Date().getFullYear() ? '' : ` de ${d.getFullYear()}`}`;
const meiaNoiteDeHoje = () => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth(), h.getDate()); };
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

async function gravar(fazer, msg) {
  try { await fazer(); avisar(msg, 'sucesso'); return true; } catch (e) {
    console.error('Vard: evento', e);
    avisar('Não foi possível salvar. Nada foi alterado.', 'erro');
    return false;
  }
}

/** De onde vem o número da previsão, sempre dito ao lado dele. */
function deOnde(p) {
  const faixa = p.n > 1 ? html`, que custaram de ${valor(p.minimo)} a ${valor(p.maximo)}` : '';
  if (p.de === 'pessoa') return html`Estimativa sua.${p.n ? html` Seu histórico diz ${valor(p.historico)}.` : ''}`;
  if (p.de === 'marcado') return html`Previsão de quando você marcou.`;
  return html`${p.base.charAt(0).toUpperCase()}${p.base.slice(1)}${faixa}.${p.poucaBase ? ' Ainda é pouca base: pode errar bastante.' : ''}`;
}

// ---------- Marcar e editar ----------

/** `dia`: Date do dia tocado. Nada vem escolhido além dele. */
export function abrirMarcarEvento(dados, { dia = null, id = null, aoMudar, sobre = false } = {}) {
  const ev = id ? dados.eventos.find((e) => e.id === id) : null;
  const titulo = ev ? 'Editar evento' : 'Marcar evento';
  const tipos = tiposDeEvento(dados);
  if (ev && !tipos.some((t) => t.id === ev.tipo)) tipos.push({ id: ev.tipo, nome: nomeDoTipo(dados, ev.tipo) });
  const folha = abrirFolha(folhaForm('evento', titulo, html`
    <fieldset class="ev-tipos"><legend>O que vai ser</legend>
      ${tipos.map((t) => html`<label><input type="radio" name="tipo" value="${t.id}" ${ev?.tipo === t.id ? 'checked' : ''}><span>${t.nome}</span></label>`)}
      <label><input type="radio" name="tipo" value="novo"><span>${icone('mais', 14)} Outro tipo</span></label></fieldset>
    <label class="campo" data-novo-tipo hidden><span>Nome do tipo</span><input name="novoTipo" maxlength="30" placeholder="Ex.: Futebol" autocomplete="off"></label>
    <div class="duas">
      <label class="campo"><span>Dia</span><input type="date" name="data" value="${ev?.data || (dia ? dataISO(dia) : '')}"></label>
      <label class="campo"><span>Nome (opcional)</span><input name="titulo" maxlength="60" autocomplete="off" value="${ev && ev.titulo !== nomeDoTipo(dados, ev.tipo) ? ev.titulo : ''}" placeholder="Ex.: Da Ana"></label>
    </div>
    <div data-quanto>${campoMoeda('estimativa', 'Quanto acha que vai gastar', ev?.estimativa)}</div>
    <div class="ev-previa" data-efeito role="status"></div>
    ${ev ? '' : html`<button type="button" class="ini-mais ev-gerir" data-gerir>Editar tipos</button>`}`,
  { botao: ev ? 'Salvar' : 'Marcar evento' }), { rotulo: titulo, sobre, aoClicar: (e, f) => { if (e.target.closest('[data-gerir]')) gerirTipos(dados, f, aoMudar); } });
  const form = folha.corpo.querySelector('form');

  /** O que o formulário diz, sem gravar. Em tipo novo, os tipos já com ele. */
  const ler = () => {
    const el = form.elements;
    let tipo = el.tipo.value, tiposEvento = null;
    if (tipo === 'novo') {
      const r = salvarTipo(dados, el.novoTipo.value);
      if (r.erro) return { erro: r.erro };
      tipo = r.id; tiposEvento = r.tipos;
    }
    const com = tiposEvento ? { ...dados, tiposEvento } : dados;
    const f = { tipo, data: el.data.value, titulo: el.titulo.value, estimativa: paraNumero(el.estimativa.value) };
    const passado = !ev && dataDoEvento(f) && dataDoEvento(f) < meiaNoiteDeHoje();
    const r = passado ? registrarPassado(com, f) : salvarEvento(com, f, id);
    return r.erro ? r : { ...r, tiposEvento, passado, com };
  };
  /** Previsão do tipo escolhido e o que muda no "pode gastar", antes de salvar. */
  const mostrar = () => {
    const el = form.elements, tipo = el.tipo.value, data = dataDoEvento({ data: el.data.value });
    form.querySelector('[data-novo-tipo]').hidden = tipo !== 'novo';
    const passado = !ev && data && data < meiaNoiteDeHoje();
    const h = tipo && tipo !== 'novo' ? previsaoDoTipo(dados, tipo, { exceto: id }) : { n: 0 };
    form.querySelector('[data-quanto] .campo > span').textContent = passado ? 'Quanto gastou' : h.n ? 'Quer usar outro valor? (opcional)' : 'Quanto acha que vai gastar';
    const r = tipo ? ler() : {};
    const alvo = form.querySelector('[data-efeito]');
    const historico = h.n && !passado ? html`<p><b>Previsão: ${valor(h.valor)}</b><span>${deOnde({ ...h, de: 'historico' })}</span></p>` : tipo && !passado && !h.n ? html`<p><span>Ainda não há evento fechado deste tipo. A estimativa fica como sua; depois do evento, o valor real ensina a próxima previsão.</span></p>` : '';
    let efeito = '';
    if (r.evento && passado) efeito = html`<p><span>Já passou: entra só no histórico, para as próximas previsões. Não mexe no seu saldo.</span></p>`;
    else if (r.evento) {
      const a = possoGastar(dados), b = possoGastar({ ...r.com, eventos: r.eventos });
      efeito = b.falta > 0.005 && b.falta > a.falta ? html`<p class="ev-previa__falta"><b>Com ele, faltam ${valor(b.falta)}</b><span>O aperto é em ${comAno(b.quando)}. Você pode marcar mesmo assim.</span></p>`
        : a.valor !== b.valor ? html`<p><b>Pode gastar: ${valor(b.valor)}</b><span>Hoje está em ${valor(a.valor)}. A diferença fica separada para o evento.</span></p>` : '';
    }
    montar(alvo, html`${historico}${efeito}`);
  };
  form.addEventListener('input', mostrar);
  form.addEventListener('change', mostrar);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = ler();
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    const botao = form.querySelector('[type=submit]');
    botao.disabled = true;
    const ok = await gravar(() => gravarRaiz(dados, { eventos: r.eventos, ...(r.tiposEvento ? { tiposEvento: r.tiposEvento } : {}) }), ev ? 'Evento salvo.' : r.passado ? 'Guardado no histórico.' : 'Evento marcado.');
    if (!ok) { botao.disabled = false; return; }
    if (sobre) folha.voltar(); else folha.fechar();
    aoMudar?.();
  });
  mostrar();
}

function gerirTipos(dados, folha, aoMudar) {
  abrirFolha(() => html`${topoFolha('Tipos de evento')}
    <ul class="ev-lista">${tiposDeEvento(dados).map((t) => html`<li><form data-tipo="${t.id}"><input name="nome" value="${t.nome}" maxlength="30" autocomplete="off" aria-label="Nome do tipo"><button type="submit" class="ini-mais">Salvar</button><button type="button" class="botao-ic botao-ic--p" data-tirar="${t.id}" aria-label="Tirar ${t.nome}">${icone('fechar', 14)}</button></form></li>`)}</ul>
    <p class="suave pequeno">Tirar um tipo não apaga os eventos dele. Se você criar de novo com o mesmo nome, o histórico volta.</p>`,
  { rotulo: 'Tipos de evento', aoFechar: () => aoMudar?.(), aoClicar: async (e, f) => {
    const b = e.target.closest('[data-tirar]');
    if (b && await gravar(() => gravarRaiz(dados, { tiposEvento: tirarTipo(dados, b.dataset.tirar) }), 'Tipo tirado da lista.')) f.refazer();
  } }).corpo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = salvarTipo(dados, e.target.elements.nome.value, e.target.dataset.tipo);
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    await gravar(() => gravarRaiz(dados, { tiposEvento: r.tipos }), 'Tipo salvo.');
  });
}

// ---------- O evento aberto ----------

function corpoDoEvento(dados, id) {
  const c = contaDoEvento(dados, id);
  if (!c) return html`${topoFolha('Evento')}<p class="suave">Este evento não existe mais.</p>`;
  const fechado = c.fase === 'fechado', dia = comAno(c.data);
  const memoria = memoriaDoEvento(dados.lancamentos, id);
  const topo = html`<header class="folha__topo"><span class="etiqueta etiqueta--${c.fase === 'fechar' ? 'atencao' : 'neutro'}">${{ antes: 'Marcado', hoje: 'É hoje', fechar: 'Falta fechar', fechado: 'Fechado' }[c.fase]}</span>${botaoFechar()}</header>
    <h2 class="folha__titulo">${c.titulo}</h2>
    <p class="suave pequeno">${c.titulo === c.nomeTipo ? '' : `${c.nomeTipo} · `}${porExtenso(c.data)}</p>`;
  const lista = memoria.length ? html`<h3 class="ini-sub">${fechado ? 'O que teve' : 'Já gasto neste evento'}</h3>
    <ul class="ev-lista">${memoria.map((m) => html`<li><span><b>${m.nome}</b>${m.qtd ? html`<small>${String(m.qtd).replace('.', ',')} ${m.un}</small>` : ''}</span><span>${valor(m.valor)}</span></li>`)}</ul>
    <button type="button" class="ini-mais" data-tirar-gastos>Tirar um gasto</button>` : '';
  if (fechado) {
    const d = c.diferenca;
    return html`${topo}
      <div class="folha__valor">${valorGrande(c.real)}</div>
      <p class="ini-explica">${c.previsto === null ? 'Anotado depois que passou, sem previsão.' : Math.abs(d) < 0.005 ? 'Custou exatamente o previsto.' : html`Custou ${valor(Math.abs(d))} a ${d > 0 ? 'mais' : 'menos'} que o previsto.`}</p>
      <dl class="ini-conta-mes">${c.previsto === null ? '' : html`<div><dt>${c.evento.fechado.estimado ? 'Sua estimativa' : 'Previsto'}</dt><dd>${valor(c.previsto)}</dd></div>`}
        <div class="ini-conta-mes__total"><dt>Gasto real</dt><dd>${valor(c.real)}</dd></div></dl>
      ${c.evento.fechado.informado && Math.abs(c.evento.fechado.informado - c.gasto) > 0.005 ? html`<p class="ini-nota">O total é o que você informou. Lançados neste evento: ${valor(c.gasto)}.</p>` : ''}
      ${lista}
      <div class="folha__acoes"><button type="button" class="botao botao--vidro" data-reabrir>Reabrir</button><button type="button" class="botao botao--vidro botao--perigo" data-apagar-evento>Apagar evento</button></div>`;
  }
  const passou = c.fase === 'fechar';
  return html`${topo}
    <div class="folha__valor">${valorGrande(c.previsto)}</div>
    <p class="suave pequeno">${deOnde(c.previsao)}</p>
    <div class="ev-teto ${c.falta > 0 ? 'ev-teto--falta' : ''}">${c.falta > 0
      ? html`<span>Não fecha: faltam</span><b>${valor(c.falta)}</b><small>O aperto é em ${comAno(c.quando)}.</small>`
      : html`<span>${passou || c.fase === 'hoje' ? 'Fora o evento, você pode gastar' : `Até ${dia} você pode gastar no máximo`}</span><b>${valor(c.podeGastar)}</b><small>${c.reserva > 0 ? html`${valor(c.reserva)} estão separados para o evento.` : 'O previsto já foi todo gasto.'}</small>`}</div>
    ${c.passou > 0 ? html`<p class="ini-nota">Já passou ${valor(c.passou)} do previsto.</p>` : ''}
    ${passou ? html`<p class="ini-nota">O dia passou. Feche com o valor real para soltar o que sobrou.</p>` : html`
    <h3 class="ini-sub">A conta até ${dia}</h3>
    <dl class="ini-conta-mes">
      <div><dt>Livre hoje</dt><dd>${valor(c.livre)}</dd></div>
      <div><dt>Entra até lá</dt><dd>${c.totalEntradas > 0 ? html`+ ${valor(c.totalEntradas)}` : 'Nada lançado'}</dd></div>
      <div><dt>Contas até lá</dt><dd>${c.totalSaidas > 0 ? html`− ${valor(c.totalSaidas)}` : 'Nenhuma'}</dd></div>
      <div><dt>Este evento${c.gasto > 0 ? html`<small>falta gastar</small>` : ''}</dt><dd>− ${valor(c.reserva)}</dd></div>
      <div class="ini-conta-mes__total"><dt>${c.noDia < 0 ? 'Falta depois dele' : 'Sobra depois dele'}</dt><dd class="${c.noDia < 0 ? 'sai' : ''}">${valor(Math.abs(c.noDia))}</dd></div>
    </dl>
    ${c.apertaDepois ? html`<p class="ini-nota">O máximo é menor que essa sobra porque o dia mais apertado vem depois, em ${comAno(c.quando)}.</p>` : ''}
    <form class="ev-se" data-se data-livre novalidate>${campoMoeda('se', 'E se eu gastar', 0)}<p role="status" data-se-diz></p></form>`}
    ${lista}
    <div class="folha__acoes">
      ${c.fase === 'antes' ? '' : html`<button type="button" class="botao botao--branco" data-fechar-evento>Fechar com o valor real</button>`}
      <button type="button" class="botao ${c.fase === 'antes' ? 'botao--branco' : 'botao--vidro'}" data-gasto-evento>Anotar gasto</button>
      <div class="acoes-linha"><button type="button" class="botao botao--vidro" data-juntar>Ligar gasto</button><button type="button" class="botao botao--vidro" data-editar-evento>Editar</button></div>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar-evento>Apagar evento</button></div>`;
}

export function abrirEvento(dados, id, { aoMudar, sobre = false } = {}) {
  const crus = () => [...dados.brutos.despesas.values()];
  const mudou = () => { folha.refazer(); aoMudar?.(); };
  const folha = abrirFolha(() => corpoDoEvento(dados, id), { rotulo: 'Evento', sobre, aoClicar: async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const tem = (nome) => b.hasAttribute(nome);
    if (tem('data-editar-evento')) abrirMarcarEvento(dados, { id, sobre: true, aoMudar });
    else if (tem('data-gasto-evento')) abrirLancamento(dados, { modo: 'saida', eventoId: id, sobre: true, aoSalvar: mudou });
    else if (tem('data-juntar')) juntar(dados, id, mudou);
    else if (tem('data-tirar-gastos')) juntar(dados, id, mudou, true);
    else if (tem('data-fechar-evento')) fechar(dados, id, mudou);
    else if (tem('data-reabrir')) { if (await gravar(() => gravarRaiz(dados, { eventos: reabrirEvento(dados, id) }), 'Evento reaberto.')) mudou(); }
    else if (tem('data-apagar-evento')) {
      folha.avancar(html`${topoFolha('Apagar este evento?')}
        <p class="suave">Os gastos ligados a ele continuam no Extrato. A previsão e o valor real dele saem do histórico.</p>
        <div class="folha__acoes"><button type="button" class="botao botao--perigo-cheio" data-apagar-mesmo>Apagar evento</button></div>`);
    } else if (tem('data-apagar-mesmo')) {
      b.disabled = true;
      const r = apagarEvento(dados, id, crus());
      const ok = await gravar(async () => { await gravarRaiz(dados, { eventos: r.eventos }); if (r.docs.length) await gravarLancamentos(dados, r.docs); }, 'Evento apagado.');
      if (ok) { folha.fechar(); aoMudar?.(); } else b.disabled = false;
    }
  } });
  folha.corpo.addEventListener('submit', (e) => { if (e.target.matches('[data-se]')) e.preventDefault(); });
  const simular = (e) => {
    if (e.target.name !== 'se') return;
    const x = paraNumero(e.target.value), alvo = folha.corpo.querySelector('[data-se-diz]');
    if (!(x > 0)) { alvo.replaceChildren(); return; }
    const r = seGastar(dados, x);
    montar(alvo, r.cabe ? html`Cabe. Ainda sobram ${valor(r.resta)} para gastar.`
      : html`Faltam <b class="sai">${valor(r.falta)}</b> em ${comAno(r.quando)}${r.evento ? html`, e quem aperta é ${r.evento.id === id ? 'este evento' : r.evento.titulo}` : ''}.`);
  };
  folha.corpo.addEventListener('input', simular);
  folha.corpo.addEventListener('change', simular);
}

function fechar(dados, id, mudou) {
  const gasto = contaDoEvento(dados, id).gasto;
  const folha = abrirFolha(folhaForm('fechar-evento', 'Quanto custou de verdade?', html`
    ${gasto > 0 ? html`<p class="suave">Neste evento estão lançados ${valor(gasto)}. Deixe em branco para usar esse total.</p>` : ''}
    ${campoMoeda('real', gasto > 0 ? 'Outro total (opcional)' : 'Total gasto', 0)}
    <p class="suave pequeno">Serve para comparar com o previsto e acertar o próximo. Não cria lançamento.</p>`, { botao: 'Fechar evento' }), { rotulo: 'Fechar evento', sobre: true });
  folha.corpo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = fecharEvento(dados, id, { informado: paraNumero(e.target.elements.real.value) });
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    if (await gravar(() => gravarRaiz(dados, { eventos: r.eventos }), 'Evento fechado.')) { folha.voltar(); mudou(); }
  });
}

/** Ligar gastos que já estão no Extrato (de 30 dias antes a 30 depois) ou, com `tirar`, soltar os ligados. */
function juntar(dados, id, mudou, tirar = false) {
  const data = dataDoEvento(dados.eventos.find((e) => e.id === id));
  const lista = tirar ? gastosDoEvento(dados.lancamentos, id) : dados.lancamentos.filter((l) => {
    const d = lerDataBR(l.dataLancamento || l.vencimento);
    return d && Math.abs(d - data) <= 30 * 864e5 && !l.eventoId && !l.isRecorrente && !l.isAjuste && !l.isTransferencia && l.natureza !== 'Receita' && l.tipo !== 'Receita';
  }).sort((a, b) => Math.abs(lerDataBR(a.dataLancamento || a.vencimento) - data) - Math.abs(lerDataBR(b.dataLancamento || b.vencimento) - data)).slice(0, 60);
  const titulo = tirar ? 'Tirar do evento' : 'Ligar já lançado';
  const folha = abrirFolha(html`${topoFolha(titulo)}${lista.length ? html`<ul class="ev-lista">${lista.map((l) => html`<li><span><b>${l.descricao}</b><small>${l.dataLancamento || l.vencimento} · ${l.categoria || ''}</small></span><span>${valor(paraNumero(l.valor))}</span><button type="button" class="ini-mais" data-id="${l.id}">${tirar ? 'Tirar' : 'Ligar'}</button></li>`)}</ul>` : html`<p class="suave">Não há gasto lançado perto desse dia.</p>`}`, { rotulo: titulo, sobre: true, aoClicar: async (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    const l = dados.brutos.despesas.get(b.dataset.id);
    // a compra parcelada é uma só: todas as parcelas vão juntas
    const docs = l.totalParcelas > 1 ? [...dados.brutos.despesas.values()].filter((d) => d.transacaoId && d.transacaoId === l.transacaoId) : [l];
    b.disabled = true;
    if (await gravar(() => gravarLancamentos(dados, ligarAoEvento(docs.length ? docs : [l], tirar ? null : id)), tirar ? 'Tirado do evento. Continua no Extrato.' : 'Ligado ao evento.')) {
      const ids = new Set((docs.length ? docs : [l]).map((d) => String(d.id)));
      folha.corpo.querySelectorAll('[data-id]').forEach((x) => { if (ids.has(x.dataset.id)) x.closest('li').remove(); });
      mudou();
    } else b.disabled = false;
  } });
}

// ---------- Todos juntos ----------

/** Cabem todos? Por mês ou em seis meses, com o que aperta e quantos ainda cabem. */
export function abrirEventosDoPeriodo(dados, { aoMudar } = {}) {
  let seis = false;
  const corpo = () => {
    const h = new Date(), ate = new Date(h.getFullYear(), h.getMonth() + (seis ? 6 : 1), 0);
    const v = visaoDosEventos(dados, h, { ate });
    const n = v.eventos.length, cabemTodos = v.cabem === n;
    return html`${topoFolha('Seus eventos')}
      <div class="segmento ev-prazo" role="radiogroup">${[['', `Até ${diaMes(ate)}`], ['1', 'Seis meses']].map(([x, t]) => html`<label class="segmento__op"><input type="radio" name="ev-prazo" value="${x}" ${!!x === seis ? 'checked' : ''}><span>${x || !seis ? t : 'Este mês'}</span></label>`)}</div>
      ${n ? html`<p class="ini-explica">${v.jaFalta ? html`Já faltam ${valor(v.jaFalta)} mesmo sem nenhum evento.`
        : cabemTodos ? html`${n === 1 ? 'Cabe' : `Cabem os ${n}`}. São ${valor(v.custo)} previstos, e sem eventos você poderia gastar ${valor(v.sobra)}.`
        : html`${v.cabem ? `${v.cabem === 1 ? 'Cabe 1' : `Cabem ${v.cabem}`} de ${n}` : 'Não cabe'}. Quem aperta é ${v.aperta?.titulo}, em ${valor(v.aperta?.falta || 0)}.`}</p>
      <ul class="ev-lista">${v.eventos.map((s) => html`<li><button type="button" data-ver-evento="${s.id}"><span><b>${s.titulo}</b><small>${comAno(s.data)} · ${s.nomeTipo}</small></span><span><b>${valor(s.reserva)}</b><small class="${s.cabe ? '' : 'sai'}">${s.cabe ? 'Cabe' : 'Não cabe'}</small></span></button></li>`)}</ul>` : html`<p class="suave">Nenhum evento aberto neste período.</p>`}
      ${v.mais.some((t) => t.quantos > 0) ? html`<h3 class="ini-sub">Ainda caberiam, um tipo ou outro</h3><ul class="ev-lista">${v.mais.filter((t) => t.quantos > 0).map((t) => html`<li><span><b>${contarTipo(Math.min(t.quantos, 99), t.nome)}</b><small>${valor(t.valor)} cada${t.poucaBase ? ', com pouca base' : ''}</small></span></li>`)}</ul>` : ''}`;
  };
  const folha = abrirFolha(corpo, { rotulo: 'Seus eventos', aoClicar: (e) => {
    const b = e.target.closest('[data-ver-evento]');
    if (b) abrirEvento(dados, b.dataset.verEvento, { sobre: true, aoMudar });
  } });
  folha.corpo.addEventListener('change', (e) => { if (e.target.name === 'ev-prazo') { seis = !!e.target.value; folha.refazer(); } });
}

// ---------- No Calendário ----------

/** O evento na lista do dia: previsto antes, gasto real depois. */
export function linhaDoEvento(s) {
  const fechado = s.fase === 'fechado';
  return html`<li><button type="button" class="cal-linha" data-evento="${s.id}">
    <span class="cal-linha__ic">${icone('calendario', 20)}</span>
    <span class="cal-linha__texto"><b>${s.titulo}</b><small>${s.titulo === s.nomeTipo ? 'Evento' : s.nomeTipo}${fechado && s.previsto !== null ? html` · previsto ${valor(s.previsto)}` : s.gasto > 0 && !fechado ? html` · já gasto ${valor(s.gasto)}` : ''}</small></span>
    <span class="cal-linha__fim"><b>${valor(fechado ? s.real : s.previsto)}</b><small class="${s.fase === 'fechar' ? 'cal-linha__espera' : ''}">${{ antes: 'Previsto', hoje: 'Previsto', fechar: 'Falta fechar', fechado: 'Gasto real' }[s.fase]}</small></span></button></li>`;
}

/** Uma linha só, acima dos dias, quando há evento aberto no mês. */
export function resumoDosEventos(agenda) {
  const abertos = agenda.dias.slice(1).flatMap((d) => d.eventos).filter((s) => s.fase !== 'fechado');
  return abertos.length ? html`<button type="button" class="cal-eventos" data-eventos><span>${plural(abertos.length, 'evento marcado', 'eventos marcados')}</span><b>${valor(agenda.reservado)}</b><small>separados</small>${icone('seta', 16)}</button>` : '';
}
