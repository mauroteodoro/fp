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
  return html`<label class="interruptor conf__ia"><span><b>${android ? 'Avisar neste celular' : 'Número no ícone do app'}</b><small>${falta}</small></span><input type="checkbox" data-numero ${ligado ? 'checked' : ''} ${podeNumero() && !numeroNegado() ? '' : 'disabled'}><i></i></label>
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

/** O caminho do aviso em três linhas: é tudo o que a pessoa precisa entender antes de ligar. */
const CAMINHO = () => [
  ['sino', 'O banco avisa no celular', 'O Varde só lê o que o banco avisa. No app do banco, ligue também os avisos de Pix enviado e de pagamento, não só os de recebimento.'],
  ['aparelho', `O ${ehAndroid() ? 'MacroDroid' : 'iPhone'} manda para o Varde`, ehAndroid() ? 'Quem manda é o MacroDroid, um app grátis. Você liga uma vez só.' : 'Quem manda é o app Atalhos, que já vem no iPhone (iOS 27 ou mais novo). Você liga uma vez só.'],
  ['pagar', 'Você confirma na Carteira', 'Nada é lançado sozinho. O que não chegar, é só lançar à mão.'],
];
const caminho = () => html`<ol class="cheg-caminho">${CAMINHO().map(([ic, t]) => html`<li><span>${icone(ic, 20)}</span><b>${t}</b></li>`)}</ol>`;

/** O que se lê só quando se quer: cada linha da tela abre uma janela curta. { chave: [título, itens] } */
const SABER = {
  como: () => ['Como funciona', CAMINHO().map(([, t, d]) => [t, d])],
  // o atalho rodado à mão conecta, mas só um aviso de verdade mostra se cada banco está nele
  sumiu: () => ['O aviso não apareceu?', [
    ['Veja se o banco avisou', 'Se nem no celular apareceu, ligue os avisos de Pix enviado e de pagamento no app do banco.'],
    ...(ehAndroid() ? [
      ['Veja se o banco está no MacroDroid', 'Abra o macro Varde e confira os apps marcados no gatilho.'],
      ['Deixe o MacroDroid sempre ligado', 'Nas configurações do celular, em Apps, MacroDroid, Bateria, escolha Sem restrições.'],
    ] : [
      ['Veja se o banco está no atalho', 'No app Atalhos, abra o atalho Varde (ou Vard, se for antigo). Os bancos ficam na frase “Quando eu receber uma notificação do app”. Se faltar o seu, toque no + e escolha o app.'],
      ['Tire o filtro, se houver', 'Se embaixo dos bancos estiver “Mensagem contém R$”, toque no − para apagar. Alguns bancos põem o valor em outro lugar.'],
    ]),
    ['Se quiser, teste com um Pix', `Mande R$ 0,01 de uma conta sua para outra. A hora do último envio, na tela Notificações, tem que mudar. Se ela não mudou, o ${ehAndroid() ? 'celular' : 'iPhone'} não mandou.`],
  ]],
  seguro: () => ['É seguro?', [
    [`O ${ehAndroid() ? 'MacroDroid' : 'atalho'} só lê a notificação`, 'Ele não entra no app do banco e não sabe a sua senha. Manda só as notificações dos apps que você escolheu.'],
    ['O endereço só recebe', 'É único e sorteado para você. Por ele não dá para ver os seus dados nem movimentar dinheiro.'],
    ['Nada é lançado sozinho', 'Você confere cada movimento. Depois de lançado ou ignorado, o texto do banco é apagado. Propaganda é barrada e some em 7 dias.'],
    ['Você para quando quiser', 'Ao desligar, o endereço deixa de funcionar na hora.'],
  ]],
};
function abrirSaber(qual) {
  const [titulo, itens] = SABER[qual]();
  abrirFolha(html`${topoFolha(titulo)}
    <ol class="and-passos cheg-saber">${itens.map(([t, d], i) => html`<li><i aria-hidden="true">${i + 1}</i><div><b>${t}</b><p>${d}</p></div></li>`)}</ol>`, { rotulo: titulo });
}
const linhaTela = (atributo, ic, nome, lado = '') => html`<button type="button" class="conf__linha" ${atributo}>${icone(ic, 20)}<span>${nome}</span>${lado}${icone('seta', 16)}</button>`;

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
    <div class="folha__acoes"><button type="button" class="botao botao--perigo-cheio" data-sim>${botao}</button><button type="button" class="botao botao--vidro" data-folha-voltar>Voltar</button></div>`, {
    rotulo: titulo, sobre: true, aoClicar: (e) => { if (e.target.closest('[data-sim]')) { folha.fechar(); fazer(); } },
  });
}

/** O que quase nunca se usa: trocar o endereço e desligar. */
function abrirEndereco(aoEscolher) {
  abrirFolha(html`${topoFolha('Endereço de envio')}
    <p class="suave">É por ele que o ${ehAndroid() ? 'celular' : 'iPhone'} manda os avisos. É único e só seu.</p>
    <div class="cheg-opcoes"><button type="button" class="conf__linha" data-trocar>${icone('repetir', 20)}<span>Trocar o endereço</span>${icone('seta', 16)}</button>
      <button type="button" class="conf__linha conf__sair" data-desligar>${icone('fechar', 20)}<span>Desligar as notificações</span>${icone('seta', 16)}</button></div>`, {
    rotulo: 'Endereço de envio',
    aoClicar: (e) => { const b = e.target.closest('[data-trocar],[data-desligar]'); if (b) aoEscolher(b.hasAttribute('data-trocar') ? 'trocar' : 'desligar'); },
  });
}

export function montarNotificacoes(caixa, dados) {
  const raiz = document.createElement('div');
  caixa.replaceChildren(raiz);
  const android = ehAndroid();
  const ESTADOS = {
    falta: ['alerta', android ? 'MacroDroid não conectado' : 'Atalho não conectado', () => 'Siga o passo a passo. No primeiro envio, aqui muda para Conectado.'],
    conectado: ['pagar', android ? 'MacroDroid conectado' : 'Atalho conectado', () => `Último envio${ehIOS() ? ' do iPhone' : ''}: ${quandoFoi(new Date(ultimoContato(dados)))}.`],
  };
  const cartao = () => {
    const qual = estadoDoAtalho(dados), [ic, titulo, texto] = ESTADOS[qual];
    return html`<div class="cheg-estado cheg-estado--${qual}" role="status"><span class="cheg-estado__ic">${icone(ic, 20)}</span><span><b>${titulo}</b><small data-resultado>${texto()}</small></span>${qual === 'conectado' ? html`<button type="button" class="botao botao--vidro botao--p" data-testar><span class="rot">Testar</span></button>` : ''}</div>`;
  };
  const desenhar = () => {
    const estado = estadoDoAtalho(dados), ligado = estado !== 'desligado', segurou = barradas(dados).length;
    montar(raiz, html`<section class="inicio conf cheg-tela">
    <header class="extrato__topo"><h1 class="extrato__titulo">Notificações</h1></header>
    ${ligado ? cartao() : caminho()}
    ${!ligado ? html`<button type="button" class="botao botao--branco" data-ligar>Começar</button>
      <p class="suave pequeno cheg-precisa">${android ? 'Usa o MacroDroid, um app grátis.' : 'Precisa de iPhone com iOS 27 ou mais novo.'}</p>` : ''}
    ${estado === 'falta' ? html`<button type="button" class="botao botao--branco" data-guia-abrir>Ver o passo a passo</button>` : ''}
    ${estado === 'conectado' || numeroLigado(dados) ? linhaNumero(dados) : ''}
    <div class="conf__grupo">
      ${linhaTela(html`data-saber="como"`, 'ajuda', 'Como funciona')}
      ${estado === 'conectado' ? linhaTela(html`data-guia-abrir`, 'documento', 'Ver o passo a passo') : ''}
      ${ligado && !android && !ehIOS() ? linhaTela(html`data-guia-android`, 'aparelho', 'Meu celular é Android') : ''}
      ${ligado ? linhaTela(html`data-saber="sumiu"`, 'alerta', 'O aviso não apareceu?') : ''}
      ${linhaTela(html`data-saber="seguro"`, 'escudo', 'É seguro?')}
      ${segurou ? linhaTela(html`data-barradas`, 'conversa', 'Mensagens barradas', html`<small class="conf__lado">${segurou}</small>`) : ''}
      ${ligado ? linhaTela(html`data-endereco`, 'ajustes', 'Trocar endereço ou desligar') : ''}
    </div>
  </section>`);
  };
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
    if (b) b.disabled = true;
    try { await fazer(dados); if (texto) avisar(texto, 'sucesso'); desenhar(); } catch (e) {
      console.error('Norte: falha ao gravar', e);
      avisar('Não foi possível salvar. Confira a conexão.', 'erro'); if (b) b.disabled = false;
    }
  };
  const trocar = async () => {
    const ligado = numeroLigado(dados);
    await mudar(null, ligarCaixa, android ? 'Endereço trocado. Atualize o MacroDroid.' : 'Endereço trocado. Atualize o atalho.');
    if (ligado && !numeroLigado(dados)) { await ligarComAviso(dados); if (raiz.isConnected) desenhar(); }
  };
  const desligar = async () => { await desligarNumero(); await mudar(null, desligarCaixa, 'Desligado.'); };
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
    } else if (b.dataset.saber) abrirSaber(b.dataset.saber);
    else if (b.hasAttribute('data-endereco')) abrirEndereco((qual) => perguntar(dados, qual, qual === 'trocar' ? trocar : desligar));
    else if (b.hasAttribute('data-testar')) {
      const res = raiz.querySelector('[data-resultado]');
      b.disabled = true; res.textContent = 'Conferindo…';
      const r = await conferir();
      if (r.ok && raiz.isConnected) desenhar();
      raiz.querySelector('[data-resultado]').textContent = r.texto;
      const testar = raiz.querySelector('[data-testar]');
      if (testar) testar.disabled = false;
    }
  });
}
