// Início do Vard: o cabeçalho e, abaixo dele, o login ou as telas (Carteira,
// Extrato, Simulador, Metas e Perfil, trocadas pela barra de baixo e pelo endereço #/inicio…),
// conforme a sessão do Firebase (a mesma do app antigo: quem entrou num já
// está dentro no outro). Gravações só por js/dados/gravacao.js (backup antes).
import { estado } from './ui/estado.js';
import { aoMudarSessao, sair, dadosDaConta, acessoUsado, gravando } from './firebase.js';
import { carregarDados, carregarDoAparelho } from './dados/repositorio.js';
import { montarCabecalho, definirNome, definirAvatar } from './telas/cabecalho.js';
import { telaLogin } from './telas/login.js';
import { montarExtrato, vendoEntradas } from './telas/extrato.js';
import { montarInicio, montarContas } from './telas/painel.js';
import { montarSalario } from './telas/salario.js';
import { montarMetas } from './telas/metas.js';
import { montarAnalise } from './telas/analise.js';
import { montarRitmo } from './telas/ritmo.js';
import { montarCartoes } from './telas/cartoes.js';
import { montarCalendario } from './telas/calendario.js';
import { montarInvestimentos } from './telas/investimentos.js';
import { debitosAutomaticos } from './motor/cartoes.js';
import { gravarMudancas, reenviarPendentes } from './dados/gravacao.js';
import { temPendentes, entregue, insistir, quantasPedidas } from './dados/fila.js';
import { aplicarPreferencias, eraDeOutraConta, lembrar } from './dados/preferencias.js';
import { iaLigada, verCota } from './dados/ia.js';
import { limparCopias } from './dados/copia.js';
import { esquecerConversas } from './dados/conversas.js';
import { ligarTaxas } from './dados/taxas.js';
import { abrirBusca } from './telas/busca.js';
import { montarCategorias } from './telas/categorias.js';
import { montarAssinaturas } from './telas/assinaturas.js';
import { montarDocumentos } from './telas/documentos.js';
import { montarPotes } from './telas/potes.js';
import { montarViagem } from './telas/viagem.js';
import { montarRateio } from './telas/rateio.js';
import { montarCasa } from './telas/casa.js';
import { montarBackup } from './telas/backup.js';
import { montarConquistas } from './telas/conquistas.js';
import { montarImportar } from './telas/importar.js';
import { montarSobre } from './telas/sobre.js';
import { montarComunidade } from './telas/comunidade.js';
import { montarLegal, pedirAceite } from './telas/legais.js';
import { aceitou, guardarAceite, reenviarAceite, ficouParaDepois } from './dados/aceite.js';
import { abrirPesquisa, convitePesquisa } from './telas/pesquisa.js';
import { conviteUso } from './telas/uso.js';
import { contar, sintonizarUso, responderUso } from './dados/uso.js';
import { abrirRecado } from './telas/recados.js';
import { recusarPesquisa } from './dados/pesquisa.js';
import { pausarNumero } from './dados/numero.js';
import { montarNotificacoes, buscarChegadas, avisoChegadas, abrirChegadas, quantasChegaram } from './telas/chegadas.js';
import { numeroNoIcone } from './telas/vencendo.js';
import { montarConfiguracoes } from './telas/configuracoes.js';
import { abrirLancamento } from './telas/lancamento.js';
import { ligarDeslizar } from './ui/deslizar.js';
import { trocarTela } from './ui/trocar-tela.js';
import { ligarCalculadora } from './ui/calculadora.js';
import { ligarMascara, ligarTexto } from './ui/campos.js';
import { ligarOpcoes } from './ui/opcoes.js';
import { abrirAssistente } from './telas/assistente.js';
import { enderecoAntigo, telaMudou } from './telas/mudou.js';
import { montarPerfil } from './telas/perfil.js';
import { icone } from './ui/icones.js';
import { logo, logotipo } from './ui/marca.js';
import { abrirFolha, fecharFolha, folhaAberta } from './ui/folha.js';
import { topoFolha } from './ui/campos.js';
import { aplicarOcultos } from './ui/valores.js';
import { html, montar, avisar, seguro } from './ui/dom.js';
import { esqueleto } from './ui/esqueleto.js';
import { aplicarTema } from './ui/tema.js';
import { ligarBarras } from './ui/barras.js';
import { ligarBloqueio, esquecerBloqueio, recriarPin } from './ui/bloqueio.js';
import { travarZoom } from './ui/app-nativo.js';
import { ligarVoltarDoAndroid } from './ui/voltar-android.js';
import { abrirEntrada, marcarApresentar, faltaApresentar } from './telas/entrada.js';
import { conviteInstalar, dispensarInstalar, abrirInstalar } from './telas/instalar.js';
import { paginaPronta, fimDaAbertura, surgir } from './ui/abertura.js';
import { preCarregarCartoes } from './ui/cartao-visual.js';
import { preCarregarLogos } from './dados/bancos.js';
import { ligarAtualizacao, telaPronta, emUso } from './ui/atualizacao.js';
import { instalado, ehAndroid } from './ui/aparelho.js';
import { ligarRede } from './ui/rede.js';

aplicarTema();
preCarregarLogos();
aplicarOcultos();
travarZoom();
ligarVoltarDoAndroid();
if (!enderecoAntigo()) ligarBloqueio({ sair });
ligarBarras();
ligarCalculadora();
ligarMascara();
ligarTexto();
// sem dados na tela a pessoa está entrando na conta: não recarrega no meio
ligarAtualizacao(() => gravando() || temPendentes() || !dadosAtuais);
ligarOpcoes();
const app = document.getElementById('app');
montarCabecalho(app);
app.addEventListener('valores-ocultos', () => mostrarTela());
const norte = document.getElementById('norte');

const carregando = () => montar(norte, html`<div class="extrato">${esqueleto('Carregando seus lançamentos', 5)}</div>`);

function falha(erro) {
  console.error('Norte: falha ao carregar dados', erro);
  montar(norte, html`<div class="norte-carregando">
    <h2>Não foi possível carregar seus dados</h2>
    <p class="suave">${navigator.onLine ? 'Confira a conexão. Nada foi alterado.' : 'Neste aparelho, a primeira vez precisa de internet. Depois o Vard abre mesmo sem ela.'}</p>
    <button type="button" class="botao botao--branco" onclick="location.reload()">Tentar de novo</button>
  </div>`);
  addEventListener('online', () => { if (!dadosAtuais) location.reload(); }, { once: true });
}

const TELAS = { inicio: 'Carteira', extrato: 'Extrato', salario: 'Simulador', analise: 'Análise', metas: 'Metas', contas: 'Contas', cartoes: 'Cartões', calendario: 'Calendário', investimentos: 'Mercado financeiro', ritmo: 'Dia a dia', importar: 'Importar', conquistas: 'Conquistas', perfil: 'Perfil', categorias: 'Categorias', assinaturas: 'Assinaturas', documentos: 'Documentos', potes: 'Potes', viagem: 'Viagem', rateio: 'Rateio', casa: 'Casa', backup: 'Backup', comunidade: 'Comunidade', sobre: 'Sobre', termos: 'Termos de Uso', privacidade: 'Política de Privacidade', notificacoes: 'Notificações do banco', ajustes: 'Ajustes' };
/** Na barra: a Carteira (a tela inicial) primeiro; o + fica no meio e o resto entra em "Mais". */
const NA_BARRA = [['inicio', 'carteira'], ['extrato', 'movimentos'], ['salario', 'calculadora']];
const telaDoEndereco = () => { const id = location.hash.replace('#/', '').split('/')[0]; return TELAS[id] ? id : 'inicio'; };
let dadosAtuais = null;

/** Telas que se abrem por "Mais", direto ou pelos Ajustes. */
const DE_MAIS = ['analise', 'calendario', 'contas', 'cartoes', 'metas', 'investimentos', 'importar', 'conquistas', 'ajustes', 'categorias', 'assinaturas', 'documentos', 'potes', 'viagem', 'rateio', 'casa', 'notificacoes', 'backup', 'comunidade', 'sobre', 'termos', 'privacidade'];

/** Só no menu do computador (estilo/computador.css): o que no celular fica em "Mais". */
const NO_LADO = [['analise', 'pizza'], ['calendario', 'calendario'], ['investimentos', 'investir'], ['contas', 'l-landmark'], ['cartoes', 'cartao'], ['assinaturas', 'repetir'], ['documentos', 'documento'], ['metas', 'alvo'], ['potes', 'potes'], ['casa', 'casa'], ['rateio', 'l-hand-coins'], ['viagem', 'mala'], ['importar', 'importar'], ['conquistas', 'medalha'], ['comunidade', 'pessoas']];
/** No computador não há "Mais": o que se abre pelos Ajustes marca os Ajustes. */
const DOS_AJUSTES_NO_PC = ['categorias', 'notificacoes', 'backup', 'sobre', 'termos', 'privacidade'];
/** Telas com lugar no menu do computador: abertas por ele, dispensam a seta de voltar. */
const TEM_NO_LADO = [...NO_LADO.map(([id]) => id), 'ajustes'];
/** "Mais" (só no celular) fica marcado nas telas que se abrem por ele. */
const noComputador = () => matchMedia('(min-width: 1024px)').matches;
const marcaMais = (atual) => DE_MAIS.includes(atual) && !noComputador();
const noMenu = (atual) => (noComputador() && DOS_AJUSTES_NO_PC.includes(atual) ? 'ajustes' : atual);

/** O menu do computador fica inteiro ou só com os ícones; a escolha é deste aparelho (index.html a aplica antes de pintar). */
const fino = () => document.documentElement.classList.contains('lado-fino');
const comoRecolher = () => { const t = fino() ? 'Expandir o menu' : 'Recolher o menu'; return `aria-expanded="${!fino()}" aria-label="${t}" data-dica="${t}"`; };
function recolherMenu(botao) {
  const ficou = document.documentElement.classList.toggle('lado-fino');
  try { localStorage.setItem('norte:lado', ficou ? 'fino' : 'inteiro'); } catch { /* sem armazenamento: vale até fechar */ }
  const t = ficou ? 'Expandir o menu' : 'Recolher o menu';
  botao.setAttribute('aria-expanded', String(!ficou));
  botao.setAttribute('aria-label', t);
  botao.dataset.dica = t;
}

/** Barra fixa: duas abas, o + de lançar no meio (só a bolinha), mais uma aba e "Mais", que guarda o resto. No computador vira o menu do lado, com tudo à mostra. */
function barra(atual) {
  const aba = (ic, nome) => html`<span class="barra-telas__ic">${ic}</span><span class="rot">${nome}</span>`;
  const item = ([id, ic]) => html`<a href="#/${id}" class="barra-telas__item" data-dica="${TELAS[id]}" ${id === atual ? html`aria-current="page"` : ''}>${aba(icone(ic, 25), TELAS[id])}</a>`;
  const doLado = ([id, ic]) => html`<a href="#/${id}" class="barra-telas__item so-pc" data-dica="${TELAS[id]}" ${id === noMenu(atual) ? html`aria-current="page"` : ''}>${aba(icone(ic, 22), TELAS[id])}</a>`;
  return html`<nav class="barra-telas" aria-label="Telas">
    <a class="lado__marca so-pc" href="#/inicio" aria-label="Vard, ir para a Carteira">${logotipo(26)}<span class="lado__v">${logo(26)}</span></a>
    <button type="button" class="lado__recolher so-pc" data-recolher ${seguro(comoRecolher())}>${icone('voltar', 16)}</button>
    <div class="lado__novo so-pc"><button type="button" class="botao botao--branco" data-dica="Lançar" data-novo-global>${icone('mais', 18)}<span class="rot">Lançar</span></button></div>
    ${NA_BARRA.slice(0, 2).map(item)}
    <button type="button" class="barra-telas__novo" data-novo-global aria-label="Novo lançamento">${icone('mais', 26)}</button>
    ${NA_BARRA.slice(2).map(item)}
    ${doLado(NO_LADO[0])}
    <button type="button" class="barra-telas__item" data-mais data-dica="Mais" aria-haspopup="dialog" ${marcaMais(atual) ? html`aria-current="page"` : ''}>${aba(icone('grade', 25), 'Mais')}</button>
    <i class="lado__fio so-pc" aria-hidden="true"></i>
    ${NO_LADO.slice(1).map(doLado)}
    <i class="lado__fio lado__fio--fim so-pc" aria-hidden="true"></i>
    <button type="button" class="barra-telas__item so-pc" data-dica="Assistente" data-assistente>${aba(icone('conversa', 22), 'Assistente')}</button>
    ${doLado(['ajustes', 'ajustes'])}</nav>`;
}

/** O que não cabe na barra. O que é do app fica em Ajustes; o que é da pessoa, no Perfil. */
function abrirMais() {
  contar('tela.mais');
  // no computador, o que já está no menu do lado não se repete aqui (estilo/barras.css)
  const noLado = (ir) => (NO_LADO.some(([x]) => x === ir) || ir === 'ajustes' ? ' mais__item--no-lado' : '');
  const tile = (ir, ic, nome) => html`<button type="button" class="mais__item${noLado(ir)}" data-ir="${ir}"><span class="mais__ic" aria-hidden="true">${icone(ic, 20)}</span><span>${nome}</span></button>`;
  const grupo = (nome, itens) => html`<section class="mais__grupo${itens.every(([ir]) => noLado(ir)) ? ' mais__grupo--no-lado' : ''}"><h3>${nome}</h3><div class="mais">${itens.map((x) => tile(...x))}</div></section>`;
  const folha = abrirFolha(html`${topoFolha('Mais')}
    ${grupo('Planejar', [['calendario', 'calendario', 'Calendário'], ['metas', 'alvo', 'Metas'], ['potes', 'potes', 'Potes']])}
    ${grupo('Acompanhar', [['analise', 'pizza', 'Análise'], ['investimentos', 'investir', 'Mercado financeiro'], ['importar', 'importar', 'Importar']])}
    ${grupo('Organizar', [['contas', 'l-landmark', 'Contas'], ['cartoes', 'cartao', 'Cartões'], ['assinaturas', 'repetir', 'Assinaturas'], ['documentos', 'documento', 'Documentos']])}
    ${grupo('Com outras pessoas', [['casa', 'casa', 'Casa'], ['rateio', 'l-hand-coins', 'Rateio'], ['viagem', 'mala', 'Viagem']])}
    ${grupo('Extras', [['conquistas', 'medalha', 'Conquistas'], ['comunidade', 'pessoas', 'Comunidade']])}
    <div class="mais mais--fim">${tile('ajustes', 'ajustes', 'Ajustes')}<button type="button" class="mais__item mais__ia" data-assistente-mais><span class="mais__ia-ic" aria-hidden="true">${icone('conversa', 22)}</span><span>Assistente</span></button></div>`, {
    rotulo: 'Mais',
    aoClicar: (e) => {
      const b = e.target.closest('.mais__item');
      if (!b) return;
      if (b.hasAttribute('data-assistente-mais')) { contar('tela.assistente'); conversar({ sobre: true }); return; }
      fecharFolha(true); // indo para outra tela, a janela sai na hora: esmaecendo, ficava por cima dela
      location.hash = `#/${b.dataset.ir}`;
    },
  });
}

/** Põe, atualiza ou tira só o aviso do banco: refazer a Carteira inteira por ele piscava a tela na abertura. */
function porAviso(caixa, { aVista = false } = {}) {
  const velho = caixa.querySelector(':scope > .cheg-aviso');
  const aviso = avisoChegadas(dadosAtuais);
  const altura = () => caixa.getBoundingClientRect().height;
  const raiz = document.documentElement;
  raiz.style.overflowAnchor = 'none'; // onde o navegador já compensa sozinho, não compensar duas vezes
  requestAnimationFrame(() => requestAnimationFrame(() => { raiz.style.overflowAnchor = ''; }));
  const antes = aVista ? altura() : 0;
  if (velho && aviso) {
    const novo = document.createElement('template');
    novo.innerHTML = aviso.__html;
    for (const s of ['b', '.cheg-aviso__n']) velho.querySelector(s).textContent = novo.content.querySelector(s).textContent;
  } else if (velho) velho.remove();
  else if (aviso) caixa.insertAdjacentHTML('afterbegin', aviso.__html);
  const andou = aVista ? altura() - antes : 0;
  if (!andou) return;
  // rolada, a tela fica onde está; no alto, o que está embaixo desliza até o lugar novo
  if (scrollY > 0) { scrollBy(0, andou); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of caixa.children) if (!el.matches('.cheg-aviso')) el.animate([{ transform: `translateY(${-andou}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .7, .3, 1)' });
}

// o mês folheado no Calendário é só dele: ao sair, as outras telas voltam ao que mostravam
let mesAntesDoCalendario = null;
function guardarMes(tela) {
  if (tela === 'calendario') mesAntesDoCalendario ||= { ano: estado.ano, mes: estado.mes };
  else if (mesAntesDoCalendario) { Object.assign(estado, mesAntesDoCalendario); mesAntesDoCalendario = null; }
}

let telaContada = '';
function mostrarTela() {
  if (!dadosAtuais) return;
  const atual = telaDoEndereco();
  guardarMes(atual);
  sintonizarUso(dadosAtuais);
  if (atual !== telaContada) { telaContada = atual; contar(`tela.${atual}`); }
  const caixa = document.createElement('div');
  const antiga = norte.querySelector(':scope > .barra-telas');
  if (antiga) { [...norte.children].forEach((el) => { if (el !== antiga) el.remove(); }); antiga.before(caixa); } else norte.replaceChildren(caixa);
  if (atual === 'extrato') montarExtrato(caixa, dadosAtuais);
  else if (atual === 'salario') montarSalario(caixa, dadosAtuais);
  else if (atual === 'metas') montarMetas(caixa, dadosAtuais);
  else if (atual === 'calendario') montarCalendario(caixa, dadosAtuais);
  else if (atual === 'investimentos') montarInvestimentos(caixa, dadosAtuais);
  else if (atual === 'ritmo') montarRitmo(caixa, dadosAtuais);
  else if (atual === 'analise') {
    const mesAtual = location.hash === '#/analise/mes', frente = location.hash === '#/analise/frente';
    if (mesAtual || frente) history.replaceState(history.state, '', '#/analise');
    montarAnalise(caixa, dadosAtuais, { mesAtual, frente });
  }
  else if (atual === 'cartoes') montarCartoes(caixa, dadosAtuais);
  else if (atual === 'contas') montarContas(caixa, dadosAtuais);
  else if (atual === 'categorias') montarCategorias(caixa, dadosAtuais);
  else if (atual === 'assinaturas') montarAssinaturas(caixa, dadosAtuais);
  else if (atual === 'documentos') montarDocumentos(caixa, dadosAtuais);
  else if (atual === 'potes') montarPotes(caixa, dadosAtuais);
  else if (atual === 'viagem') montarViagem(caixa, dadosAtuais);
  else if (atual === 'rateio') montarRateio(caixa, dadosAtuais);
  else if (atual === 'casa') montarCasa(caixa, dadosAtuais);
  else if (atual === 'backup') montarBackup(caixa, dadosAtuais);
  else if (atual === 'importar') montarImportar(caixa, dadosAtuais);
  else if (atual === 'conquistas') montarConquistas(caixa, dadosAtuais);
  else if (atual === 'notificacoes' && !ehAndroid()) montarNotificacoes(caixa, dadosAtuais);
  else if (atual === 'notificacoes') montarConfiguracoes(caixa, dadosAtuais, { sair }); // ler o aviso do banco é só do iPhone
  else if (atual === 'comunidade') montarComunidade(caixa);
  else if (atual === 'sobre') montarSobre(caixa);
  else if (atual === 'termos' || atual === 'privacidade') montarLegal(caixa, atual, dadosAtuais);
  else if (atual === 'ajustes') montarConfiguracoes(caixa, dadosAtuais, { sair });
  else if (atual === 'perfil') {
    const guia = location.hash === '#/perfil/guia';
    if (guia) history.replaceState(history.state, '', '#/perfil');
    montarPerfil(caixa, dadosAtuais, { abrirGuia: guia, aoMudar: atualizarBarra });
  } else {
    montarInicio(caixa, dadosAtuais, { irParaExtrato: () => { location.hash = '#/extrato'; } });
    porAviso(caixa);
    numeroNoIcone(dadosAtuais, quantasChegaram(dadosAtuais));
    // um aviso por vez: as notificações do banco, depois pôr na tela inicial, depois a pesquisa
    const convite = !caixa.querySelector(':scope > .cheg-aviso') && (conviteInstalar(dadosAtuais) || convitePesquisa(dadosAtuais) || conviteUso(dadosAtuais));
    if (convite) caixa.insertAdjacentHTML('afterbegin', convite.__html);
  }
  // as abas da barra só têm a seta quando foram abertas de dentro de outra tela
  if (!NA_BARRA.some(([x]) => x === atual) || (history.state?.de && atual !== 'inicio')) {
    caixa.insertAdjacentHTML('afterbegin', `<div class="voltar-tela${!history.state?.de && TEM_NO_LADO.includes(atual) ? ' voltar-tela--no-lado' : ''}"><button type="button" class="voltar-tela__b" data-voltar-tela aria-label="Voltar">${icone('voltar', 20).__html}</button></div>`);
  }
  if (antiga) marcarAba(antiga, atual);
  else norte.insertAdjacentHTML('beforeend', barra(atual).__html);
  document.body.classList.add('com-barra');
  scrollTo(0, 0);
}
/** Refaz a tela no mesmo ponto da rolagem. */
const refazerTela = () => { const y = scrollY; mostrarTela(); scrollTo(0, y); };
// o Firebase recebe por trás (dados/fila.js); aqui só chega o que deu errado
addEventListener('vard:nao-salvou', () => {
  avisar('Não foi possível salvar a última mudança. Ela foi desfeita; confira a conexão e tente de novo.', 'erro');
  if (!folhaAberta()) refazerTela();
});
/** O que o banco avisou enquanto o app estava fechado. */
async function conferirChegadas() {
  if (!dadosAtuais || document.hidden) return;
  const mudou = await buscarChegadas(dadosAtuais);
  // com uma janela aberta o aviso espera a próxima vez que a Carteira aparecer
  const caixa = norte.querySelector('.inicio-raiz')?.parentElement;
  if (mudou && caixa && telaDoEndereco() === 'inicio' && !folhaAberta()) porAviso(caixa, { aVista: true });
}
document.addEventListener('visibilitychange', conferirChegadas);
/** Redesenha a tela quando o assistente salva algo, sem fechar a conversa. */
const conversar = (opcoes) => abrirAssistente(dadosAtuais, { ...opcoes, aoMudar: () => { const y = scrollY; mostrarTela(); scrollTo(0, y); } });
// O caminho andado dentro do app: cada tela aberta tem um número no histórico.
// Voltar e avançar (botão ou dedo) só passam pelo que já foi aberto.
history.scrollRestoration = 'manual';
let pos = history.state?.i ?? 0;
let ultima = pos;
history.replaceState({ ...history.state, i: pos }, '');
/** O toque que está trocando de tela foi na barra? (então não há "de onde veio") */
let pelaBarra = false;
/** Para que lado a tela sai quando a troca vem do menu (ui/trocar-tela.js). */
let ladoDoMenu = 1;
const caixaDaTela = () => norte.querySelector(':scope > div:not(.barra-telas):not(.previa)');
/** Como cada tela ficou ao sair dela, para a prévia do gesto e a volta no mesmo ponto. */
const fotos = new Map();
function fotografar() {
  const caixa = norte.querySelector(':scope > div:not(.barra-telas):not(.previa)');
  if (!caixa || !dadosAtuais) return;
  const no = caixa.cloneNode(true);
  no.querySelectorAll('.arrastando').forEach((el) => { el.classList.remove('arrastando'); el.style.transform = el.style.transition = ''; });
  fotos.set(pos, { no, y: scrollY });
}
/** Acerta a posição depois de trocar o endereço. Devolve true se foi voltar/avançar. */
function registrar() {
  const i = history.state?.i;
  if (i !== undefined) { pelaBarra = false; pos = i; ultima = Math.max(ultima, pos); return true; }
  pos += 1;
  ultima = pos;
  history.replaceState({ i: pos, de: !pelaBarra }, '');
  pelaBarra = false;
  for (const k of fotos.keys()) if (k >= pos) fotos.delete(k);
  return false;
}
function voltar() {
  if (pos > 0) history.back();
  else location.hash = '#/inicio';
}
const tirarPrevia = ligarDeslizar(norte, {
  previa: (lado) => {
    const alvo = pos + lado;
    // app aberto direto numa tela de dentro: não há passo anterior, e voltar leva à Carteira
    if (dadosAtuais && alvo < 0 && telaDoEndereco() !== 'inicio') return { no: document.createElement('div'), y: 0 };
    if (!dadosAtuais || alvo < 0 || alvo > ultima) return null;
    // sem foto (o app foi recarregado), a prévia vem em branco
    return fotos.get(alvo) || { no: document.createElement('div'), y: 0 };
  },
  ir: (lado) => (lado < 0 ? voltar() : history.go(lado)),
});
/** Move o destaque sem refazer a barra (refazer piscava o vidro e parecia atraso). */
function marcarAba(nav, atual) {
  for (const el of nav.querySelectorAll('.barra-telas__item:not([data-assistente])')) {
    if (el.hasAttribute('data-mais') ? marcaMais(atual) : el.getAttribute('href').slice(2) === noMenu(atual)) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  }
}
/** A saudação e a foto da barra acompanham a troca feita no Perfil. */
function atualizarBarra() {
  definirNome(app, dadosAtuais.perfil?.nome || dadosAtuais.conta?.nome);
  definirAvatar(app, dadosAtuais);
}
norte.addEventListener('click', (e) => {
  const recolher = e.target.closest('[data-recolher]');
  if (recolher) { recolherMenu(recolher); return; }
  // no computador a conversa ocupa o meio da tela e o menu segue à mão: um clique nele sai da conversa
  if (e.target.closest('.barra-telas a') && folhaAberta()) fecharFolha(true);
  if (e.target.closest('[data-assistente]')) { if (!document.querySelector('.folha--conversa')) { contar('tela.assistente'); conversar(); } return; }
  if (e.target.closest('[data-chegadas]')) { abrirChegadas(dadosAtuais, { aoMudar: refazerTela }); return; }
  if (e.target.closest('[data-apresentar]')) { abrirEntrada({ rever: true }); return; }
  if (e.target.closest('[data-instalar-nao]')) { dispensarInstalar(); refazerTela(); return; }
  if (e.target.closest('[data-instalar-nunca]')) { dispensarInstalar(true); refazerTela(); return; }
  if (e.target.closest('[data-instalar]')) { abrirInstalar({ aoInstalar: () => { dispensarInstalar(true); refazerTela(); } }); return; }
  const uso = e.target.closest('[data-uso]');
  if (uso) { responderUso(dadosAtuais, uso.dataset.uso === 'sim').then(refazerTela).catch((erro) => { console.error('Vard: uso', erro); avisar('Não foi possível salvar. Nada foi alterado.', 'erro'); }); return; }
  if (e.target.closest('[data-pesquisa-nao]')) { recusarPesquisa(dadosAtuais); refazerTela(); return; }
  if (e.target.closest('[data-recado]')) { abrirRecado(); return; }
  if (e.target.closest('[data-pesquisa]')) { abrirPesquisa(dadosAtuais, { aoMudar: refazerTela }); return; }
  if (e.target.closest('.barra-telas [data-mais]')) abrirMais();
  if (e.target.closest('[data-voltar-tela]')) voltar();
  if (e.target.closest('[data-novo-global]')) {
    const entrada = e.target.closest('[data-entrada]') || (telaDoEndereco() === 'extrato' && vendoEntradas());
    abrirLancamento(dadosAtuais, { modo: entrada ? 'entrada' : 'saida', aoSalvar: () => { const y = scrollY; mostrarTela(); scrollTo(0, y); } });
  }
});
addEventListener('hashchange', () => {
  // o aviso é da tela onde apareceu; o que acabou de nascer (salvou e saiu) fica
  for (const a of document.querySelectorAll('#avisos .aviso')) if (Date.now() - Number(a.dataset.em) > 700) a.remove();
  fotografar();
  const peloMenu = pelaBarra && !noComputador() ? ladoDoMenu : 0;
  const jaAberta = registrar();
  const ir = () => {
    mostrarTela();
    tirarPrevia();
    if (jaAberta) scrollTo(0, fotos.get(pos)?.y || 0);
  };
  if (peloMenu) trocarTela(caixaDaTela(), peloMenu, ir, caixaDaTela); else ir();
});
// o destaque muda no instante do toque, antes de a tela ser montada
norte.addEventListener('click', (e) => {
  const a = e.target.closest('.barra-telas a');
  if (!a) return;
  pelaBarra = a.getAttribute('href') !== location.hash;
  const itens = [...a.parentElement.querySelectorAll('.barra-telas__item')];
  ladoDoMenu = itens.indexOf(a) < itens.findIndex((x) => x.getAttribute('aria-current')) ? -1 : 1;
  marcarAba(a.parentElement, a.getAttribute('href').slice(2));
});
// o Safari do iPhone só mostra o botão afundando se houver um ouvinte de toque
document.addEventListener('touchstart', () => {}, { passive: true });

const semDados = (d) => !d.existe && !d.brutos.despesas.size && !d.brutos.contas.length;

/** Faturas com débito automático que venceram saem da conta ao abrir o app. */
async function debitar(dados) {
  try {
    const docs = debitosAutomaticos(dados.lancamentos, dados.brutos.despesas, dados.cartoes);
    if (!docs.length) return;
    await gravarMudancas(dados, { docs });
    avisar('Fatura em débito automático paga.', 'sucesso');
    if (dadosAtuais === dados) refazerTela();
  } catch (e) {
    console.warn('Norte: débito automático', e);
  }
}

addEventListener('vard:preferencia', (e) => { if (dadosAtuais) lembrar(dadosAtuais, e.detail); });
app.addEventListener('click', (e) => {
  if (!e.target.closest('[data-buscar]') || !dadosAtuais) return;
  contar('tela.busca');
  abrirBusca(dadosAtuais, {
    irParaExtrato: () => {
      if (telaDoEndereco() !== 'extrato') { fotografar(); history.pushState(null, '', '#/extrato'); registrar(); }
      mostrarTela();
    },
  });
});
/** Passou pelo login agora (e não voltou com a conta já aberta). */
let veioDoLogin = false;
const DEMOROU = 4000; // sem resposta até aqui, abre com o que está no aparelho
const atualizarRede = ligarRede(app, () => dadosAtuais);

/** Põe os dados na tela pela primeira vez. */
function mostrarDados(dados) {
  dadosAtuais = dados;
  reenviarPendentes(dados);
  if (eraDeOutraConta(dados)) esquecerBloqueio(); // o PIN de quem usava antes não vale para esta conta
  aplicarPreferencias(dados, { entrou: veioDoLogin });
  // sem nome cadastrado, não usa o começo do e-mail como nome
  definirNome(app, dados.perfil?.nome || dados.conta?.nome);
  definirAvatar(app, dados);
  atualizarRede();
  // conta nova: primeiro a apresentação (dá para pular); depois o passo a passo
  const nova = veioDoLogin && semDados(dados);
  if (nova) marcarApresentar(dados.uid);
  const apresentar = faltaApresentar(dados.uid);
  if (apresentar) history.replaceState(history.state, '', '#/inicio');
  veioDoLogin = false;
  // a conta nova nasceu na tela que mostra os termos; quem já tinha conta é perguntado depois
  if (nova && !aceitou(dados)) guardarAceite(dados);
  mostrarTela();
  if (apresentar) abrirEntrada({ rever: true, contaNova: true, aoCriar: () => { if (!dadosAtuais) return; history.replaceState(history.state, '', '#/perfil/guia'); mostrarTela(); } });
  if (!document.querySelector('.abertura, .abertura-inicial')) surgir(200); // demorou e o "Carregando" estava à vista
  paginaPronta();
  telaPronta();
  // o iPhone e o Android podem limpar a memória de quem fica tempo sem abrir: pede para não
  if (instalado()) navigator.storage?.persist?.().catch(() => {});
}

const perguntarAceite = (dados) => { reenviarAceite(dados); if (dadosAtuais === dados && !aceitou(dados) && !ficouParaDepois(dados.uid) && !folhaAberta()) pedirAceite(dados); };

/** O que pode redesenhar a tela espera a abertura terminar. */
async function depoisDeAbrir(dados) {
  const daCopia = dados.doAparelho;
  await fimDaAbertura();
  if (!daCopia) perguntarAceite(dados);
  if (dadosAtuais === dados && !folhaAberta()) recriarPin(); // com outra janela aberta, fica para a próxima vez
  ligarTaxas();
  // com a tela já pronta e o aparelho à toa, as artes dos cartões ficam na memória
  setTimeout(preCarregarCartoes, 2500);
  if (daCopia) return; // pagar fatura com dados de antes poderia desfazer o que outro aparelho fez
  await debitar(dados);
  conferirChegadas();
}

const lembrarAcesso = (usuario, { conta }) => { acessoUsado(usuario).then((usado) => { conta.usado = usado; }); };

/** A tela de entrar. A apresentação só abre se a pessoa pedir. */
function porta() {
  const mudar = telaLogin(norte, { aoApresentar: () => abrirEntrada({ aoCriar: () => {}, aoEntrar: () => mudar('entrar', false) }) });
}

let saiu = false;
let abrindo = null;
/** Sem internet (ou com ela lenta demais): abre com a cópia deste aparelho. */
const abrirDoAparelho = () => (abrindo ||= (async () => {
  if (enderecoAntigo()) return;
  const dados = await carregarDoAparelho();
  if (!dados || dadosAtuais || saiu) return;
  mostrarDados(dados);
  depoisDeAbrir(dados);
})().catch((e) => console.warn('Vard: abrir do aparelho', e)).finally(() => { abrindo = null; }));

let sincronizando = null;
/** Aberto com a cópia: envia o que foi feito, busca o que mudou e acerta a tela sem atrapalhar quem está usando. */
const sincronizar = (usuario) => (sincronizando ||= (async () => {
  const dados = dadosAtuais;
  const retrato = (d) => JSON.stringify([d.brutos.raiz, [...d.brutos.despesas].sort(([a], [b]) => (a < b ? -1 : 1)), d.brutos.contas, d.brutos.categorias]);
  for (;;) {
    await entregue();
    const pedidas = quantasPedidas();
    const novos = await insistir(() => carregarDados(usuario.uid, dadosDaConta(usuario)));
    dados.doAparelho = 0;
    atualizarRede();
    await fimDaAbertura();
    while (dadosAtuais === dados && quantasPedidas() === pedidas && emUso()) await new Promise((ok) => { setTimeout(ok, 1000); });
    if (dadosAtuais !== dados) return;
    if (quantasPedidas() !== pedidas) continue; // mudou algo enquanto lia: lê de novo
    const mudou = retrato(novos) !== retrato(dados);
    // no mesmo objeto: o que já está aberto segue valendo
    Object.assign(dados, novos);
    aplicarPreferencias(dados);
    lembrarAcesso(usuario, dados);
    if (mudou) { atualizarBarra(); refazerTela(); }
    break;
  }
  perguntarAceite(dados);
  await debitar(dados);
  conferirChegadas();
})().catch((e) => console.warn('Vard: acertar com o Firebase', e)).finally(() => { sincronizando = null; }));

carregando();
setTimeout(abrirDoAparelho, navigator.onLine ? DEMOROU : 0);
aoMudarSessao(async (usuario) => {
  if (enderecoAntigo()) { telaMudou(norte); paginaPronta(); return; }
  saiu = !usuario;
  if (!usuario) { veioDoLogin = true; dadosAtuais = null; limparCopias(); esquecerConversas(); esquecerBloqueio(); pausarNumero(); definirNome(app, ''); definirAvatar(app, null); atualizarRede(); document.body.classList.remove('com-barra'); porta(); paginaPronta(); return; }
  if (dadosAtuais && dadosAtuais.uid !== usuario.uid) dadosAtuais = null;
  if (iaLigada()) verCota().catch(() => { /* sem o medidor, a IA segue */ }); // entra na divisão da cota de hoje
  if (dadosAtuais?.doAparelho) { sincronizar(usuario); return; }
  carregando();
  try {
    const dados = await carregarDados(usuario.uid, dadosDaConta(usuario));
    if (dadosAtuais) { sincronizar(usuario); return; } // a cópia abriu enquanto isso
    lembrarAcesso(usuario, dados);
    mostrarDados(dados);
    await depoisDeAbrir(dados);
  } catch (e) {
    if (!dadosAtuais) await abrirDoAparelho();
    if (dadosAtuais) { sincronizar(usuario); return; }
    falha(e); paginaPronta();
  }
});
