// Sem internet: o Varde abre, mostra e lança normalmente com o que está neste aparelho
// (dados/copia.js e dados/fila.js). Aqui ficam o aviso discreto embaixo do nome, a
// explicação que ele abre e a checagem do que só existe com internet.
import { html, avisar } from './dom.js';
import { icone } from './icones.js';
import { abrirFolha } from './folha.js';
import { topoFolha } from './campos.js';
import { quantosPendentes } from '../dados/fila.js';
import { dataBR } from '../motor/datas.js';

export const semInternet = () => !navigator.onLine;
/** Para o que não tem como funcionar sem internet: avisa na hora e devolve true. */
export function faltaInternet(texto) {
  if (!semInternet()) return false;
  avisar(texto, 'erro');
  return true;
}

const PRECISA = ['Cotações da Bolsa e taxas do Banco Central', 'IA do assistente e falar com ele', 'Avisos novos do banco', 'Comprovantes e checkpoints'];
const mudancas = (n) => (n === 1 ? '1 mudança guardada' : `${n} mudanças guardadas`);
function quando(em) {
  const d = new Date(em);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? `hoje às ${hora}` : `${dataBR(d)} às ${hora}`;
}

function explicar(dados) {
  const n = quantosPendentes();
  abrirFolha(html`${topoFolha(semInternet() ? 'Sem internet' : 'Conectando')}<div class="rede">
    <p>Pode consultar e lançar normalmente. ${dados?.doAparelho ? `Você está vendo o que este aparelho recebeu ${quando(dados.doAparelho)}, com o que você mudou aqui.` : 'Fica tudo guardado neste aparelho.'}</p>
    <p class="rede__fila">${icone(n ? 'repetir' : 'pagar', 18)}<span>${n ? `${mudancas(n)} para enviar. O envio é automático quando a internet voltar e o Varde estiver aberto.` : 'Nada esperando para ser enviado.'}</span></p>
    <h3>O que espera a internet</h3>
    <ul>${PRECISA.map((x) => html`<li>${x}</li>`)}</ul>
  </div>`, { rotulo: 'Sem internet' });
}

/** Liga o aviso do cabeçalho. `obter()` devolve os dados abertos. Devolve a função que o atualiza. */
export function ligarRede(raiz, obter) {
  const botao = raiz.querySelector('[data-rede]');
  const atualizar = () => {
    const dados = obter();
    const texto = !dados ? '' : semInternet() ? 'Sem internet' : dados.doAparelho ? 'Conectando…' : '';
    botao.hidden = !texto;
    botao.textContent = texto;
  };
  botao.addEventListener('click', () => explicar(obter()));
  addEventListener('online', atualizar);
  addEventListener('offline', atualizar);

  let guardou = false; // algo ficou esperando a internet: avisa uma vez ao guardar e outra ao enviar
  addEventListener('vard:sem-rede', () => {
    if (!guardou) avisar('Sem internet. Ficou guardado aqui e será enviado quando ela voltar.');
    guardou = true;
  });
  addEventListener('vard:entregou', () => {
    if (guardou) avisar('A internet voltou. Tudo foi enviado.', 'sucesso');
    guardou = false;
  });
  addEventListener('vard:nao-salvou', () => { guardou = false; });
  atualizar();
  return atualizar;
}
