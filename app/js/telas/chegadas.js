// O que chegou do banco: o aviso no alto da Carteira, a lista para confirmar e a
// tela que ensina a ligar o app Atalhos. Nada vira lançamento sem um toque.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { selo } from '../ui/selo.js';
import { BANCOS } from '../dados/bancos.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { nomeMesCurto } from '../motor/datas.js';
import { FORMAS } from '../motor/cartoes.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { prepararChegadas } from '../motor/notificacao.js';
import { entregue } from '../dados/fila.js';
import { gravarMudancas } from '../dados/gravacao.js';
import { chaveDaCaixa, ligarCaixa, desligarCaixa, lerCaixa, tirarDaCaixa, deixarNaCaixa, enderecoDoAtalho, ultimoEnvio } from '../dados/caixa.js';
import { temNumero, podeNumero, numeroLigado, numeroNegado, atalhoAtualizado, marcarAtualizado, ligarNumero, desligarNumero, acertarNumero } from '../dados/numero.js';
import { abrirLancamento } from './lancamento.js';
import { abrirGuia, guiaEmUso } from './guia-atalhos.js';
import { abrirGuiaAndroid } from './guia-android.js';
import { ehAndroid, ehIOS } from '../ui/aparelho.js';

let itens = [];      // o que está na caixa
let dono = null;
let ultimaLeitura = 0;
const ESPERA = 20 * 1000;
const TESTE = 'Vard | Teste | '; // o que o próprio app manda ao conferir; fica com o nome antigo, que o servidor publicado reconhece
const CONTATO = 'norte:atalho-contato'; // { chave, quando } do último envio do Atalhos
const resolvidas = new Set(); // já lançadas ou ignoradas: não voltam se a leitura vier atrasada

/** Guarda a hora do último envio do Atalhos, mesmo quando não é um movimento. */
function anotarContato(dados, recebidos) {
  const doAtalho = recebidos.filter((i) => !i.texto.startsWith(TESTE));
  if (doAtalho.length) guardarContato(dados, Math.max(...doAtalho.map((i) => +i.quando)));
  return recebidos;
}
const guardarContato = (dados, quando) => localStorage.setItem(CONTATO, JSON.stringify({ chave: chaveDaCaixa(dados), quando: Math.max(quando, ultimoContato(dados) || 0) }));
function ultimoContato(dados) {
  const c = JSON.parse(localStorage.getItem(CONTATO) || 'null');
  return c && c.chave === chaveDaCaixa(dados) ? c.quando : null;
}

/** 'desligado', 'falta' (o atalho nunca mandou nada para este endereço) ou 'conectado'. */
export const estadoDoAtalho = (dados) => (!chaveDaCaixa(dados) ? 'desligado' : ultimoContato(dados) ? 'conectado' : 'falta');

/** Pergunta ao servidor pelo último envio: vale também num aparelho novo. Sem conexão, fica o que já se sabia. */
export async function consultarAtalho(dados) {
  try {
    const quando = await ultimoEnvio(dados);
    if (quando) { guardarContato(dados, quando); marcarAtualizado(dados); }
  } catch (e) { console.warn('Norte: estado do atalho', e?.status || e); }
}

/** Busca o que chegou. Devolve true se a lista mudou. Sem conexão ou sem regra, fica quieta. */
export async function buscarChegadas(dados, { agora = false } = {}) {
  if (dono !== dados) { dono = dados; itens = []; ultimaLeitura = 0; }
  if (!chaveDaCaixa(dados) || (!agora && Date.now() - ultimaLeitura < ESPERA)) return false;
  ultimaLeitura = Date.now();
  try {
    const antes = itens.map((i) => i.id).join();
    const novos = anotarContato(dados, await lerCaixa(dados)).filter((i) => !resolvidas.has(i.id));
    if (dono !== dados) return false;
    const { descartar } = prepararChegadas(novos, dados);
    itens = novos.filter((i) => !descartar.includes(i.id));
    descartar.forEach((id) => { resolvidas.add(id); tirarDaCaixa(dados, id).catch(() => {}); });
    acertarNumero(dados, daVez(dados).length);
    return itens.map((i) => i.id).join() !== antes;
  } catch (e) {
    console.warn('Norte: caixa de notificações', e?.status || e);
    return false;
  }
}

const daVez = (dados) => (dono === dados ? prepararChegadas(itens, dados).lista : []);
const barradas = (dados) => (dono === dados ? prepararChegadas(itens, dados).barradas : []);

/** O aviso no alto da Carteira, ou vazio. */
export function avisoChegadas(dados) {
  const n = daVez(dados).length;
  return n ? html`<div class="cheg-aviso"><button type="button" data-chegadas><span class="cheg-aviso__ic">${icone('sino', 20)}<i class="cheg-aviso__n" aria-hidden="true">${n > 99 ? '99+' : n}</i></span>
    <span><b>${n === 1 ? '1 movimento do banco' : `${n} movimentos do banco`}</b><small>Toque para conferir e lançar</small></span>${icone('seta', 16)}</button></div>` : '';
}

const quandoFoi = (d) => (d.toDateString() === new Date().toDateString() ? `hoje, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : hora(d));
const hora = (d) => `${d.getDate()} ${nomeMesCurto(d.getMonth())}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;

const botaoAcao = (classe, atributo, texto) => html`<button type="button" class="botao botao--${classe} botao--p" ${atributo}><span class="rot">${texto}</span></button>`;
const original = (x) => html`<p class="cheg__original">“${x.texto.replace(/ \| /g, ': ')}”</p>`;
const mensagemDe = (x) => (x.banco ? `Mensagem: ${BANCOS[x.banco].nome}` : 'Mensagem do banco');

/** Só o que é movimento com certeza ganha o Lançar; na dúvida, ou sem conta, passa pelo Editar. */
function linha(dados, x) {
  const { f } = x;
  const duvida = x.tipo === 'duvida';
  const conta = dados.contas.find((c) => c.id === f.contaId)?.nome || '';
  const entra = f.natureza === 'Receita';
  const detalhes = duvida ? [hora(x.quando)] : [f.categoria, conta, FORMAS[f.forma], f.parcelas > 1 ? `${f.parcelas}x` : '', hora(x.quando)];
  return html`<li class="cheg" data-id="${x.id}">
    <div class="cheg__topo">${selo(x.banco || 'outros')}<span class="cheg__txt"><b>${duvida ? mensagemDe(x) : f.descricao}</b>
      <small>${detalhes.filter(Boolean).join(' · ')}</small></span>
      ${duvida ? html`<b>${f.valor ? valor(f.valor) : ''}</b>` : html`<b class="${entra ? 'entra' : 'sai'}">${entra ? '+' : '−'}${valor(f.valor)}</b>`}</div>
    ${(duvida ? [x.motivo] : x.avisos).map((a) => html`<p class="cheg__alerta">${icone('alerta', 14)} ${a}</p>`)}
    ${original(x)}
    ${duvida || x.semConta ? html`<div class="cheg__acoes cheg__acoes--duas">${duvida ? botaoAcao('vidro', html`data-editar`, 'Editar e lançar') : botaoAcao('branco', html`data-editar`, 'Escolher a conta')}${botaoAcao('vidro', html`data-ignorar`, 'Ignorar')}</div>`
      : html`<div class="cheg__acoes">${botaoAcao('branco', html`data-lancar`, 'Lançar')}${botaoAcao('vidro', html`data-editar`, 'Editar')}${botaoAcao('fantasma', html`data-ignorar`, 'Ignorar')}</div>`}</li>`;
}

const linkBarradas = (n) => (n ? html`<button type="button" class="cheg-barradas" data-barradas>${n === 1 ? '1 mensagem barrada' : `${n} mensagens barradas`}</button>` : '');

/** Tira da lista na hora; a caixa só é limpa depois que o lançamento chegou ao Firebase. */
function resolver(dados, id, doc) {
  resolvidas.add(id);
  itens = itens.filter((i) => i.id !== id);
  acertarNumero(dados, daVez(dados).length);
  entregue().then(() => (!doc || dados.brutos.despesas.has(String(doc.id)) ? tirarDaCaixa(dados, id) : null)).catch((e) => console.warn('Norte: caixa', e?.code || e));
}
const editar = (dados, x, depois) => abrirLancamento(dados, { modo: x.f.natureza === 'Receita' ? 'entrada' : 'saida', inicial: x.f, sobre: true, aoSalvar: () => { resolver(dados, x.id); depois?.(); } });

/** O que a peneira segurou, para nada sumir sem a pessoa poder ver. */
export function abrirBarradas(dados, { aoMudar, aoSair } = {}) {
  const folha = abrirFolha(() => {
    const lista = barradas(dados);
    return html`${topoFolha('Mensagens barradas')}
      <p class="suave">Não parecem movimentação. Se alguma for, dá para lançar. Somem sozinhas em 7 dias.</p>
      ${lista.length ? html`<ul class="cheg-lista">${lista.map((x) => html`<li class="cheg" data-id="${x.id}">
        <div class="cheg__topo">${selo(x.banco || 'outros')}<span class="cheg__txt"><b>${x.motivo}</b><small>${[x.banco && BANCOS[x.banco].nome, hora(x.quando)].filter(Boolean).join(' · ')}</small></span></div>
        ${original(x)}
        <div class="cheg__acoes cheg__acoes--duas">${botaoAcao('vidro', html`data-editar`, 'É movimentação')}${botaoAcao('fantasma', html`data-ignorar`, 'Apagar')}</div></li>`)}</ul>` : html`<p class="suave">Nenhuma mensagem barrada.</p>`}`;
  }, {
    rotulo: 'Mensagens barradas', sobre: true, aoFechar: () => aoSair?.(),
    aoClicar: (e) => {
      const b = e.target.closest('[data-editar],[data-ignorar]');
      const x = b && barradas(dados).find((y) => y.id === b.closest('.cheg')?.dataset.id);
      if (!x) return;
      if (b.hasAttribute('data-editar')) { editar(dados, x, aoMudar); return; }
      resolver(dados, x.id);
      if (barradas(dados).length) folha.refazer(); else folha.fechar();
    },
  });
}

export function abrirChegadas(dados, { aoMudar } = {}) {
  let ocupado = false;
  const conteudo = () => {
    const lista = daVez(dados);
    const certas = lista.filter((x) => !x.avisos.length);
    return html`${topoFolha('Chegou do banco')}
      ${lista.length ? html`<ul class="cheg-lista">${lista.map((x) => linha(dados, x))}</ul>` : html`<p class="suave">Tudo conferido.</p>`}
      ${certas.length > 1 ? html`<div class="folha__acoes"><button type="button" class="botao botao--branco" data-lancar-todas>Lançar ${certas.length === lista.length ? 'todos' : `os ${certas.length} sem dúvida`}</button></div>` : ''}
      ${linkBarradas(barradas(dados).length)}`;
  };
  const lancar = async (xs) => {
    const primeiro = new Map();
    const docs = xs.flatMap((x, i) => {
      const r = criarLancamento(x.f, { perfil: dados.perfil, idBase: Date.now() + i * 1000 });
      if (r.erro) throw new Error(r.erro);
      primeiro.set(x.id, r.docs[0]);
      return r.docs;
    });
    await gravarMudancas(dados, { docs });
    xs.forEach((x) => resolver(dados, x.id, primeiro.get(x.id)));
  };
  const depois = () => { aoMudar?.(); if (daVez(dados).length) folha.refazer(); else folha.fechar(); };

  const folha = abrirFolha(conteudo, {
    rotulo: 'Chegou do banco',
    aoClicar: async (e) => {
      if (e.target.closest('[data-barradas]')) { abrirBarradas(dados, { aoMudar, aoSair: () => folha.refazer() }); return; }
      const b = e.target.closest('[data-lancar],[data-editar],[data-ignorar],[data-lancar-todas]');
      if (!b || ocupado) return;
      const lista = daVez(dados);
      const x = lista.find((y) => y.id === b.closest('.cheg')?.dataset.id);
      if (b.hasAttribute('data-editar')) {
        editar(dados, x, aoMudar);
        return;
      }
      if (b.hasAttribute('data-ignorar')) { resolver(dados, x.id); depois(); return; }
      ocupado = true; b.disabled = true;
      try {
        const vao = x ? [x] : lista.filter((y) => !y.avisos.length);
        await lancar(vao);
        avisar(vao.length > 1 ? `${vao.length} lançamentos salvos.` : 'Lançamento salvo.', 'sucesso');
        depois();
      } catch (erro) {
        console.error('Norte: falha ao gravar', erro);
        avisar('Não foi possível salvar. Confira a conexão e tente de novo.', 'erro');
        b.disabled = false;
      } finally { ocupado = false; }
    },
  });
}

// ---------- Tela que ensina a ligar ----------

/** O interruptor do número no ícone, com o que falta para ele funcionar. */
function linhaNumero(dados) {
  if (!temNumero()) return '';
  const ligado = numeroLigado(dados);
  const android = ehAndroid();
  const falta = !podeNumero() ? 'Abra o Varde pelo ícone na tela de início para ligar'
    : numeroNegado() ? (android ? 'Para ligar, libere as notificações do Varde nas configurações do celular' : 'Para ligar, libere em Ajustes, Notificações, Varde')
      : android ? 'Quando houver movimento para confirmar' : 'Quantos movimentos faltam confirmar';
  return html`<label class="interruptor"><span><b>${android ? 'Avisar neste celular' : 'Número no ícone do app'}</b><small>${falta}</small></span><input type="checkbox" data-numero ${ligado ? 'checked' : ''} ${podeNumero() && !numeroNegado() ? '' : 'disabled'}><i></i></label>
    ${ligado && !android && !atalhoAtualizado(dados) ? html`<div class="cheg-trocar"><p>Falta um passo: no app Atalhos, abra o atalho Varde (ou Vard, se for antigo), toque no endereço, apague e cole o novo.</p>
      <button type="button" class="botao botao--vidro" data-copiar-endereco>Copiar o endereço novo</button></div>` : ''}`;
}

/** Liga o número a partir de um toque e diz o que aconteceu. */
async function ligarComAviso(dados) {
  try {
    if (await ligarNumero(dados)) { avisar(ehAndroid() ? 'Avisos ligados.' : 'Número no ícone ligado.', 'sucesso'); return true; }
    avisar('O celular não deu a permissão.', 'erro');
  } catch (e) {
    console.warn('Norte: número no ícone', e?.status || e);
    avisar('Não deu para ligar agora. Confira a conexão.', 'erro');
  }
  return false;
}

const SEGURANCA = () => [
  [`O ${ehAndroid() ? 'MacroDroid' : 'atalho'} só lê a notificação`, 'Ele não entra no app do banco e não sabe a sua senha. Manda só as notificações dos apps que você escolheu.'],
  ['O endereço só recebe', 'É único e sorteado para você. Por ele não dá para ver os seus dados nem movimentar dinheiro.'],
  ['Nada é lançado sozinho', 'Você confere cada movimento. Depois de lançado ou ignorado, o texto do banco é apagado. Propaganda é barrada e some em 7 dias.'],
  ['Você para quando quiser', 'Em Desligar, o endereço deixa de funcionar na hora.'],
];
const seguranca = () => html`<details class="cheg-seguro"><summary><span>É seguro?</span>${icone('baixo', 16)}</summary>
    <ul>${SEGURANCA().map(([t, d]) => html`<li><b>${t}</b><small>${d}</small></li>`)}</ul></details>`;

/** O atalho rodado à mão conecta, mas só um aviso de verdade mostra se cada banco está nele. */
const naoApareceu = () => html`<details class="cheg-seguro"><summary><span>O banco avisou e não apareceu?</span>${icone('baixo', 16)}</summary>
    <ul><li><b>Veja se o banco está no atalho</b><small>No app Atalhos, abra o atalho Varde (ou Vard, se for antigo). Os bancos ficam na frase “Quando eu receber uma notificação do app”. Se faltar o seu, toque no + e escolha o app.</small></li>
      <li><b>Tire o filtro, se houver</b><small>Se embaixo dos bancos estiver “Mensagem contém R$”, toque no − para apagar. Alguns bancos põem o valor em outro lugar.</small></li>
      <li><b>Teste com um Pix de R$ 0,01</b><small>A hora do último envio, aqui em cima, tem que mudar. Se ela não mudou, o iPhone não mandou.</small></li></ul></details>`;

/** Trocar e desligar param o atalho na hora: só depois de a pessoa ler isso. */
const PERGUNTAS = {
  trocar: ['Trocar o endereço?', 'O envio para na hora e só volta quando você colar o endereço novo no lugar do antigo. Troque só se alguém viu o seu.', 'Trocar'],
  desligar: ['Desligar as notificações?', 'O envio para na hora. Para ligar de novo, será preciso colar um endereço novo no lugar do antigo.', 'Desligar'],
};
function perguntar(dados, qual, fazer) {
  const [titulo, texto, botao] = PERGUNTAS[qual];
  const n = daVez(dados).length;
  const folha = abrirFolha(html`${topoFolha(titulo)}
    <p class="suave">${texto}${n ? html` <b>${n === 1 ? 'O movimento que falta confirmar some' : `Os ${n} movimentos que faltam confirmar somem`} da lista.</b>` : ''}</p>
    <div class="folha__acoes"><button type="button" class="botao botao--perigo-cheio" data-sim>${botao}</button><button type="button" class="botao botao--vidro" data-fechar>Voltar</button></div>`, {
    rotulo: titulo, aoClicar: (e) => { if (e.target.closest('[data-sim]')) { folha.fechar(); fazer(); } },
  });
}

export function montarNotificacoes(caixa, dados) {
  const raiz = document.createElement('div');
  caixa.replaceChildren(raiz);
  const android = ehAndroid();
  const ESTADOS = {
    desligado: ['sino', 'Desligado', () => 'O Varde não recebe nada do banco.'],
    falta: ['alerta', android ? 'MacroDroid não conectado' : 'Atalho não conectado', () => (android ? 'Nada chegou do celular até agora. Siga o passo a passo; aqui muda para Conectado no primeiro envio.' : 'Nada chegou do iPhone até agora. Crie o atalho no passo a passo; aqui muda para Conectado no primeiro envio.')],
    conectado: ['pagar', android ? 'MacroDroid conectado' : 'Atalho conectado', () => `Último envio${ehIOS() ? ' do iPhone' : ''}: ${quandoFoi(new Date(ultimoContato(dados)))}.`],
  };
  const cartao = () => {
    const qual = estadoDoAtalho(dados), [ic, titulo, texto] = ESTADOS[qual];
    return html`<div class="cheg-estado cheg-estado--${qual}" role="status"><span class="cheg-estado__ic">${icone(ic, 20)}</span><span><b>${titulo}</b><small data-resultado>${texto()}</small></span></div>`;
  };
  const desenhar = () => montar(raiz, html`<section class="inicio conf cheg-tela">
    <header class="extrato__topo"><h1 class="extrato__titulo">Notificações</h1></header>
    <p class="suave">${android ? 'O app MacroDroid, grátis, manda' : 'O app Atalhos do iPhone (iOS 27 ou mais novo) manda'} para o Varde as notificações de compra e Pix. Elas aparecem na Carteira para você confirmar.</p>
    ${cartao()}
    <div class="cheg-lembrete"><b>O Varde só lê o que o banco avisa</b><p>Veja no app do seu banco se os avisos de Pix enviado e pagamento estão ligados, não só os de recebimento. O que não chegar, é só lançar à mão.</p></div>
    ${chaveDaCaixa(dados) && !android ? naoApareceu() : ''}
    ${seguranca()}
    ${chaveDaCaixa(dados) ? html`<button type="button" class="botao ${estadoDoAtalho(dados) === 'conectado' ? 'botao--vidro' : 'botao--branco'}" data-guia-abrir>Ver o passo a passo</button>
      ${!android && !ehIOS() ? html`<button type="button" class="botao botao--vidro" data-guia-android>Meu celular é Android</button>` : ''}
      ${linhaNumero(dados)}
      ${linkBarradas(barradas(dados).length)}
      <div class="cheg-tela__fim"><button type="button" data-testar>Testar</button><button type="button" data-trocar>Trocar o endereço</button><button type="button" data-desligar>Desligar</button></div>`
      : html`<button type="button" class="botao botao--branco" data-ligar>Começar</button>`}
  </section>`);
  /** Manda um texto de teste e vê se o Atalhos já falou com o Varde. */
  const conferir = async () => {
    try {
      const id = await deixarNaCaixa(dados, `${TESTE}Teste do Varde`);
      const recebidos = await lerCaixa(dados);
      await tirarDaCaixa(dados, id);
      anotarContato(dados, recebidos);
      await consultarAtalho(dados);
      const contato = ultimoContato(dados);
      if (!recebidos.some((i) => i.id === id)) return { ok: false, texto: 'O teste foi enviado, mas não chegou. Tente de novo.' };
      return contato ? { ok: true, texto: `Tudo certo: ${android ? 'o MacroDroid' : 'o atalho'} falou com o Varde em ${hora(new Date(contato))}.` }
        : { ok: false, texto: `O Varde está pronto. O que falta é ${android ? 'o MacroDroid' : 'o atalho no iPhone'}: ele ainda não mandou nada.` };
    } catch (erro) {
      console.warn('Norte: teste da caixa', erro?.status || erro);
      return { ok: false, texto: erro?.status === 403 ? 'O Varde ainda não tem permissão para receber: falta publicar a regra no Firebase.' : 'Não deu para testar agora. Confira a conexão.' };
    }
  };
  const guiar = (qual = android ? abrirGuiaAndroid : abrirGuia) => qual(dados, { conferir, ligarNumero: temNumero() && podeNumero() && !numeroNegado() && !numeroLigado(dados) ? () => ligarComAviso(dados) : null, aoFechar: () => { if (raiz.isConnected) desenhar(); } });
  /** Vale também ao voltar do app Atalhos ou depois de um Pix, com a tela aberta. */
  const consultar = async () => {
    const antes = estadoDoAtalho(dados) + ultimoContato(dados);
    await consultarAtalho(dados);
    if (raiz.isConnected && antes !== estadoDoAtalho(dados) + ultimoContato(dados)) desenhar();
  };
  desenhar();
  consultar();
  const aoVoltar = () => { if (!raiz.isConnected) document.removeEventListener('visibilitychange', aoVoltar); else if (!document.hidden) consultar(); };
  document.addEventListener('visibilitychange', aoVoltar);
  if (chaveDaCaixa(dados) && guiaEmUso()) guiar();

  const mudar = async (b, fazer, texto) => {
    b.disabled = true;
    try { await fazer(dados); if (texto) avisar(texto, 'sucesso'); desenhar(); } catch (e) {
      console.error('Norte: falha ao gravar', e);
      avisar('Não foi possível salvar. Confira a conexão.', 'erro'); b.disabled = false;
    }
  };
  raiz.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-numero]')) return;
    e.target.disabled = true;
    if (e.target.checked) await ligarComAviso(dados); else await desligarNumero();
    if (raiz.isConnected) desenhar();
  });
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-guia-abrir')) guiar();
    else if (b.hasAttribute('data-guia-android')) guiar(abrirGuiaAndroid);
    else if (b.hasAttribute('data-barradas')) abrirBarradas(dados, { aoSair: () => { if (raiz.isConnected) desenhar(); } });
    else if (b.hasAttribute('data-ligar')) { await mudar(b, ligarCaixa); if (chaveDaCaixa(dados)) guiar(); }
    else if (b.hasAttribute('data-copiar-endereco')) {
      try { await navigator.clipboard.writeText(enderecoDoAtalho(dados)); avisar('Copiado. Não mostre a ninguém.', 'sucesso'); } catch { avisar('Não deu para copiar. Tente de novo.', 'erro'); }
    } else if (b.hasAttribute('data-trocar')) perguntar(dados, 'trocar', async () => {
      const ligado = numeroLigado(dados);
      await mudar(b, ligarCaixa, android ? 'Endereço trocado. Atualize o MacroDroid.' : 'Endereço trocado. Atualize o atalho.');
      if (ligado && !numeroLigado(dados)) { await ligarComAviso(dados); if (raiz.isConnected) desenhar(); }
    });
    else if (b.hasAttribute('data-desligar')) perguntar(dados, 'desligar', async () => { await desligarNumero(); mudar(b, desligarCaixa, 'Desligado.'); });
    else if (b.hasAttribute('data-testar')) {
      const res = raiz.querySelector('[data-resultado]');
      b.disabled = true; res.textContent = 'Conferindo…';
      const r = await conferir();
      if (r.ok && raiz.isConnected) desenhar();
      raiz.querySelector('[data-resultado]').textContent = r.texto;
      raiz.querySelector('[data-testar]').disabled = false;
    }
  });
}
