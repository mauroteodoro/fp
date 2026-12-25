// O passo a passo do app Atalhos, em tela cheia: texto em cima, a tela do iPhone
// com um anel no lugar do toque e os botões sempre no mesmo ponto. O caminho
// principal pede o atalho pronto para a IA do iPhone; o outro monta à mão.
import { html, seguro, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { BANCOS } from '../dados/bancos.js';
import { nomeDaPessoa, fotoDaPessoa } from '../ui/avatar.js';
import { ehCofrinho } from '../motor/contas.js';
import { enderecoDoAtalho } from '../dados/caixa.js';
import * as ip from './iphone.js';
import { tocarFilme } from './filme.js';

const LUGAR = 'norte:guia-lugar'; // { ia, mao }: quem sai para o Atalhos volta no mesmo passo
const MODO = 'norte:guia-modo';
const ABERTO = 'norte:guia-aberto'; // hora do último toque com o guia na tela
const VALE = 60 * 60 * 1000;
const ABRIR_ATALHOS = 'shortcuts://';
const EXEMPLO = 'https://example.com';

const primeiroNome = (dados) => {
  const p = String(nomeDaPessoa(dados) || '').trim().split(/\s+/)[0];
  return p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1);
};

// sem banco cadastrado, os mais comuns: os outros a pessoa põe no + do passo 2
const COMUNS = ['nubank', 'inter', 'itau', 'bradesco', 'santander', 'caixa', 'mp', 'picpay'];
// na loja, o app do BTG é "BTG Pactual Banking"
const OUTRO_NOME = { bb: 'Banco do Brasil (ou BB)', btg: 'BTG Pactual (ou BTG Banking)' };
const noAtalhos = (id) => OUTRO_NOME[id] || ip.nomeDoApp(id);

/** O pedido que a pessoa cola na IA do Atalhos, só com os bancos dela: com a lista inteira
 *  do Varde (20 nomes), a IA respondeu "Tente outra descrição." (25/12/2026). Ela costuma deixar
 *  "Entrada do Atalho" no lugar de App; não precisa trocar: numa notificação de verdade
 *  (Itaú, 24/12/2026) ela trouxe o nome do banco. Sem "nome exato" (o iPhone pode dar ao app
 *  um nome um pouco diferente, e a IA o pulava calada) e sem filtro de "R$" na mensagem (há banco
 *  que põe o valor no título): um Pix no BTG não saiu do iPhone (25/12/2026). Quem separa o que
 *  não é movimento é a peneira. */
export const pedidoPara = (ids) => `Crie um atalho chamado Varde, com uma automação do tipo Notificação.

Gatilho: quando eu receber uma notificação ${ids.length > 1 ? `de qualquer um destes apps: ${ids.map(noAtalhos).join(', ')}. O nome no iPhone pode ser um pouco diferente: procure pelo nome do banco e adicione todos os que estão instalados. Pule só os que não estão instalados, sem me perguntar.` : `do app ${noAtalhos(ids[0])}.`} Não use filtro: quero todas as notificações ${ids.length > 1 ? 'desses apps' : 'desse app'}.

O atalho tem só duas ações:

1. Ação Texto. O conteúdo são três variáveis separadas por " | ". As três são a Entrada do Atalho com o Tipo Notificação, mudando só o campo Obter:
- primeira: Tipo Notificação, Obter App
- segunda: Tipo Notificação, Obter Título
- terceira: Tipo Notificação, Obter Corpo
Nenhuma delas pode ficar com o Tipo Texto.

2. Ação Obter Conteúdo de URL. Endereço ${EXEMPLO}, método POST, corpo JSON neste formato exato: {"fields": {"texto": {"stringValue": Texto}}}, em que Texto é o resultado da ação 1.

Execute imediatamente, sem pedir confirmação e sem mostrar nada na tela.`;

/** Para quando a IA recusa o primeiro: a mesma coisa numa frase, com um banco só. Os outros entram no + do passo 2. */
export const pedidoCurto = (ids) => `Quando eu receber uma notificação do app ${noAtalhos(ids[0])}, crie um texto com o app, o título e o corpo da notificação, separados por " | ", e envie por POST para ${EXEMPLO} com o corpo JSON {"fields": {"texto": {"stringValue": Texto}}}. Execute imediatamente.`;

const juntar = (nomes) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]);

const APAGANDO = ['https://example.', 'https://exam', 'https://e', 'https', 'h', ''];

/** Os dois caminhos: { ia, mao }, cada um [{ titulo, texto, cenas ou tela, levar?, copiar?, abrir?, reserva?, outro?, aproximado? }].
 *  `levar` é o texto que a pessoa copia para colar no Atalhos: [nome, texto]. */
export function passosDoAtalho(dados) {
  const meus = [...new Set(dados.contas.filter((c) => !ehCofrinho(c) && BANCOS[c.banco] && !BANCOS[c.banco].icone).map((c) => c.banco))];
  const ids = meus.length ? meus : ['itau', 'inter'];
  const nomes = ids.map(ip.nomeDoApp);
  const noPedido = meus.length ? meus : COMUNS;
  const pedido = pedidoPara(noPedido);
  const endereco = [['Seu endereço', enderecoDoAtalho(dados), `${ip.URL_CURTA}/••••••`]]; // o de verdade só vai para a cópia
  const bancos = ids.slice(0, 8);
  const vard = (momento) => ip.chegouNoVard(primeiroNome(dados), fotoDaPessoa(dados), bancos[0], momento);
  const criar = { titulo: 'Crie um atalho', texto: 'Abra o app Atalhos e toque no + de baixo.', abrir: true, tela: ip.biblioteca };
  return {
    ia: [
      { mostra: true, titulo: 'O banco avisa, o Varde anota', texto: 'É isso que você vai ligar agora. Antes, confira se o app do banco está com as notificações ligadas, também para Pix enviado e pagamentos.', cenas: [
        { cena: () => ip.avisoDoBanco(bancos[0]), diz: 'Chegou um Pix no seu banco', cabe: [0, 1740], tempo: 3200, sobe: true },
        { cena: () => vard('aviso'), diz: 'O Varde já sabe. Toque no aviso', cabe: [0, 1740], tempo: 2600, sobe: true },
        { cena: () => vard('conferir'), diz: 'Confira e toque em Lançar', cabe: [0, 1740], tempo: 2800, sobe: true, seco: true },
        { cena: () => vard('lancado'), diz: 'Pronto, já está na sua Carteira', cabe: [0, 1740], tempo: 3000, sobe: true }] },
      { titulo: 'Cole o pedido', texto: 'É com ele que o iPhone monta o atalho. Se aparecerem dois apps com nome parecido, escolha o do banco que você usa.', levar: ['pedido', pedido], reserva: pedidoCurto(noPedido), outro: 'mao', cenas: [
        { cena: ip.biblioteca, diz: 'Toque no +', cabe: [0, 2532], tempo: 2000 },
        { cena: () => ip.descrever(), diz: 'Toque no campo de baixo', cabe: [0, 1580], tempo: 1700, sobe: true },
        { cena: () => ip.descrever('colar'), diz: 'Toque em Colar', cabe: [0, 1580], tempo: 1500 },
        { cena: () => ip.descrever('escrito', pedido), diz: 'Toque na seta para enviar', cabe: [0, 1580], tempo: 2000 },
        { cena: () => ip.esperar('Pesquisando…'), diz: 'Espere: leva pouco mais de um minuto', cabe: [0, 1240], tempo: 1500,
          frases: ['Buscando automações…', `Buscando ${ip.nomeDoApp(bancos[0])}…`, 'Ainda finalizando…'], horaNoFim: '04:30' },
        // quem tem dois apps do mesmo banco vê uma pergunta aqui (iPhone de verdade, 25/12/2026)
        { cena: () => ip.esperar('Ainda finalizando…'), diz: 'Dois apps com nome parecido? Escolha o seu', hora: '04:30', seco: true, cabe: [0, 1240], tempo: 3000 },
        { cena: () => ip.montado(false), diz: 'Pronto. A cor do seu pode ser outra', hora: '04:30', cabe: [0, 1480], tempo: 2800 }] },
      { titulo: 'Troque o endereço', texto: 'Apague só pelo teclado: o X do cartão tira a ação inteira. O endereço só recebe avisos, mas não mostre a ninguém.', levar: ['endereço', endereco[0][1]], errou: 'Tocou no X sem querer?', cenas: [
        { cena: () => ip.montado(), diz: 'Toque em Editar', cabe: [0, 1480], tempo: 1800 },
        { cena: () => ip.acharEndereco(bancos), diz: 'Desça e toque em example.com', rola: true, cabe: [0, 1480], tempo: 1200 },
        { cena: () => ip.apagarEndereco('https://example.com'), diz: 'Apague pelo teclado, não pelo X', sobe: true, fica: true, cabe: [1060, 2200], tempo: 2600 },
        ...APAGANDO.map((t, i) => ({ cena: () => ip.apagarEndereco(t), seco: true, segura: true, cabe: [1060, 2200], tempo: 190, solta: i === APAGANDO.length - 1 })),
        { cena: () => ip.colarEndereco(false), diz: 'Toque no campo vazio', seco: true, cabe: [880, 1800], tempo: 1500 },
        { cena: () => ip.colarEndereco(true), diz: 'Toque em Colar', cabe: [880, 1800], tempo: 1500 },
        { cena: ip.enderecoColado, diz: 'Toque no ✓ do teclado', cabe: [1080, 2350], tempo: 2600 }] },
      { titulo: 'Confira os seus bancos', texto: 'Suba até o começo do atalho. Todo banco que você usa tem de estar na lista.', cenas: [
        { cena: ip.enderecoTrocado, diz: 'O endereço já está trocado. Agora suba a tela', tempo: 2200, olha: 0.4 },
        { cena: () => ip.verBancos(bancos), diz: 'Faltou um banco? Toque no +', tempo: 3600, espia: true }] },
      { titulo: 'Faça o teste', texto: 'Rode o atalho uma vez. Depois volte aqui e toque em Conferir.', abrir: true, errou: 'Deu erro?', cenas: [
        { cena: ip.rodar, diz: 'Toque em ▶', cabe: [0, 2532], tempo: 2000 },
        { cena: ip.permitir, diz: 'Toque em Permitir', cabe: [0, 1010], tempo: 2000, sobe: true },
        { cena: ip.respondeu, diz: 'Apareceu este texto? Volte e toque em Conferir', tempo: 3600, olha: 0.45 }] },
    ],
    mao: [
      { ...criar, texto: 'Abra o app Atalhos e toque no + de baixo. Se ele perguntar o que o atalho faz, toque em Editar.', outro: 'ia' },
      { titulo: 'Abra Automação', texto: 'Puxe o painel de baixo para cima e toque em Automação.', tela: ip.acoes },
      { titulo: 'Escolha Notificação', texto: 'Role até a parte Apps e toque em Notificação, a do sino vermelho.', tela: ip.gatilhos },
      { titulo: 'Marque os seus apps', texto: `Toque em App e marque ${juntar(nomes)}.`, aproximado: true, tela: ip.escolherBancos },
      { titulo: 'Adicione a ação Texto', texto: 'Na busca de baixo, escreva Texto e toque na ação com esse nome.', aproximado: true, tela: () => ip.procurar('Texto', 'app_texto', 'Texto') },
      { titulo: 'Coloque o que a notificação diz', texto: 'Insira a variável Notificação três vezes, com uma barra entre elas. Toque em cada uma e escolha App, Título e Corpo.', copiar: [['Barra', ' | ']], tela: () => ip.porVariaveis(ids) },
      { titulo: 'Ponha o começo e o fim', texto: 'Cole o começo antes de App e o fim depois de Corpo. Não digite: o teclado troca as aspas.', copiar: [['Começo', '{"fields":{"texto":{"stringValue":"'], ['Fim', '"}}}']], aproximado: true, tela: ip.porJson },
      { titulo: 'Adicione a ação que envia', texto: 'Busque por URL e toque em Obter Conteúdo de URL.', aproximado: true, tela: () => ip.procurar('URL', 'app_url', 'Obter Conteúdo de URL') },
      { titulo: 'Cole o seu endereço', texto: 'O iPhone põe um Texto no lugar. Toque nele, em Limpar Variável, e cole o endereço no campo vazio.', copiar: endereco, tela: ip.limparEndereco },
      { titulo: 'Troque GET por POST', texto: 'Toque na seta depois do endereço. Em Método, toque em GET e escolha POST.', tela: ip.escolherPost },
      { titulo: 'Troque JSON por Arquivo', texto: 'Em Pedir Corpo, escolha Arquivo. Na linha de baixo, escolha a variável Texto.', aproximado: true, tela: ip.escolherArquivo },
      { titulo: 'Dê o nome Varde', texto: 'Toque no nome lá em cima e em Renomear.', copiar: [['Nome', 'Varde']], tela: ip.renomear },
      { titulo: 'Faça o teste', texto: 'Toque em ▶ e em Permitir. Depois volte aqui e toque em Conferir.', abrir: true, aproximado: true, tela: ip.rodarAMao },
    ],
  };
}

const copiavel = ([rotulo, texto, aVista = texto]) => html`<div class="guia__copia"><span><small>${rotulo}</small><code>${aVista}</code></span>
  <button type="button" class="botao botao--vidro botao--p" data-copiar="${texto}" aria-label="Copiar ${rotulo.toLowerCase()}"><span class="rot">Copiar</span></button></div>`;

/** O plano B: quem tocou no X e repôs a ação à mão continuou com erro; só apagar o atalho
 *  e pedir de novo resolveu (iPhone de verdade, 25/12/2026). Não conta como passo. */
const REFAZER = { selo: 'Plano B', titulo: 'Apague e comece de novo', texto: 'É mais rápido que consertar. No Atalhos, segure o dedo no Varde e toque em Apagar. Depois volte aqui e cole o pedido outra vez.', abrir: true, cenas: [
  { cena: () => ip.apagarAtalho('segurar'), diz: 'Segure o dedo no atalho Varde', cabe: [0, 1440], tempo: 2400, fica: true },
  { cena: () => ip.apagarAtalho('apagar'), diz: 'Toque em Apagar e confirme', cabe: [0, 1720], tempo: 2400 },
  { cena: ip.biblioteca, diz: 'Pronto. Agora é só pedir de novo', espia: true, cabe: [0, 2532], tempo: 2400 }] };

const TROCAR = { mao: 'Montar à mão', ia: 'Fazer pela IA do iPhone' };
const abrirAtalhos = (rotulo = 'Abrir o Atalhos', marca = '') => html`<a class="botao botao--vidro botao--p" href="${ABRIR_ATALHOS}" ${seguro(marca)}>${ip.iconeDoAtalhos(22)}<span class="rot">${rotulo}</span></a>`;
/** O selo de cada fala. A demonstração do começo não conta: o passo 1 é o primeiro que se faz. */
const seloDe = (p, passos) => {
  if (p.selo || p.mostra) return html`<b>${p.selo || 'Como funciona'}</b>`;
  const contam = passos.filter((x) => !x.mostra);
  return html`<b>Passo ${contam.indexOf(p) + 1}</b> de ${contam.length}`;
};
const fala = (p, passos, ativa) => html`<div class="guia__fala ${ativa ? '' : 'guia__fala--some'}" ${ativa ? '' : seguro('aria-hidden="true" inert')}>
  <small>${seloDe(p, passos)}</small><h2 ${ativa ? seguro('tabindex="-1"') : ''}>${p.titulo}</h2><p>${p.texto}</p>
  ${p.levar ? html`<div class="guia__levar"><button type="button" class="botao botao--branco botao--p" data-levar="${p.levar[1]}"><i>1</i><span class="rot">Copiar ${p.levar[0]}</span></button>
    ${abrirAtalhos('Abrir Atalhos', 'data-levou')}</div>` : ''}
  ${(p.copiar || []).map(copiavel)}
  ${p.abrir || p.outro || p.errou || p.reserva ? html`<div class="guia__extras">${p.reserva ? html`<button type="button" class="guia__outro" data-reserva="${p.reserva}">“Tente outra descrição”?</button>` : ''}${p.abrir ? html`${abrirAtalhos()}` : ''}
    ${p.outro ? html`<button type="button" class="guia__outro" data-guia-modo="${p.outro}">${TROCAR[p.outro]}</button>` : ''}
    ${p.errou ? html`<button type="button" class="guia__outro" data-guia-refazer>${p.errou}</button>` : ''}</div>` : ''}</div>`;

const ler = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; } };
const guardar = (chave, v) => localStorage.setItem(chave, JSON.stringify(v));

/** O relógio do iPhone desenhado anda com os passos: começa 04:29 e termina 04:31. */
const horaDe = (modo, n) => ['04:29', '04:30', '04:31'][modo === 'ia' ? Math.min(Math.max(n - 1, 0), 2) : Math.min(Math.floor(n / 5), 2)];

/** Estava com o guia aberto há pouco (foi ao Atalhos e o app recarregou)? */
export const guiaEmUso = () => Date.now() - ler(ABERTO, 0) < VALE;

/** Arrastar para os lados passa os passos, como os botões: para a esquerda vai ao
 *  próximo, para a direita volta. A fala e o iPhone andam com o dedo; na ponta, só esticam. */
function arrastarPassos(el, { pode, ir }) {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const partes = () => el.querySelectorAll('.guia__falas, .filme, .guia__legenda');
  const por = (x, some = 0) => partes().forEach((p) => { p.style.translate = x ? `${x}px` : ''; p.style.opacity = some ? 1 - some : ''; });
  const levar = (de, ate, ms, curva) => Promise.all([...partes()].map((p) => p.animate(
    [{ translate: `${de.x}px`, opacity: de.o }, { translate: `${ate.x}px`, opacity: ate.o }], { duration: calmo ? 1 : ms, easing: curva }).finished.catch(() => {})));
  let g = null, andando = false;
  el.addEventListener('touchstart', (e) => {
    g = null;
    const { clientX: x, clientY: y } = e.touches[0];
    if (andando || e.touches.length !== 1 || (!navigator.standalone && (x < 20 || x > innerWidth - 20))) return;
    g = { x, y, t: e.timeStamp, dx: 0, lado: 0 };
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.lado) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      g.lado = dx < 0 ? 1 : -1;
      g.tem = pode(g.lado);
    }
    if (e.cancelable) e.preventDefault();
    g.dx = (g.lado > 0 ? Math.min(0, dx) : Math.max(0, dx)) * (g.tem ? 1 : 0.12);
    por(g.dx, g.tem ? Math.min(0.6, Math.abs(g.dx) / innerWidth) : 0);
  }, { passive: false });
  const fim = async (e) => {
    const f = g;
    g = null;
    if (!f?.lado) return;
    const anda = Math.abs(f.dx), veloz = anda / Math.max(1, e.timeStamp - f.t) > 0.4;
    const vai = f.tem && e.type === 'touchend' && (anda > innerWidth * 0.3 || (veloz && anda > 40));
    const de = { x: f.dx, o: f.tem ? 1 - Math.min(0.6, anda / innerWidth) : 1 };
    andando = true;
    if (vai) {
      por(-f.lado * innerWidth, 1);
      await levar(de, { x: -f.lado * innerWidth, o: 0 }, 150, 'ease-in');
      if (el.isConnected) { ir(f.lado); await levar({ x: f.lado * innerWidth * 0.5, o: 0 }, { x: 0, o: 1 }, 240, 'cubic-bezier(.22,.9,.28,1)'); }
    } else { por(0); await levar(de, { x: 0, o: 1 }, 220, 'cubic-bezier(.22,.9,.28,1)'); }
    andando = false;
  };
  el.addEventListener('touchend', fim);
  el.addEventListener('touchcancel', fim);
}

/** Abre o passo a passo por cima do app. `conferir()` devolve { ok, texto };
 *  `ligarNumero()` existe quando ainda dá para ligar o número no ícone. */
export function abrirGuia(dados, { conferir, ligarNumero, aoFechar } = {}) {
  document.querySelector('.guia')?.remove();
  if (!guiaEmUso()) [LUGAR, MODO].forEach((c) => localStorage.removeItem(c));
  const caminhos = passosDoAtalho(dados);
  const nome = primeiroNome(dados);
  let modo = localStorage.getItem(MODO) === 'mao' ? 'mao' : 'ia';
  const foco = document.activeElement;
  const el = document.createElement('div');
  el.className = 'guia';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Passo a passo do Atalhos');

  const lugar = () => Math.min(Math.max(Number(ler(LUGAR, {})[modo]) || 0, 0), caminhos[modo].length - 1);
  const refazendo = () => modo === 'ia' && !!ler(LUGAR, {}).refazer; // guardado: a pessoa sai daqui para apagar o atalho
  let filme;
  let recado = false; // a resposta do Conferir fica na legenda; o filme segue sem ela
  const legenda = (t) => { if (!recado) el.querySelector('.guia__legenda').textContent = t; };
  const desenhar = () => {
    const passos = caminhos[modo], n = lugar(), refaz = refazendo(), p = refaz ? REFAZER : passos[n];
    const feitos = passos.slice(0, n + 1), primeiro = passos.findIndex((x) => !x.mostra);
    guardar(ABERTO, Date.now());
    recado = false;
    montar(el, html`<div class="guia__topo"><div class="guia__trilho" aria-hidden="true">${passos.filter((x) => !x.mostra).map((x) => html`<i class="${feitos.includes(x) ? 'feito' : ''}"></i>`)}</div>
        <button type="button" class="botao-ic" data-guia-fechar aria-label="Fechar">${icone('fechar', 20)}</button></div>
      <div class="guia__falas" aria-live="polite">${passos.map((x) => fala(x, passos, x === p))}${modo === 'ia' ? fala(REFAZER, passos, refaz) : ''}</div>
      <div class="filme"></div>
      <p class="guia__legenda"></p>
      <div class="guia__passar"><button type="button" class="botao botao--vidro" data-guia="${refaz ? n : n - 1}" ${n ? '' : seguro('disabled')}>Voltar</button>
        ${refaz ? html`<button type="button" class="botao botao--branco" data-guia="${primeiro}">Pedir de novo</button>` : n === passos.length - 1 ? html`<button type="button" class="botao botao--branco" data-guia-conferir>Conferir</button>` : html`<button type="button" class="botao botao--branco" data-guia="${n + 1}">${p.mostra ? 'Começar' : 'Próximo'}</button>`}</div>`);
    filme?.parar();
    filme = tocarFilme(el.querySelector('.filme'), p.cenas?.map((c) => ({ hora: horaDe(modo, n), ...c })) || [{ cena: p.tela, hora: horaDe(modo, n), diz: p.aproximado ? 'Desenho aproximado: o nome pode mudar.' : ' ', tempo: 1800 }], legenda, { toque: !!p.mostra });
    el.filme = filme;
    el.classList.toggle('guia--mostra', !!p.mostra);
    const levou = modo === 'ia' && ler(LUGAR, {}).levou === n;
    el.classList.toggle('guia--levar', !!p.levar && !levou);
    if (p.levar && levou) aCopia(el.querySelector('.guia__fala:not(.guia__fala--some) [data-levar]'));
    el.querySelector('h2[tabindex]').focus({ preventScroll: true });
  };
  const irPara = (n) => { guardar(LUGAR, { ...ler(LUGAR, {}), [modo]: n, refazer: false, levou: null }); desenhar(); };
  /** Deu certo: a festa, com o que muda dali em diante. */
  const comemorar = () => {
    filme.parar();
    montar(el, html`<div class="guia__festa"><div class="guia__selo" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => html`<i style="--a:${Math.round(i * 360 / 14)}deg;--d:${i % 2 ? 92 : 116}px"></i>`)}
        <svg viewBox="0 0 48 48"><path d="M14 25.5 21 32.5 35 17"/></svg></div>
      <h2 tabindex="-1">${nome ? `Parabéns, ${nome}!` : 'Parabéns!'}</h2>
      <p class="guia__festa-diz">O atalho já fala com o Varde.</p>
      <p>O próximo aviso do banco aparece na Carteira para você confirmar. Se quiser ver agora, faça um Pix de R$ 0,01 de uma conta sua para outra.</p></div>
      ${ligarNumero ? html`<div class="guia__fim"><button type="button" class="botao botao--branco" data-guia-numero>Mostrar o número no ícone</button><button type="button" class="botao botao--vidro" data-guia-fechar>Agora não</button></div>`
      : html`<button type="button" class="botao botao--branco guia__concluir" data-guia-fechar>Concluir</button>`}`);
    el.classList.add('guia--festa');
    el.querySelector('h2').focus({ preventScroll: true });
  };
  const fechar = () => {
    [ABERTO, LUGAR, MODO].forEach((c) => localStorage.removeItem(c)); // fechou: da próxima vez, do início
    filme?.parar();
    document.removeEventListener('keydown', tecla, true);
    removeEventListener('hashchange', fechar);
    document.documentElement.classList.remove('com-guia');
    el.remove();
    foco?.focus?.({ preventScroll: true });
    aoFechar?.();
  };
  const tecla = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
    if (e.key !== 'Tab') return;
    const nele = [...el.querySelectorAll('a[href], button:not([disabled])')].filter((x) => !x.closest('[inert]'));
    const fim = e.shiftKey ? nele[0] : nele.at(-1);
    if (document.activeElement === fim || !el.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? nele.at(-1) : nele[0]).focus(); }
  };
  /** Copiou: o destaque passa do primeiro botão para o segundo. */
  const aCopia = (b) => {
    b.closest('.guia__levar').classList.add('guia__levar--copiado');
    montar(b.querySelector('i'), icone('pagar', 14)); b.querySelector('.rot').textContent = 'Copiado';
  };
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-levou]')) { // na volta, o próximo passo é o que falta
      guardar(LUGAR, { ...ler(LUGAR, {}), levou: lugar() });
      el.classList.remove('guia--levar');
    }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-guia-fechar')) fechar();
    else if (b.hasAttribute('data-guia-numero')) { b.disabled = true; if (await ligarNumero()) fechar(); else b.disabled = false; }
    else if (b.dataset.guia) irPara(Number(b.dataset.guia));
    else if (b.hasAttribute('data-guia-refazer')) { guardar(LUGAR, { ...ler(LUGAR, {}), refazer: true }); desenhar(); }
    else if (b.dataset.guiaModo) { modo = b.dataset.guiaModo; localStorage.setItem(MODO, modo); desenhar(); }
    else if (b.dataset.copiar) {
      try { await navigator.clipboard.writeText(b.dataset.copiar); avisar('Copiado.', 'sucesso'); } catch { avisar('Não deu para copiar. Segure o dedo no texto.', 'erro'); }
    } else if (b.hasAttribute('data-guia-conferir')) {
      const nota = el.querySelector('.guia__legenda');
      b.disabled = true; recado = true; nota.textContent = 'Conferindo…';
      const r = await conferir();
      if (!el.isConnected || !nota.isConnected) return;
      b.disabled = false;
      if (r.ok) comemorar(); else { nota.textContent = r.texto; nota.classList.add('guia__legenda--ok'); }
    } else if (b.dataset.reserva) {
      try {
        await navigator.clipboard.writeText(b.dataset.reserva);
        b.textContent = 'Pedido curto copiado. No Atalhos, apague o outro, cole este e envie.';
      } catch { avisar('Não deu para copiar. Tente de novo.', 'erro'); }
    } else if (b.dataset.levar) {
      try {
        await navigator.clipboard.writeText(b.dataset.levar);
        aCopia(b);
        avisar('Copiado. Agora toque em Abrir Atalhos.', 'sucesso');
      } catch { avisar('Não deu para copiar. Tente de novo.', 'erro'); }
    }
  });
  arrastarPassos(el, {
    pode: (lado) => (refazendo() ? lado < 0 : !el.classList.contains('guia--festa') && !!caminhos[modo][lugar() + lado]),
    ir: (lado) => irPara(refazendo() ? lugar() : lugar() + lado),
  });
  document.addEventListener('keydown', tecla, true);
  addEventListener('hashchange', fechar);
  document.documentElement.classList.add('com-guia');
  document.body.append(el);
  desenhar();
}
