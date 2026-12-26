// Importar extrato: a pessoa escolhe o arquivo do banco, o app lê aqui mesmo no aparelho,
// diz o que entendeu e só grava depois do "Lançar". Quem lê e classifica é motor/importar;
// aqui fica a conversa: de que conta é, o que falta dizer e o que vai entrar.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { selo } from '../ui/selo.js';
import { dobra } from '../ui/dobra.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha, campoTexto, campoLista, mascara } from '../ui/campos.js';
import { valor } from '../ui/valores.js';
import { logoDoLancamento } from '../ui/logo-marca.js';
import { escolherQualquer } from '../ui/arquivos.js';
import { abrirPdf } from '../ui/leitor-pdf.js';
import { estado } from '../ui/estado.js';
import { BANCOS } from '../dados/bancos.js';
import { BAIXAR, BAIXAR_GERAL } from '../textos/baixar-extrato.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { gravarMudancas, gravarContas } from '../dados/gravacao.js';
import { salvarConta, ehCofrinho } from '../motor/contas.js';
import { TERCEIRO } from '../motor/lancamentos.js';
import { saldoDaConta } from '../motor/saldos.js';
import { nomeMesCurto, lerDataBR, dataBR } from '../motor/datas.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { abrirFormCartao } from './cartoes.js';
import { lerArquivo } from '../motor/importar/ler.js';
import { propor, acharDestino, saldoDeHoje } from '../motor/importar/casar.js';
import { montar as montarDocs, semResposta, vaiEntrar, importacoes, desfazer, aplicarCategoria } from '../motor/importar/montar.js';

const NOVA = 'nova';
// o que está em andamento continua ao trocar de tela, até o app fechar
let em = null, dono = null;
const comecar = () => { em = { fase: 'inicio', fila: [], total: 0, p: null, lidos: 0, senha: null, feito: null, saldo: null }; };

const diaMes = (d) => { const x = lerDataBR(d); return x ? `${x.getDate()} de ${nomeMesCurto(x.getMonth()).toLowerCase()}` : ''; };
const periodo = (de, ate) => (!de ? '' : de === ate ? diaMes(de) : `${diaMes(de)} a ${diaMes(ate)}`);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const isoDe = (d) => (d ? d.split('/').reverse().join('-') : '');
const comSinal = (n) => html`<b class="${n > 0 ? 'imp-entra' : ''}">${n > 0 ? '+' : ''}${valor(Math.abs(n))}</b>`;

// ---------- 1. Escolher o arquivo ----------

function inicio(dados) {
  const antes = importacoes(dados);
  const meus = [...new Set(dados.contas.map((c) => c.banco))].filter((b) => BANCOS[b] && b !== 'carteira' && b !== 'outros');
  const bancos = [...meus, ...Object.keys(BAIXAR).filter((b) => !meus.includes(b))];
  const qual = em.bancoAjuda && bancos.includes(em.bancoAjuda) ? em.bancoAjuda : bancos[0];
  return html`
  <div class="imp-abre">
    <span class="imp-abre__ic" aria-hidden="true">${icone('importar', 30)}</span>
    <h2>Traga o extrato do seu banco</h2>
    <p class="suave">O Vard lê o arquivo, separa cada gasto na categoria e mostra tudo para você conferir antes de lançar.</p>
    <button type="button" class="botao botao--branco" data-escolher ${em.fase === 'lendo' ? 'disabled' : ''}>${em.fase === 'lendo' ? 'Lendo o arquivo…' : 'Escolher arquivo'}</button>
    <small class="suave">Extrato da conta ou fatura do cartão, em OFX, CSV, Excel ou PDF</small>
    ${em.erro ? html`<p class="imp-aviso" role="alert">${icone('alerta', 18)}<span>${em.erro}</span></p>` : ''}
  </div>
  ${dobra('imp-baixar', 'Como baixar no meu banco', '', html`
    ${campoLista('bancoAjuda', 'Banco', bancos.map((b) => [b, BANCOS[b].nome]), qual)}
    <ol class="imp-passos">${(BAIXAR[qual] || BAIXAR_GERAL).map((x) => html`<li>${x}</li>`)}</ol>
    <p class="suave pequeno">O banco pode mudar o nome dos menus. No iPhone, salve o arquivo em Arquivos e depois escolha ele aqui.</p>`)}
  ${dobra('imp-seguro', 'É seguro?', '', html`<p class="imp-texto">O arquivo é lido aqui no seu aparelho. Ele não é enviado nem guardado: ficam só os lançamentos que você confirmar. O Vard nunca pede a senha do banco.</p>`)}
  ${antes.length ? dobra('imp-antes', 'Importações anteriores', String(antes.length), html`<ul class="imp-lista">${antes.map((g) => html`<li class="imp-feita">
    <span class="imp-item__texto"><b>${destino(dados, g.cartaoId, g.contaId)}</b><small>${[plural(g.quantos, 'lançamento', 'lançamentos'), periodo(g.de, g.ate)].filter(Boolean).join(' · ')}</small></span>
    <button type="button" class="botao botao--vidro botao--p" data-desfazer="${g.lote}">Desfazer</button></li>`)}</ul>`) : ''}`;
}
const nomeDoCartao = (c) => `${c.apelido || c.nome || 'Cartão'} •••• ${c.final}`;
const destino = (dados, cartaoId, contaId) => { const c = (dados.cartoes || []).find((x) => x.id === cartaoId); return c ? nomeDoCartao(c) : dados.contas.find((x) => x.id === contaId)?.nome || 'Extrato'; };

function pedirSenha() {
  return html`<form class="imp-abre" data-senha novalidate>
    <span class="imp-abre__ic" aria-hidden="true">${icone('cadeado', 28)}</span>
    <h2>Este PDF tem senha</h2>
    <p class="suave">É a senha do arquivo, não a do banco. Costuma ser o começo do seu CPF, ou ele inteiro, só com números.</p>
    <input class="imp-senha" name="senha" type="password" autocomplete="off" inputmode="numeric" aria-label="Senha do arquivo" placeholder="Senha do arquivo">
    ${em.senha.errada ? html`<p class="imp-aviso" role="alert">${icone('alerta', 18)}<span>A senha não abriu o arquivo. Tente de novo.</span></p>` : ''}
    <button type="submit" class="botao botao--branco">Abrir</button>
    <button type="button" class="botao botao--fantasma" data-cancelar>Cancelar</button>
  </form>`;
}

// ---------- 2. Conferir ----------

const contasPara = (dados, p) => dados.contas.filter((c) => c.id !== p.contaId);
const nomeDaConta = (dados, id) => { const c = dados.contas.find((x) => x.id === id); return c ? (ehCofrinho(c) ? `${c.nome} (cofrinho)` : c.nome) : ''; };
const outraConta = (dados, p, x) => (x.destinoId === TERCEIRO ? 'uma conta fora do Vard' : nomeDaConta(dados, x.destinoId));

/** Em uma linha, o que vai acontecer com o item. */
function oQueE(dados, p, x) {
  if (x.situacao === 'ja') return x.motivo || (x.com ? `É “${x.com.descricao}”` : 'Já está no Vard');
  if (x.situacao === 'fora' || x.destinoId === 'fora') return x.motivo || (x.oque === 'guardado' ? 'Dinheiro guardado: não é gasto' : 'Não vai ser lançado');
  if (x.situacao === 'baixa') return `Marca “${x.com.descricao}” como ${x.valor > 0 ? 'recebido' : 'pago'}`;
  if (x.oque === 'fatura' && x.fatura) return `Paga a fatura do ${nomeDoCartao(dados.cartoes.find((c) => c.id === x.fatura.cartaoId))}`;
  if (['propria', 'guardado', 'saque'].includes(x.oque) && x.destinoId !== 'gasto') return x.destinoId ? `${x.valor < 0 ? 'Vai para' : 'Vem de'} ${outraConta(dados, p, x)}` : 'Transferência: falta dizer a conta';
  return [x.categoria, x.subcategoria].filter(Boolean).join(' · ') + (x.parcelas > 1 ? ` · ${x.parcela} de ${x.parcelas}` : '');
}
function comoLancamento(p, x) {
  const t = ['propria', 'guardado', 'saque'].includes(x.oque) && x.destinoId && !['gasto', 'fora'].includes(x.destinoId);
  return { descricao: x.descricao, categoria: x.categoria, subcategoria: x.subcategoria, _receita: x.valor > 0, natureza: x.natureza, contaId: p.contaId, isTransferencia: t, isTerceiro: x.destinoId === TERCEIRO, direcao: x.valor > 0 ? 'entrada' : 'saida' };
}
const linha = (dados, p, x, cats) => {
  const l = comoLancamento(p, x);
  if (l.isTransferencia) l.subcategoria = nomeDaConta(dados, x.destinoId).replace(/ \(cofrinho\)$/, '');
  return html`<li><button type="button" class="imp-item" data-item="${x.i}">${logoDoLancamento(l, dados, cats)}
    <span class="imp-item__texto"><b>${x.descricao}</b><small>${diaMes(x.data)} · ${oQueE(dados, p, x)}</small></span>${comSinal(x.valor)}</button></li>`;
};

/** Junta os itens de mesma chave: uma resposta vale para todos. */
function juntos(itens) {
  const g = new Map();
  for (const x of itens) { if (!g.has(x.chave)) g.set(x.chave, []); g.get(x.chave).push(x); }
  return [...g.values()].sort((a, b) => b.length - a.length || Math.abs(b.reduce((s, x) => s + x.valor, 0)) - Math.abs(a.reduce((s, x) => s + x.valor, 0)));
}

function deQuem(dados, p) {
  const e = p.extrato;
  if (e.tipo === 'cartao') {
    const cs = (dados.cartoes || []).filter((c) => c.tipo === 'credito');
    return html`
      ${cs.length ? campoLista('cartao', 'De qual cartão é esta fatura?', [...(p.cartaoId ? [] : [['', 'Escolher']]), ...cs.map((c) => [c.id, nomeDoCartao(c)])], p.cartaoId) : html`<p class="imp-texto">Esta é a fatura de um cartão${e.final ? ` final ${e.final}` : ''} que ainda não está no Vard.</p>`}
      ${p.cartaoId ? '' : html`<button type="button" class="botao ${cs.length ? 'botao--vidro' : 'botao--branco'}" data-novo-cartao>${icone('mais', 16)}<span class="rot">Cadastrar o cartão</span></button>`}
      ${p.cartaoId ? html`<label class="campo"><span>Vencimento da fatura</span><input type="date" name="vencimento" value="${isoDe(p.vencimento)}" required></label>
      <label class="interruptor"><span><b>Esta fatura já foi paga</b></span><input type="checkbox" name="paga" ${p.paga ? 'checked' : ''}><i></i></label>` : ''}`;
  }
  const contas = dados.contas.filter((c) => !ehCofrinho(c));
  const nova = e.banco && !contas.some((c) => c.banco === e.banco) ? [[NOVA, `Criar a conta ${BANCOS[e.banco].nome}`]] : [];
  return campoLista('conta', 'De qual conta é este extrato?', [...(p.contaId ? [] : [['', 'Escolher']]), ...nova, ...contas.map((c) => [c.id, c.nome])], p.contaId);
}

function conferir(dados) {
  const p = em.p, e = p.extrato, cats = listaDeCategorias(dados);
  const falta = !p.contaId || (e.tipo === 'cartao' && (!p.cartaoId || !p.vencimento));
  const entram = p.itens.filter(vaiEntrar), ja = p.itens.filter((x) => x.situacao === 'ja'), fora = p.itens.filter((x) => x.situacao === 'fora' || (x.situacao === 'novo' && x.destinoId === 'fora'));
  const perguntas = juntos(p.itens.filter((x) => x.situacao === 'novo' && x.oque === 'propria'));
  const duvida = juntos(entram.filter((x) => x.situacao === 'novo' && !x.certo && ['gasto', 'entrada', 'estorno'].includes(x.oque)));
  const lancar = entram.filter((x) => x.oque !== 'propria' || x.destinoId);
  const soma = (f) => entram.filter(f).reduce((s, x) => s + Math.abs(x.valor), 0);
  const faltam = semResposta(p).length;
  const novoSaldo = em.saldo;
  const lista = (itens) => html`<ul class="imp-lista">${[...itens].reverse().map((x) => linha(dados, p, x, cats))}</ul>`;
  return html`
  <div class="imp-conferir">
    <div class="imp-doc"><span class="imp-doc__selo">${selo(e.banco || 'outros')}</span><span class="imp-item__texto"><b>${e.tipo === 'cartao' ? 'Fatura' : 'Extrato'}${e.banco ? ` ${BANCOS[e.banco].nome}` : ''}</b><small>${periodo(e.de, e.ate)}${em.total > 1 ? ` · arquivo ${em.lidos + 1} de ${em.total}` : ''}</small></span>
      <button type="button" class="botao botao--fantasma botao--p" data-cancelar>Cancelar</button></div>
    ${e.confere === false ? html`<p class="imp-aviso">${icone('alerta', 18)}<span>O que li não bate com ${e.tipo === 'cartao' ? 'o total da fatura' : 'os saldos do extrato'}. Pode faltar ou sobrar alguma linha: confira com calma ou baixe em OFX.</span></p>` : ''}
    <div class="imp-caixa">${deQuem(dados, p)}</div>
    ${falta ? '' : html`
    ${perguntas.length ? html`<section class="imp-secao"><h2>Falta você dizer</h2><p class="suave">Este dinheiro ${perguntas.flat().length > 1 ? 'foi ou veio de contas suas' : `${perguntas[0][0].valor < 0 ? 'foi para' : 'veio de'} uma conta sua`}, então não é gasto nem entrada. Qual conta?</p>
      <div class="imp-caixa">${perguntas.map((g) => html`<label class="campo"><span>${g.length > 1 ? `${g.length} transferências` : `${g[0].valor < 0 ? 'Enviado' : 'Recebido'} em ${diaMes(g[0].data)}`} · ${valor(g.reduce((s, x) => s + Math.abs(x.valor), 0))}</span>
        <select data-propria="${g[0].chave}" aria-label="Conta"><option value="">Escolher</option>${contasPara(dados, p).map((c) => html`<option value="${c.id}" ${g[0].destinoId === c.id ? 'selected' : ''}>${nomeDaConta(dados, c.id)}</option>`)}<option value="${TERCEIRO}" ${g[0].destinoId === TERCEIRO ? 'selected' : ''}>Uma conta minha fora do Vard</option><option value="fora" ${g[0].destinoId === 'fora' ? 'selected' : ''}>Não lançar</option></select></label>`)}</div></section>` : ''}
    ${duvida.length ? html`<section class="imp-secao"><h2>Que gasto é este?</h2><p class="suave">O banco não diz para que foi. Escolha a categoria, ou deixe em Outros e mude depois.</p>
      <ul class="imp-lista">${duvida.slice(0, em.todas ? undefined : 6).map((g) => html`<li><button type="button" class="imp-item" data-item="${g[0].i}">
        <span class="logo-item logo-item--sem" aria-hidden="true"><span class="logo-item__reserva">${icone('ajuda', 18)}</span></span>
        <span class="imp-item__texto"><b>${g[0].descricao}</b><small>${g.length > 1 ? `${g.length} vezes` : diaMes(g[0].data)}</small></span>${comSinal(g.reduce((s, x) => s + x.valor, 0))}${icone('seta', 16)}</button></li>`)}</ul>
      ${duvida.length > 6 && !em.todas ? html`<button type="button" class="botao botao--vidro" data-todas>Ver mais ${duvida.length - 6}</button>` : ''}</section>` : ''}
    <section class="imp-secao imp-dobras">
      ${dobra('imp-lancar', 'Vai ser lançado', String(lancar.length), lancar.length ? html`<p class="imp-conta">${[soma((x) => x.valor < 0) ? html`<span>Sai ${valor(soma((x) => x.valor < 0))}</span>` : '', soma((x) => x.valor > 0) ? html`<span>Entra ${valor(soma((x) => x.valor > 0))}</span>` : '']}</p>${lista(lancar)}` : html`<p class="imp-texto">Nada de novo neste arquivo.</p>`)}
      ${ja.length ? dobra('imp-ja', 'Já estava no Vard', String(ja.length), html`<p class="suave pequeno">Não entra de novo. Se algum for outro lançamento, toque nele.</p>${lista(ja)}`) : ''}
      ${fora.length ? dobra('imp-fora', 'Fica de fora', String(fora.length), html`<p class="suave pequeno">Toque se quiser lançar.</p>${lista(fora)}`) : ''}
    </section>
    ${p.tipo === 'conta' && novoSaldo && lancar.length ? html`<label class="campo imp-saldo"><span>Quanto tem nesta conta hoje?</span><div class="campo__caixa"><small data-sinal>${novoSaldo.valor < 0 ? '−' : ''}R$</small><input name="saldo" inputmode="numeric" data-moeda value="${formatarNumero(Math.abs(novoSaldo.valor))}" autocomplete="off"></div>
      <small class="suave">${novoSaldo.doBanco ? `Pelo saldo que o banco pôs no arquivo${novoSaldo.data ? ` em ${diaMes(novoSaldo.data)}` : ''}. ` : 'É o saldo que o Vard já mostra. '}Se estiver diferente no banco, corrija.</small></label>` : ''}
    <div class="imp-pe"><button type="button" class="botao botao--branco" data-lancar ${faltam || !lancar.length ? 'disabled' : ''}>${faltam ? 'Diga a conta que falta' : lancar.length ? `Lançar ${lancar.length}` : 'Nada para lançar'}</button></div>`}
  </div>`;
}

// ---------- 3. Pronto ----------

function pronto(dados) {
  const f = em.feito;
  return html`<div class="imp-abre">
    <span class="imp-abre__ic imp-abre__ic--ok" aria-hidden="true">${icone('pagar', 30)}</span>
    <h2>${f.novos + f.baixas ? `${plural(f.novos + f.baixas, 'lançamento', 'lançamentos')} no Vard` : 'Nada de novo para lançar'}</h2>
    <p class="suave">${[f.baixas ? `${plural(f.baixas, 'conta que estava em aberto ficou paga', 'contas que estavam em aberto ficaram pagas')}.` : '', f.duvidas ? `${plural(f.duvidas, 'ficou', 'ficaram')} em Outros: você pode escolher a categoria no Extrato.` : '', 'O próximo arquivo não repete o que já entrou.'].filter(Boolean).join(' ')}</p>
    <button type="button" class="botao botao--branco" data-ver>Ver no Extrato</button>
    <button type="button" class="botao botao--vidro" data-outro>Importar outro arquivo</button>
    ${f.lotes.length ? html`<button type="button" class="botao botao--fantasma" data-desfazer="${f.lotes.join(' ')}">Desfazer</button>` : ''}
  </div>`;
}

// ---------- Tocar num item ----------

function folhaDoItem(dados, x, aoMudar) {
  const p = em.p, cats = listaDeCategorias(dados);
  const ehBaixa = x.situacao === 'baixa' || (x.situacao === 'ja' && x.com);
  const fora = x.situacao === 'fora' || x.destinoId === 'fora';
  const iguais = p.itens.filter((k) => k.chave === x.chave && k.situacao === 'novo').length;
  const atual = fora ? 'fora' : ['propria', 'guardado', 'saque'].includes(x.oque) && x.destinoId && x.destinoId !== 'gasto' ? x.destinoId : 'normal';
  const nomeNormal = x.valor > 0 ? 'Entrada' : 'Gasto';
  const verbo = x.valor < 0 ? 'Transferência para' : 'Transferência de';
  const corpo = () => html`<form class="form-lanc" data-form-item novalidate>
    ${topoFolha(x.descricao)}
    <p class="imp-banco"><span>${diaMes(x.data)} · ${valor(Math.abs(x.valor))}</span><small>No banco: ${x.original}</small></p>
    ${ehBaixa ? html`<p class="imp-texto">${x.situacao === 'ja' ? 'Parece ser' : 'Vai marcar como pago'} “${x.com.descricao}”, de ${valor(x.com.valor)}, que já está no Vard.</p>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-outro-lanc>É outro: lançar separado</button></div>` : html`
      ${p.tipo === 'conta' ? campoLista('oque', 'O que é', [['normal', nomeNormal], ...contasPara(dados, p).map((c) => [c.id, `${verbo} ${nomeDaConta(dados, c.id)}`]), [TERCEIRO, `${verbo} uma conta minha fora do Vard`], ['fora', 'Não lançar']], atual) : campoLista('oque', 'O que é', [['normal', x.valor > 0 ? 'Estorno' : 'Compra'], ['fora', 'Não lançar']], atual)}
      <div data-so-normal ${atual === 'normal' ? '' : 'hidden'}>
        ${campoTexto('descricao', 'Descrição', x.descricao, 'Ex.: Mercado')}
        ${campoLista('categoria', 'Categoria', cats.map((c) => [c.nome, c.nome]), x.categoria)}
        ${campoLista('subcategoria', 'Subcategoria', subs(cats, x.categoria), x.subcategoria)}
        ${iguais > 1 ? html`<label class="interruptor"><span><b>Usar nas ${iguais} iguais</b></span><input type="checkbox" name="iguais" checked><i></i></label>` : ''}
      </div>
      <div class="folha__acoes"><button type="submit" class="botao botao--branco">Pronto</button></div>`}
  </form>`;
  const folha = abrirFolha(corpo(), {
    rotulo: 'Lançamento',
    aoClicar: (e) => {
      if (!e.target.closest('[data-outro-lanc]')) return;
      Object.assign(x, { situacao: 'novo', com: null, motivo: '', fatura: null, destinoId: x.oque === 'saque' ? 'gasto' : '' });
      folha.fechar(); aoMudar();
    },
  });
  folha.corpo.addEventListener('change', (e) => {
    const form = e.target.form;
    if (e.target.name === 'oque') form.querySelector('[data-so-normal]').hidden = e.target.value !== 'normal';
    if (e.target.name === 'categoria') montar(form.subcategoria, html`${subs(cats, e.target.value).map(([v, t]) => html`<option value="${v}">${t}</option>`)}`);
  });
  folha.corpo.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, oque = f.oque.value;
    if (oque === 'fora') Object.assign(x, { situacao: 'fora', motivo: 'Você escolheu não lançar' });
    else if (oque === 'normal') {
      const descricao = f.descricao.value.trim() || x.descricao;
      const escolha = { categoria: f.categoria.value, subcategoria: f.subcategoria.value };
      const mudou = !['gasto', 'entrada', 'estorno', 'fatura'].includes(x.oque) || x.categoria !== escolha.categoria || x.oque !== 'fatura';
      Object.assign(x, { situacao: 'novo', motivo: '', destinoId: '', ...(mudou ? { oque: x.oque === 'estorno' ? 'estorno' : x.valor > 0 ? 'entrada' : 'gasto', fatura: null } : {}) });
      const iguaisSim = f.iguais?.checked;
      if (iguaisSim) { for (const k of p.itens) if (k.chave === x.chave && k.situacao === 'novo') k.descricao = descricao; aplicarCategoria(p, x, escolha); } else Object.assign(x, { ...escolha, certo: true });
      x.descricao = descricao;
    } else Object.assign(x, { situacao: 'novo', motivo: '', oque: 'propria', destinoId: oque, forma: '', fatura: null, chave: `propria:${x.i}` });
    folha.fechar(); aoMudar();
  });
}
const subs = (cats, nome) => [['', 'Nenhuma'], ...(cats.find((c) => c.nome === nome)?.subcategorias || []).map((s) => [s, s])];

// ---------- A tela ----------

export function montarImportar(alvo, dados) {
  if (!em || dono !== dados.uid) { comecar(); dono = dados.uid; }
  const raiz = document.createElement('div');
  raiz.className = 'importar-raiz';
  alvo.replaceChildren(raiz);
  const renderizar = ({ topo = false } = {}) => {
    montar(raiz, html`<section class="extrato importar"><header class="extrato__topo"><h1 class="extrato__titulo">${em.fase === 'conferir' ? 'Conferir' : 'Importar'}</h1></header>
      ${em.fase === 'senha' ? pedirSenha() : em.fase === 'conferir' ? conferir(dados) : em.fase === 'pronto' ? pronto(dados) : inicio(dados)}</section>`);
    if (topo) scrollTo(0, 0);
  };
  const atualizar = () => { const y = scrollY; renderizar(); scrollTo(0, y); };

  /** Refaz a proposta do arquivo da vez, mantendo o que a pessoa já decidiu nele. */
  function proporDeNovo(mais = {}) {
    const p = em.p;
    const escolha = p ? { contaId: p.contaId, cartaoId: p.cartaoId, vencimento: p.vencimento, paga: p.paga, ...mais } : mais;
    em.p = propor(em.fila[0], dados, escolha);
    if (mais.contaId === NOVA || escolha.contaId === NOVA) em.p.contaId = NOVA;
    em.saldo = em.p.tipo === 'conta' && em.p.contaId ? saldoDeHoje(em.p, dados) : null;
  }
  function proximo() {
    em.p = null; em.todas = false;
    const e = em.fila[0];
    if (!e) { em.fase = 'pronto'; return; }
    const achou = acharDestino(e, dados);
    const nova = e.tipo === 'conta' && !achou && e.banco && !dados.contas.some((c) => c.banco === e.banco && !ehCofrinho(c)) ? NOVA : '';
    proporDeNovo(e.tipo === 'cartao' ? { cartaoId: achou } : { contaId: achou || nova });
    em.fase = 'conferir';
  }

  async function receber(arquivos) {
    Object.assign(em, { fase: 'lendo', erro: '', arquivos: [...arquivos], lidosOk: em.lidosOk || [], problemas: em.problemas || [] });
    if (raiz.isConnected) renderizar();
    await lerFila();
  }
  async function lerFila(senha = '') {
    while (em.arquivos.length) {
      const a = em.arquivos[0];
      try {
        if (a.size > 25e6) throw new Error('grande');
        const r = await lerArquivo({ nome: a.name, bytes: new Uint8Array(await a.arrayBuffer()) }, { abrirPdf: (b) => abrirPdf(b, senha) });
        if (r.erro) em.problemas.push([a.name, r.erro]); else em.lidosOk.push(...r.extratos);
      } catch (e) {
        if (/^senha/.test(e.message)) { em.fase = 'senha'; em.senha = { errada: e.message === 'senha-errada' }; if (raiz.isConnected) renderizar({ topo: true }); raiz.querySelector('[name=senha]')?.focus(); return; }
        em.problemas.push([a.name, e.message === 'rede' ? 'Para ler PDF pela primeira vez é preciso internet. Conecte e tente de novo.' : e.message === 'grande' ? 'Este arquivo é grande demais. Baixe um período menor.' : 'Não consegui ler este arquivo. Tente baixar em outro formato (OFX é o melhor).']);
      }
      em.arquivos.shift(); senha = '';
    }
    const problemas = em.problemas, ok = em.lidosOk;
    const texto = problemas.map(([n, t]) => (problemas.length + ok.length > 1 ? `${n}: ${t}` : t)).join(' ');
    Object.assign(em, { problemas: [], lidosOk: [], fila: ok, total: ok.length, lidos: 0, feito: { novos: 0, baixas: 0, duvidas: 0, lotes: [], ate: '' }, erro: '' });
    if (ok.length) { proximo(); if (texto) avisar(texto, 'erro'); } else { em.fase = 'inicio'; em.erro = texto; }
    if (raiz.isConnected) renderizar({ topo: true });
  }

  async function lancar(botao) {
    const p = em.p;
    botao.disabled = true;
    try {
      if (p.contaId === NOVA) {
        const banco = p.extrato.banco;
        const r = salvarConta({ banco, nome: '', tipo: 'corrente', saldoInicial: 0 }, dados.brutos.contas.length ? dados.brutos.contas : dados.contas);
        await gravarContas(dados, { docs: [r.doc] });
        p.contaId = r.doc.id;
      }
      const conta = dados.contas.find((c) => c.id === p.contaId);
      // na fatura paga, o saldo da conta continua o que está na tela: o dinheiro já tinha saído dela
      const saldoHoje = p.tipo === 'cartao' ? (p.paga && conta ? saldoDaConta(conta, dados.lancamentos) : null) : em.saldo?.valor ?? null;
      const duvidas = p.itens.filter((x) => x.situacao === 'novo' && !x.certo && ['gasto', 'entrada'].includes(x.oque)).length;
      const r = montarDocs(p, dados, { saldoHoje });
      await gravarMudancas(dados, { docs: r.docs, apagar: r.apagar });
      const f = em.feito;
      Object.assign(f, { novos: f.novos + r.novos, baixas: f.baixas + r.baixas, duvidas: f.duvidas + duvidas, lotes: [r.lote, ...f.lotes], ate: p.tipo === 'cartao' ? p.vencimento : p.extrato.ate });
      em.fila.shift(); em.lidos++;
      if (em.fila.length) avisar(`${plural(r.novos + r.baixas, 'lançamento feito', 'lançamentos feitos')}. Agora o próximo arquivo.`, 'sucesso');
      proximo();
      renderizar({ topo: true });
    } catch (e) {
      console.error(e);
      avisar('Não consegui lançar. Nada foi gravado: tente de novo.', 'erro');
      botao.disabled = false;
    }
  }

  let confirmar = null;
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('escolher' in d) escolherQualquer(receber);
    else if ('cancelar' in d) { comecar(); renderizar({ topo: true }); }
    else if ('todas' in d) { em.todas = true; atualizar(); }
    else if (d.item) folhaDoItem(dados, em.p.itens[Number(d.item)], atualizar);
    else if ('novoCartao' in d) {
      const banco = em.p.extrato.banco, conta = dados.contas.find((c) => c.banco === banco && !ehCofrinho(c));
      const antes = new Set((dados.cartoes || []).map((c) => c.id));
      abrirFormCartao(dados, { contaId: conta?.id, aoMudar: () => { const novo = (dados.cartoes || []).find((c) => !antes.has(c.id) && c.tipo === 'credito'); if (novo) proporDeNovo({ cartaoId: novo.id, vencimento: undefined, paga: undefined }); if (raiz.isConnected) atualizar(); } });
      const final = em.p.extrato.final, campo = document.querySelector('.folha [name=final]');
      if (final && campo) campo.value = final;
    } else if ('lancar' in d) lancar(b);
    else if ('outro' in d) { comecar(); renderizar({ topo: true }); }
    else if ('ver' in d) {
      const x = lerDataBR(em.feito.ate);
      if (x) Object.assign(estado, { ano: x.getFullYear(), mes: x.getMonth() });
      comecar(); location.hash = '#/extrato';
    } else if (d.desfazer) {
      if (confirmar !== b) { confirmar = b; b.textContent = 'Tocar de novo para desfazer'; return; }
      confirmar = null; b.disabled = true;
      for (const lote of d.desfazer.split(' ')) await gravarMudancas(dados, desfazer(lote, dados));
      avisar('Importação desfeita. Tudo voltou ao que era.', 'sucesso');
      comecar(); renderizar({ topo: true });
    }
  });
  raiz.addEventListener('input', (e) => {
    if (e.target.name !== 'saldo') return;
    mascara(e.target);
    em.saldo = { ...em.saldo, valor: (em.saldo.valor < 0 ? -1 : 1) * paraNumero(e.target.value || '0') };
  });
  raiz.addEventListener('change', (e) => {
    const el = e.target;
    if (el.name === 'bancoAjuda') { em.bancoAjuda = el.value; atualizar(); }
    else if (el.name === 'conta') { proporDeNovo({ contaId: el.value }); atualizar(); }
    else if (el.name === 'cartao') { proporDeNovo({ cartaoId: el.value, vencimento: undefined, paga: undefined }); atualizar(); }
    else if (el.name === 'vencimento') { proporDeNovo({ vencimento: el.value ? isoParaBR(el.value) : '', paga: undefined }); atualizar(); }
    else if (el.name === 'paga') em.p.paga = el.checked;
    else if (el.dataset.propria !== undefined) { for (const x of em.p.itens) if (x.chave === el.dataset.propria && x.oque === 'propria') x.destinoId = el.value; atualizar(); }
  });
  raiz.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!e.target.matches('[data-senha]')) return;
    const senha = e.target.senha.value.trim();
    if (!senha) return;
    em.fase = 'lendo';
    e.target.querySelector('[type=submit]').disabled = true;
    lerFila(senha);
  });
  renderizar();
}
const isoParaBR = (v) => { const [a, m, d] = v.split('-').map(Number); return dataBR(new Date(a, m - 1, d)); };
