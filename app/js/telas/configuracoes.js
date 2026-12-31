// Ajustes (abre por "Mais"; no computador, pelo menu do lado): o que é do app e da
// conta. O que é da pessoa (nome, foto, trabalho) fica no Perfil, no alto da tela.
import { escolheu } from '../ui/escolha.js';
import { diasDeAviso, numeroNoIcone, ANTECEDENCIA } from './vencendo.js';
import { html, montar, avisar } from '../ui/dom.js';
import { faltaInternet } from '../ui/rede.js';
import { icone } from '../ui/icones.js';
import { logo } from '../ui/marca.js';
import { faltaInstalar, ehAndroid } from '../ui/aparelho.js';
import { preferenciaTema, escolherTema } from '../ui/tema.js';
import { nomeMesCurto } from '../motor/datas.js';
import { TONS } from '../motor/assistente.js';
import { tomAtual, escolherTom } from '../ui/tom.js';
import { estadoDoAtalho, consultarAtalho } from './chegadas.js';
import { iaLigada, ligarIA, quantoResta, aoMudarCota, verCota, horaDaVirada } from '../dados/ia.js';
import { semInternet } from '../ui/rede.js';
import { quantasAprendidas, esquecerTudo } from '../dados/memoria.js';
import * as pin from '../dados/pin.js';
import { participa } from '../dados/pesquisa.js';
import { usoAceito, responderUso } from '../dados/uso.js';
import { pedirPinNovo, confirmarPin, confirmarRosto } from '../ui/bloqueio.js';
import { abrirApagarConta } from './apagar-conta.js';
import { procurarVersao, recarregar, temAtualizacao } from '../ui/atualizacao.js';

const TEMAS = [['claro', 'Claro'], ['escuro', 'Escuro'], ['sistema', 'Do aparelho']];

const linha = (href, ic, nome, lado = '') => html`<a class="conf__linha" href="${href}">${ic}<span>${nome}</span>${lado}${icone('seta', 16)}</a>`;

const ATALHO = { conectado: 'Conectado', falta: 'Falta conectar', desligado: 'Desligado' };

/** "24 dez, 01:18", no horário do aparelho. */
const dataDaVersao = (t) => {
  const d = new Date(t);
  return `${d.getDate()} ${nomeMesCurto(d.getMonth())}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};

/** Quantas perguntas o app já aprendeu com a IA, neste aparelho. */
const aprendidas = () => {
  const n = quantasAprendidas();
  return n ? html`<p class="conf__aprendeu"><span>Com a IA, o app já aprendeu ${n} ${n === 1 ? 'pergunta sua e responde' : 'perguntas suas e responde'} sozinho. Fica só neste aparelho.</span><button type="button" data-esquecer>Esquecer</button></p>` : '';
};

/** O que abre o app (rosto ou digital, PIN, os dois ou nada) e o PIN, que também confirma ações importantes. */
/** Quanto da IA ainda resta hoje, de 100% a 0%. */
const medidor = (c, falhou) => (c ? html`<p class="conf__cota-n"><span>IA de hoje</span><b>${c.resta ? `Restam ${c.resta}%` : 'Acabou'}</b></p>
    <div class="conf__cota-barra" role="img" aria-label="Restam ${c.resta}%"><i style="--p:${c.resta}%"></i></div>
    <p class="suave pequeno">${!c.geral ? `A cota de todos acabou antes da sua parte. Volta às ${horaDaVirada()}.`
    : `${c.geral <= 10 && c.resta ? 'A cota de todos está quase no fim. ' : ''}É a sua parte do dia, igual à das outras pessoas, e volta a 100% às ${horaDaVirada()}. Conta o assistente e o lançamento falado. O número é uma estimativa.`}</p>`
  : html`<p class="suave pequeno">${falhou ? 'Não deu para ver agora quanto resta da IA de hoje.' : 'Vendo quanto resta da IA de hoje…'}</p>`);

const seguranca = (biometria) => {
  const nome = pin.nomeDaBiometria();
  return html`${biometria ? html`<label class="interruptor conf__ia"><span><b>Abrir com ${nome}</b><small>Bloqueia a tela do app. Funciona com ou sem PIN.</small></span><input type="checkbox" data-biometria ${pin.usaBiometria() ? 'checked' : ''}><i></i></label>` : ''}
    <label class="interruptor conf__ia"><span><b>Pedir PIN para abrir</b><small>Bloqueia a tela do app com um PIN de ${pin.TAMANHO} números.</small></span><input type="checkbox" data-pin ${pin.pinAbre() ? 'checked' : ''}><i></i></label>
    <div class="conf__grupo"><button type="button" class="conf__linha" data-trocar-pin>${icone('cadeado', 20)}<span>${pin.temPin() ? 'Trocar o PIN' : 'Criar um PIN'}</span>${icone('seta', 16)}</button></div>`;
};

export function montarConfiguracoes(caixa, dados, { sair }) {
  const raiz = document.createElement('div');
  caixa.replaceChildren(raiz);
  montar(raiz, html`
  <section class="inicio conf">
    <header class="extrato__topo"><h1 class="extrato__titulo">Ajustes</h1></header>
    <div class="col"><div class="conf__grupo">
      ${linha('#/categorias', icone('etiqueta', 20), 'Categorias')}
      ${ehAndroid() ? '' : linha('#/notificacoes', icone('sino', 20), 'Notificações do banco', html`<small class="conf__lado" data-atalho="${estadoDoAtalho(dados)}">${ATALHO[estadoDoAtalho(dados)]}</small>`)}
      ${linha('#/backup', icone('documento', 20), 'Backup')}
      ${linha('#/comunidade', icone('pessoa', 20), 'Comunidade')}
      <button type="button" class="conf__linha" data-recado>${icone('alerta', 20)}<span>Problema ou sugestão</span>${icone('seta', 16)}</button>
      ${linha('#/sobre', logo(18), 'Sobre o Vard')}
      <button type="button" class="conf__linha" data-apresentar>${icone('bussola', 20)}<span>Rever a apresentação</span>${icone('seta', 16)}</button>
      ${faltaInstalar() ? html`<button type="button" class="conf__linha" data-instalar>${icone('aparelho', 20)}<span>Pôr na tela inicial</span>${icone('seta', 16)}</button>` : ''}
      <button type="button" class="conf__linha" data-pesquisa>${icone('conversa', 20)}<span>Pesquisa de público</span><small class="conf__lado">${participa(dados) ? 'Participando' : 'Opcional'}</small>${icone('seta', 16)}</button>
      ${linha('#/termos', icone('documento', 20), 'Termos de Uso')}
      ${linha('#/privacidade', icone('escudo', 20), 'Política de Privacidade')}
    </div>
    <section class="grp"><h2 class="conf__titulo">Aparência</h2>
    <div class="conf__temas" role="radiogroup" aria-label="Aparência">
      ${TEMAS.map(([v, nome]) => html`<button type="button" role="radio" data-tema-pref="${v}" aria-checked="${preferenciaTema() === v}">${nome}</button>`)}
    </div></section>
    <section class="grp"><h2 class="conf__titulo">Segurança</h2>
    <div class="conf__seguranca" data-seguranca>${seguranca(true)}</div></section>
    </div><div class="col col--b"><div class="conf__dir"><section class="grp"><h2 class="conf__titulo">Jeito do assistente falar</h2>
    <div class="conf__temas conf__temas--2" role="radiogroup" aria-label="Jeito do assistente falar">
      ${Object.entries(TONS).map(([v, nome]) => html`<button type="button" role="radio" data-tom="${v}" aria-checked="${tomAtual() === v}">${nome}</button>`)}
    </div>
    <p class="suave pequeno conf__dica">O Sincerão é sério e direto: mostra a realidade sem suavizar.</p>
    <label class="interruptor conf__ia"><span><b>IA no assistente</b><small>Entra sozinha quando o app não sabe responder. Vão a pergunta (e o áudio, se você falar) e um resumo das suas contas para a Cloudflare, sem seu nome nem e-mail. Ela não guarda nem treina com isso.</small></span><input type="checkbox" data-ia ${iaLigada() ? 'checked' : ''}><i></i></label>
    <div class="conf__cota" data-cota aria-live="polite" hidden></div>
    <div data-aprendidas>${aprendidas()}</div></section>
    <section class="grp"><h2 class="conf__titulo">Melhorar o Vard</h2>
    <label class="interruptor conf__ia"><span><b>Contagem de uso anônima</b><small>Só quantas vezes cada tela e botão foi usado. Sem nome, e-mail, valor nem texto.</small></span><input type="checkbox" data-contagem ${usoAceito(dados) ? 'checked' : ''}><i></i></label></section>
    <section class="grp"><h2 class="conf__titulo">Avisar contas a pagar</h2>
    <div class="conf__temas" role="radiogroup" aria-label="Com quanta antecedência avisar">
      ${[[0, 'No dia'], [3, '3 dias antes'], [7, '7 dias antes']].map(([v, nome]) => html`<button type="button" role="radio" data-avisar="${v}" aria-checked="${String(diasDeAviso() === v)}">${nome}</button>`)}
    </div>
    <p class="suave pequeno conf__dica">O aviso fica no alto da Carteira.</p>
    ${navigator.setAppBadge && globalThis.Notification?.permission === 'default' ? html`<button type="button" class="conf__linha" data-numero-contas>${icone('sino', 20)}<span>Mostrar o número no ícone</span>${icone('seta', 16)}</button>` : ''}</section></div>
    <div class="conf__grupo">
      <button type="button" class="conf__linha conf__sair" data-sair>${icone('sair', 20)}<span>Sair da conta</span></button>
      <button type="button" class="conf__linha conf__sair" data-apagar-conta>${icone('lixeira', 20)}<span>Apagar a conta</span></button>
    </div>
    ${temAtualizacao() ? html`<div class="conf__versao"><span data-versao role="status">Vard</span><button type="button" data-procurar>Procurar atualização</button></div>` : ''}</div>
  </section>`);
  consultarAtalho(dados).then(() => {
    const lado = raiz.querySelector('[data-atalho]');
    if (!lado) return; // no Android a linha não existe
    lado.dataset.atalho = estadoDoAtalho(dados);
    lado.textContent = ATALHO[lado.dataset.atalho];
  });
  const versao = raiz.querySelector('[data-versao]');
  const dizer = (r) => { if (r.publicada) versao.textContent = `Versão de ${dataDaVersao(r.publicada)}`; };
  if (versao) procurarVersao().then(dizer);
  const caixaCota = raiz.querySelector('[data-cota]');
  const mostrarCota = (falhou = false) => {
    caixaCota.hidden = !iaLigada();
    montar(caixaCota, medidor(quantoResta(), falhou));
  };
  const buscarCota = () => { mostrarCota(); if (iaLigada()) (semInternet() ? Promise.reject(new Error('rede')) : verCota()).catch(() => { if (!quantoResta()) mostrarCota(true); }); };
  aoMudarCota(caixaCota, () => mostrarCota());
  buscarCota();
  let temBiometria = true; // aparece desde já; só some se o aparelho disser que não tem
  const redesenharSeguranca = () => montar(raiz.querySelector('[data-seguranca]'), seguranca(temBiometria));
  pin.temBiometria().then((tem) => { if (!tem && !pin.usaBiometria()) { temBiometria = false; redesenharSeguranca(); } });
  // o sol e a lua do alto também trocam o tema: a marcação daqui acompanha
  const marcarTema = (p) => raiz.querySelectorAll('[data-tema-pref]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.temaPref === p)));
  const aoTrocarTema = (e) => (raiz.isConnected ? marcarTema(e.detail) : removeEventListener('vard:tema', aoTrocarTema));
  addEventListener('vard:tema', aoTrocarTema);
  raiz.addEventListener('click', async (e) => {
    const av = e.target.closest('[data-avisar]');
    if (av) {
      localStorage.setItem(ANTECEDENCIA, av.dataset.avisar);
      for (const b of raiz.querySelectorAll('[data-avisar]')) b.setAttribute('aria-checked', String(b === av));
      escolheu('avisar');
      numeroNoIcone(dados);
      return;
    }
    const n = e.target.closest('[data-numero-contas]');
    if (n) {
      if (await Notification.requestPermission() === 'granted') { numeroNoIcone(dados); avisar('Pronto. O número aparece quando houver conta para pagar.', 'sucesso'); } else avisar('O aparelho não deixou. Libere as notificações do Vard nos ajustes dele.');
      n.remove();
    }
  });
  raiz.addEventListener('change', async (e) => {
    const chave = e.target;
    if (chave.hasAttribute('data-ia')) { ligarIA(chave.checked); buscarCota(); }
    else if (chave.hasAttribute('data-contagem')) {
      try { await responderUso(dados, chave.checked); avisar(chave.checked ? 'Pronto, obrigado.' : 'Contagem desligada.', 'sucesso'); } catch (erro) { console.error('Vard: uso', erro); chave.checked = !chave.checked; avisar('Não foi possível salvar. Nada foi alterado.', 'erro'); }
    }
    else if (chave.hasAttribute('data-pin')) {
      if (chave.checked) {
        if (pin.temPin() || await pedirPinNovo()) { pin.pedirPinParaAbrir(true); avisar('Pronto. O Vard vai pedir o PIN ao abrir.', 'sucesso'); }
      } else if (await confirmarPin()) { pin.pedirPinParaAbrir(false); avisar('O PIN não é mais pedido para abrir. Ele continua valendo para ações importantes.', 'sucesso'); }
      redesenharSeguranca();
    } else if (chave.hasAttribute('data-biometria')) {
      if (!chave.checked) {
        // se era o único bloqueio, só quem abre o app pode tirar
        if (pin.pinAbre() || await confirmarRosto() || (pin.temPin() && await confirmarPin())) pin.desligarBiometria();
        else avisar('Não deu para confirmar que é você. O bloqueio continua ligado.', 'erro');
      }
      else {
        try { await pin.ligarBiometria(); avisar(`Pronto. O Vard vai abrir com ${pin.artigoDaBiometria()}.`, 'sucesso'); } catch (erro) {
          console.info('Vard: biometria', erro?.name);
          avisar(`Não deu para ligar. Confira se ${pin.nomeDaBiometria() === 'Face ID' ? 'o Face ID está ativo' : 'a biometria está ativa'} no aparelho.`, 'erro');
        }
      }
      redesenharSeguranca();
    }
  });
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-esquecer]')) { esquecerTudo(); montar(raiz.querySelector('[data-aprendidas]'), aprendidas()); avisar('Pronto, esqueci.', 'sucesso'); return; }
    if (e.target.closest('[data-trocar-pin]')) {
      const tinha = pin.temPin();
      (async () => {
        if ((tinha && !await confirmarPin()) || !await pedirPinNovo()) return;
        avisar(tinha ? 'PIN trocado.' : 'PIN criado.', 'sucesso');
        redesenharSeguranca();
      })();
      return;
    }
    const t = e.target.closest('[data-tema-pref]');
    if (t) {
      const r = t.getBoundingClientRect();
      escolherTema(t.dataset.temaPref, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      marcarTema(t.dataset.temaPref);
    } else if (e.target.closest('[data-tom]')) {
      const b = e.target.closest('[data-tom]');
      escolherTom(b.dataset.tom);
      raiz.querySelectorAll('[data-tom]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    } else if (e.target.closest('[data-procurar]')) {
      const b = e.target.closest('[data-procurar]');
      b.disabled = true;
      procurarVersao().then((r) => {
        b.disabled = false;
        if (r.nova) { recarregar(); return; }
        dizer(r);
        avisar(r.falhou ? 'Sem conexão para conferir agora.' : 'Você já está na versão mais nova.', r.falhou ? 'erro' : 'sucesso');
      });
    } else if (e.target.closest('[data-apagar-conta]')) { if (!faltaInternet('Apagar a conta precisa de internet.')) abrirApagarConta(dados, { aoFechar: redesenharSeguranca }); } // o PIN pode ter nascido ali
    else if (e.target.closest('[data-sair]')) { if (!faltaInternet('Sem internet não daria para entrar de novo. Saia quando ela voltar.')) sair(); }
  });
}
