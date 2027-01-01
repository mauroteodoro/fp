// Casa compartilhada: as despesas comuns de quem mora junto, com etiqueta por pessoa e por
// pet. O que é pessoal nunca passa por aqui (dados/casa.js, servidor/casa.js).
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { semInternet } from '../ui/rede.js';
import { carregando } from '../ui/marca.js';
import { folhaForm, campoMoeda, campoTexto, campoSegmento, topoFolha } from '../ui/campos.js';
import { acertos } from '../motor/rateio.js';
import { rascunho } from '../motor/assistente.js';
import { paraNumero } from '../motor/dinheiro.js';
import { nomeMes } from '../motor/datas.js';
import { lerCasa, mudarCasa } from '../dados/casa.js';
import { abrirLancamento } from './lancamento.js';

const chaveMes = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const iso = (d) => `${chaveMes(d)}-${String(d.getDate()).padStart(2, '0')}`;
const br = (s) => s.split('-').reverse().slice(0, 2).join('/');
const soma = (xs) => xs.reduce((s, g) => s + g.centavos, 0);
const primeiroNome = (dados) => String(dados.perfil?.nome || '').trim().split(/\s+/)[0] || '';
const REGRA = 'O que está aqui não entra no seu Extrato nem no seu “pode gastar”. Só entra se você tocar em “Lançar no meu Extrato”.';
const VEEM = 'Quem mora na casa vê só o que for anotado aqui: descrição, valor, dia, quem pagou e a etiqueta. Suas contas, saldos, salário e gastos pessoais continuam só seus.';
const ERROS = {
  convite: 'Esse convite não existe, já foi usado ou venceu. Peça um novo.', ja: 'Você já mora em uma casa.', outra: 'Você já está em outra casa. Saia dela antes de entrar nesta.', cheia: 'Chegou ao limite desta casa.',
  repetida: 'Já existe uma etiqueta com esse nome.', dono: 'Só quem cuida da casa pode fazer isso.', fora: 'Você não está mais nesta casa.', sumiu: 'Isso já não está mais aqui.', nome: 'Preencha o nome.', devagar: 'Muitas tentativas. Espere um minuto.',
};

export function montarCasa(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let casa, erro = false, filtro = '', dia = new Date();
  const pedido = (location.hash.split('/')[2] || '').toUpperCase();
  const mes = () => chaveMes(dia);
  const nome = (id) => { const m = casa.moradores.find((x) => x.id === id); return !m ? 'Quem saiu' : m.id === casa.eu ? 'Você' : m.nome; };
  const etiqueta = (id) => casa.etiquetas.find((e) => e.id === id);
  const desenhoDe = (e) => icone(e.tipo === 'pet' ? 'l-paw-print' : 'l-user', 14);

  const semCasa = () => html`
    <section class="grp-bloco"><h2>As despesas de quem mora junto</h2>
      <p>Aluguel, mercado, luz, a escola, a ração. Todos da casa veem e anotam, e cada gasto pode ter a etiqueta de uma pessoa ou de um pet.</p>
      <p class="grp-regra">${VEEM}</p><p class="grp-regra">${REGRA}</p>
      <div class="viagem__acoes"><button type="button" class="botao botao--branco" data-criar><span class="rot">Criar casa</span></button><button type="button" class="botao botao--vidro" data-tenho><span class="rot">Tenho um convite</span></button></div></section>`;

  function comCasa() {
    const moram = casa.moradores.filter((m) => m.mora), todos = casa.gastos, vistos = filtro ? todos.filter((g) => g.etiqueta === filtro) : todos;
    const pagou = casa.moradores.map((m) => ({ ...m, v: soma(todos.filter((g) => g.pagou === m.id)) }));
    const por = casa.etiquetas.map((e) => ({ ...e, v: soma(todos.filter((g) => g.etiqueta === e.id)) }));
    const total = soma(todos), parte = moram.length ? total / moram.length : 0;
    const passa = moram.length > 1 && pagou.every((p) => p.mora || !p.v) ? acertos(pagou.map((p, i) => ({ nome: nome(p.id), v: p.v - Math.floor(total / moram.length) - (i < total % moram.length ? 1 : 0) }))) : [];
    return html`
    <div class="viagem__topo"><h2>${casa.nome}</h2><button type="button" class="ini-mais" data-gente>Moradores e convite</button></div>
    <p class="suave pequeno">${moram.map((m) => nome(m.id)).join(', ')}</p>
    <div class="grp-mes"><button type="button" class="botao-ic botao-ic--p" data-mes="-1" aria-label="Mês anterior">${icone('voltar', 16)}</button><b>${nomeMes(dia.getMonth())} de ${dia.getFullYear()}</b><button type="button" class="botao-ic botao-ic--p" data-mes="1" aria-label="Mês seguinte">${icone('seta', 16)}</button></div>
    <section class="grp-bloco"><div class="grp-total"><span>Despesas da casa no mês</span><b>${valorGrande(total / 100)}</b></div>
      ${total ? html`<dl class="ini-conta-mes">${pagou.filter((p) => p.mora || p.v).map((p) => html`<div><dt>${nome(p.id)} pagou</dt><dd>${valor(p.v / 100)}</dd></div>`)}</dl>
      ${moram.length > 1 ? html`<p class="suave pequeno">Se dividirem por igual, são ${valor(parte / 100)} para cada um.${passa.length ? html` Para acertar: ${passa.map((a, i) => html`${i ? '; ' : ''}${a.de} passa ${valor(a.valor)} para ${a.para === 'Você' ? 'você' : a.para}`)}.` : ''}</p>` : ''}` : ''}
      <p class="grp-regra">${REGRA}</p></section>
    <div class="viagem__acoes"><button type="button" class="botao botao--branco" data-anotar><span class="rot">Anotar gasto da casa</span></button></div>
    <h3 class="grp-titulo">Por pessoa e por pet</h3>
    <div class="grp-chips grp-chips--filtro">${por.map((e) => html`<button type="button" data-filtro="${e.id}" aria-pressed="${String(filtro === e.id)}">${desenhoDe(e)}<span>${e.nome}</span><small>${valor(e.v / 100)}</small></button>`)}<button type="button" data-etiquetas>${por.length ? 'Editar etiquetas' : 'Criar etiqueta'}</button></div>
    <h3 class="grp-titulo">${filtro ? `Gastos com ${etiqueta(filtro)?.nome}` : 'Gastos do mês'}</h3>
    ${vistos.length ? html`<ul class="grp-lista">${vistos.map((g) => { const e = etiqueta(g.etiqueta); return html`<li><button type="button" class="grp-item" data-gasto="${g.id}"><span><b>${g.descricao}</b><small>${br(g.dia)} · ${nome(g.pagou)} pagou${e ? html` · ${desenhoDe(e)} ${e.nome}` : ''}</small></span><b>${valor(g.centavos / 100)}</b>${icone('seta', 16)}</button></li>`; })}</ul>` : html`<p class="suave">Nada anotado neste mês${filtro ? ' com essa etiqueta' : ''}.</p>`}`;
  }

  const renderizar = () => montar(raiz, html`<section class="extrato casa">
    <header class="extrato__topo"><h1 class="extrato__titulo">Casa</h1></header>
    ${casa ? comCasa() : casa === null ? semCasa() : erro ? html`<section class="grp-bloco"><h2>${semInternet() ? 'A casa precisa de internet' : 'A casa não respondeu'}</h2><p class="suave">Ela fica no servidor, para todos verem a mesma coisa. Nada foi perdido.</p><button type="button" class="botao botao--vidro" data-de-novo><span class="rot">Tentar de novo</span></button></section>` : html`<p class="grp-espera" role="status" aria-label="Carregando">${carregando()}</p>`}
  </section>`);

  async function carregar() {
    try { const r = await lerCasa(mes()); if (!raiz.isConnected) return; casa = r; erro = false; } catch (e) { console.warn('Vard: casa', e?.codigo || e?.message); erro = true; casa = undefined; }
    renderizar();
  }
  /** Faz e redesenha; devolve a resposta, ou null se não deu (e diz por quê). */
  async function fazer(acao, corpo, msg) {
    if (semInternet()) { avisar('A casa precisa de internet. Tente quando ela voltar.', 'erro'); return null; }
    try {
      const r = await mudarCasa(acao, { ...corpo, mes: mes() });
      if (r.casa !== undefined) { casa = r.casa; if (casa && !etiqueta(filtro)) filtro = ''; renderizar(); }
      if (msg) avisar(msg, 'sucesso');
      return r;
    } catch (e) {
      avisar(ERROS[e?.codigo] || 'Não foi possível salvar. Nada foi alterado.', 'erro');
      if (e?.codigo === 'fora') carregar();
      return null;
    }
  }
  const confirmar = (b, texto) => { if (b.dataset.certeza) return true; b.dataset.certeza = '1'; b.querySelector('.rot').textContent = texto; return false; };
  /** Formulário que só fecha se deu certo. */
  const formulario = (id, titulo, corpo, opcoes, ler) => {
    const folha = abrirFolha(folhaForm(id, titulo, corpo, opcoes), { rotulo: titulo });
    folha.corpo.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = folha.corpo.querySelector('[type=submit]');
      b.disabled = true;
      if (await ler(e.target.elements, e.target)) folha.fechar(); else b.disabled = false;
    });
    return folha;
  };

  const formCriar = () => formulario('casa', 'Criar casa', html`${campoTexto('casa', 'Nome da casa', '', 'Apê da Vila, Casa da família')}${campoTexto('nome', 'Como os outros veem você', primeiroNome(dados), 'Seu primeiro nome')}<p class="grp-regra">${VEEM}</p>`,
    { botao: 'Criar casa' }, (el) => fazer('criar', { casa: el.casa.value, nome: el.nome.value }, 'Casa criada. Agora convide quem mora com você.'));

  const formConvite = (codigo = '') => formulario('convite', 'Entrar em uma casa', html`${campoTexto('codigo', 'Código do convite', codigo, '8 letras e números')}`, { botao: 'Ver o convite', intro: 'Quem criou a casa manda o código para você.' }, async (el) => {
    const c = el.codigo.value, r = await fazer('olhar', { codigo: c });
    if (r?.convite) aceitar(c, r.convite);
    return !!r;
  });
  // antes de entrar, a pessoa vê em que casa entra e o que passa a ser visto
  const aceitar = (codigo, c) => setTimeout(() => formulario('aceitar', `Entrar em ${c.casa}?`, html`<p>Quem mora lá: <b>${c.moradores.join(', ')}</b>.</p><p class="grp-regra">${VEEM}</p>${campoTexto('nome', 'Como os outros veem você', primeiroNome(dados), 'Seu primeiro nome')}`,
    { botao: 'Aceitar e entrar' }, (el) => fazer('entrar', { codigo, nome: el.nome.value }, `Você entrou em ${c.casa}.`)), 250);

  const lancarNoExtrato = (g) => abrirLancamento(dados, { inicial: rascunho(dados, { natureza: 'Despesa', descricao: g.descricao, valor: g.centavos / 100, data: g.dia.split('-').reverse().join('/'), pagoDito: true }) });

  function formGasto() {
    const moram = casa.moradores.filter((m) => m.mora);
    formulario('gasto-casa', 'Gasto da casa', html`
      ${campoMoeda('valor', 'Valor', '', { direto: true })}
      ${campoTexto('descricao', 'O que foi', '', 'Mercado, luz, ração')}
      <label class="campo"><span>Dia</span><input type="date" name="dia" value="${mes() === chaveMes(new Date()) ? iso(new Date()) : `${mes()}-01`}"></label>
      <div class="campo"><span>Quem pagou</span><div class="grp-chips">${moram.map((m) => html`<label><input type="radio" name="pagou" value="${m.id}"><span>${nome(m.id)}</span></label>`)}</div></div>
      ${casa.etiquetas.length ? html`<div class="campo"><span>É de alguém em especial? (opcional)</span><div class="grp-chips"><label><input type="radio" name="etiqueta" value="" checked><span>De todos</span></label>${casa.etiquetas.map((e) => html`<label><input type="radio" name="etiqueta" value="${e.id}"><span>${desenhoDe(e)}${e.nome}</span></label>`)}</div></div>` : html`<p class="suave pequeno">Para separar por pessoa ou por pet, crie etiquetas na tela da casa.</p>`}
      <p class="grp-regra">Todos da casa vão ver este gasto. ${REGRA}</p>`, {}, async (el) => {
      const pagou = el.pagou.value || '', centavos = Math.round(paraNumero(el.valor.value || '0') * 100);
      const falta = !(centavos > 0) ? 'Informe o valor.' : !el.descricao.value.trim() ? 'Diga o que foi.' : !el.dia.value ? 'Escolha o dia.' : !pagou ? 'Escolha quem pagou.' : '';
      if (falta) { avisar(falta, 'erro'); return false; }
      const g = { descricao: el.descricao.value, centavos, dia: el.dia.value, pagou, etiqueta: el.etiqueta?.value || '' };
      const [a, m] = g.dia.split('-').map(Number);
      dia = new Date(a, m - 1, 1); // mostra o mês do gasto
      return !!await fazer('anotar', g, 'Anotado para a casa toda.');
    });
  }

  function verGasto(g) {
    const e = etiqueta(g.etiqueta), meu = g.criou === casa.eu;
    const folha = abrirFolha(html`${topoFolha(g.descricao)}<div class="folha__valor">${valorGrande(g.centavos / 100)}</div>
      <dl class="ini-conta-mes"><div><dt>Dia</dt><dd>${br(g.dia)}</dd></div><div><dt>Quem pagou</dt><dd>${nome(g.pagou)}</dd></div><div><dt>Etiqueta</dt><dd>${e ? html`${desenhoDe(e)} ${e.nome}` : 'De todos'}</dd></div><div><dt>Quem anotou</dt><dd>${nome(g.criou)}</dd></div></dl>
      <p class="grp-regra">${REGRA}</p>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-lancar><span class="rot">Lançar no meu Extrato</span></button>${meu || casa.dono ? html`<button type="button" class="botao botao--vidro" data-apagar><span class="rot">Apagar da casa</span></button>` : ''}</div>`, { rotulo: 'Gasto da casa', aoClicar: async (ev) => {
      const b = ev.target.closest('button');
      if (b?.hasAttribute('data-lancar')) { folha.fechar(); lancarNoExtrato(g); }
      if (b?.hasAttribute('data-apagar') && confirmar(b, 'Tocar de novo: some para todos') && await fazer('apagar', { id: g.id }, 'Apagado da casa.')) folha.fechar();
    } });
  }

  function verEtiquetas() {
    const corpo = () => html`${topoFolha('Etiquetas')}<p class="suave pequeno">Para saber quanto vai para cada pessoa ou pet. Não precisa morar na casa nem ter conta no Vard.</p>
      <ul class="grp-lista">${casa.etiquetas.map((e) => html`<li class="grp-item"><span><b>${desenhoDe(e)} ${e.nome}</b><small>${e.tipo === 'pet' ? 'Pet' : 'Pessoa'}</small></span><button type="button" class="ini-mais" data-tirar="${e.id}"><span class="rot">Tirar</span></button></li>`)}</ul>
      <form class="form-lanc" novalidate>${campoTexto('nome', 'Nova etiqueta', '', 'Léo, Rex')}${campoSegmento('É', 'tipo', [['pessoa', 'Pessoa'], ['pet', 'Pet']], '')}<div class="folha__acoes"><button type="submit" class="botao botao--branco">Criar etiqueta</button></div></form>`;
    const folha = abrirFolha(corpo(), { rotulo: 'Etiquetas', aoClicar: async (e) => {
      const b = e.target.closest('[data-tirar]');
      if (b && confirmar(b, 'Tocar de novo') && await fazer('semEtiqueta', { id: b.dataset.tirar })) montar(folha.corpo, corpo());
    } });
    folha.corpo.addEventListener('submit', async (e) => {
      e.preventDefault();
      const tipo = e.target.querySelector('[name=tipo]:checked')?.value;
      if (!e.target.elements.nome.value.trim() || !tipo) { avisar(tipo ? 'Diga o nome.' : 'Diga se é pessoa ou pet.', 'erro'); return; }
      if (await fazer('etiqueta', { nome: e.target.elements.nome.value, tipo })) montar(folha.corpo, corpo());
    });
  }

  function verGente() {
    const corpo = () => html`${topoFolha('Moradores e convite')}
      <ul class="grp-lista">${casa.moradores.filter((m) => m.mora).map((m) => html`<li class="grp-item"><span><b>${m.nome}${m.id === casa.eu ? ' (você)' : ''}</b><small>${m.dono ? 'Cuida da casa' : 'Mora na casa'}</small></span>${casa.dono && m.id !== casa.eu ? html`<button type="button" class="ini-mais" data-tirar="${m.id}"><span class="rot">Tirar</span></button>` : ''}</li>`)}</ul>
      ${casa.dono ? html`<section class="grp-bloco"><h3>Convidar</h3>${casa.convite ? html`<p class="grp-codigo" data-codigo>${casa.convite.codigo.slice(0, 4)} ${casa.convite.codigo.slice(4)}</p><p class="suave pequeno">Vale para uma pessoa, até ${br(iso(new Date(casa.convite.vence)))}. Ela só entra depois de ver a casa e aceitar.</p><div class="viagem__acoes"><button type="button" class="botao botao--branco" data-mandar><span class="rot">Mandar convite</span></button><button type="button" class="botao botao--vidro" data-cancelar-convite><span class="rot">Cancelar convite</span></button></div>` : html`<p class="suave pequeno">Cada convite serve para uma pessoa e vale 7 dias.</p><button type="button" class="botao botao--branco" data-convidar><span class="rot">Criar convite</span></button>`}</section>` : html`<p class="suave pequeno">Só quem cuida da casa cria convites e tira moradores.</p>`}
      <p class="grp-regra">Quem sai ou é tirado deixa de ver a casa na hora. O que a pessoa anotou continua para quem ficou.</p>
      <div class="folha__acoes"><button type="button" class="botao botao--vidro" data-sair><span class="rot">Sair da casa</span></button></div>`;
    const folha = abrirFolha(corpo(), { rotulo: 'Moradores', aoClicar: async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const denovo = async (p) => { if (await p && casa) montar(folha.corpo, corpo()); };
      if (b.hasAttribute('data-convidar')) denovo(fazer('convidar'));
      else if (b.hasAttribute('data-cancelar-convite')) denovo(fazer('cancelar', {}, 'Convite cancelado.'));
      else if (b.dataset.tirar && confirmar(b, 'Tocar de novo')) denovo(fazer('tirar', { id: b.dataset.tirar }, 'Morador tirado da casa.'));
      else if (b.hasAttribute('data-sair') && confirmar(b, casa.moradores.filter((m) => m.mora).length > 1 ? 'Tocar de novo para sair' : 'Tocar de novo: apaga a casa') && await fazer('sair', {}, 'Você saiu da casa.')) folha.fechar();
      else if (b.hasAttribute('data-mandar')) {
        const texto = `Entre na nossa casa no Vard para dividir as despesas. Código: ${casa.convite.codigo}`, url = `${location.origin}${location.pathname}#/casa/${casa.convite.codigo}`;
        try {
          if (navigator.share) await navigator.share({ title: 'Vard', text: texto, url }); else { await navigator.clipboard.writeText(`${texto} ${url}`); avisar('Convite copiado. É só colar na conversa.', 'sucesso'); }
        } catch (x) { if (x?.name !== 'AbortError') avisar(`Não deu para copiar. O código é ${casa.convite.codigo}.`, 'erro'); }
      }
    } });
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-de-novo')) { erro = false; renderizar(); carregar(); }
    else if (b.hasAttribute('data-criar')) formCriar();
    else if (b.hasAttribute('data-tenho')) formConvite();
    else if (b.hasAttribute('data-gente')) verGente();
    else if (b.hasAttribute('data-anotar')) formGasto();
    else if (b.hasAttribute('data-etiquetas')) verEtiquetas();
    else if (b.dataset.filtro) { filtro = filtro === b.dataset.filtro ? '' : b.dataset.filtro; renderizar(); }
    else if (b.dataset.mes) { dia = new Date(dia.getFullYear(), dia.getMonth() + Number(b.dataset.mes), 1); carregar(); }
    else if (b.dataset.gasto) verGasto(casa.gastos.find((g) => g.id === b.dataset.gasto));
  });
  renderizar();
  carregar().then(() => {
    if (!pedido || !raiz.isConnected) return;
    history.replaceState(history.state, '', '#/casa'); // o convite só abre uma vez
    if (casa === null) formConvite(pedido);
    else if (casa) avisar(ERROS.ja, 'erro');
  });
}
