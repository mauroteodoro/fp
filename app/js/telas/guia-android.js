// O passo a passo do Android: lá quem lê a notificação do banco é o MacroDroid (um
// app grátis de automação), porque o navegador não pode. Tudo numa lista, sem
// desenho da tela dele: os nomes mudam um pouco entre versões, e um desenho errado
// atrapalha mais do que ajuda. Quem sai para o MacroDroid volta e encontra a lista.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { enderecoDoMacro } from '../dados/caixa.js';
import { CORPO_MACRO } from '../motor/notificacao.js';

const LOJA = 'https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid';
const ABERTO = 'norte:guia-aberto'; // a mesma marca do guia do iPhone: o app pode recarregar no meio

const copiavel = (rotulo, texto, aVista = texto) => html`<div class="guia__copia"><span><small>${rotulo}</small><code>${aVista}</code></span>
  <button type="button" class="botao botao--vidro botao--p" data-copiar="${texto}" aria-label="Copiar ${rotulo.toLowerCase()}"><span class="rot">Copiar</span></button></div>`;

/** [título, o que fazer, o que copiar] */
export const passosDoAndroid = (dados) => [
  ['Instale o MacroDroid', 'É grátis. Abra e siga a apresentação dele até o fim.', html`<a class="botao botao--vidro botao--p" href="${LOJA}" target="_blank" rel="noopener"><span class="rot">Abrir na Play Store</span></a>`],
  ['Diga quando ele deve agir', 'Toque em Adicionar macro. Em Gatilhos, toque no + e escolha Eventos do dispositivo, Notificação, Notificação recebida. Libere o acesso às notificações quando ele pedir.'],
  ['Escolha os seus bancos', 'Marque só os apps dos seus bancos. No conteúdo, escolha Contém e cole R$. Assim ele ignora o resto.', copiavel('Conteúdo', 'R$')],
  ['Diga para onde mandar', 'Em Ações, toque no + e escolha Interações web, Solicitação HTTP. O método é POST. Cole o endereço e não mostre a ninguém: ele é só seu.', copiavel('Seu endereço', enderecoDoMacro(dados), `${new URL(enderecoDoMacro(dados)).host}/••••••`)],
  ['Diga o que mandar', 'No corpo da solicitação, deixe o tipo text/plain e cole o texto. O MacroDroid troca cada nome entre chaves pelo que veio na notificação.', copiavel('Corpo', CORPO_MACRO)],
  ['Salve e deixe ligado', 'Dê o nome Varde e salve. Nas configurações do celular, em Apps, MacroDroid, Bateria, escolha Sem restrições. Senão o Android fecha o app sozinho.'],
  ['Teste o envio', 'Abra o macro, toque na ação e em Testar ação. Depois volte aqui e toque em Conferir.'],
];

/** `conferir()` devolve { ok, texto }; `ligarNumero()` existe quando ainda dá para ligar os avisos do Varde. */
export function abrirGuiaAndroid(dados, { conferir, ligarNumero, aoFechar } = {}) {
  localStorage.setItem(ABERTO, String(Date.now()));
  let pronto = false;
  const conteudo = () => (pronto ? html`${topoFolha('Ligado')}
      <div class="and-pronto"><span>${icone('pagar', 28)}</span><p><b>O MacroDroid falou com o Varde.</b> Na próxima compra ou Pix que o banco avisar, o movimento aparece na Carteira para você confirmar.</p></div>
      <div class="folha__acoes">${ligarNumero ? html`<button type="button" class="botao botao--branco" data-avisar>Avisar quando chegar</button><button type="button" class="botao botao--vidro" data-fechar>Agora não</button>` : html`<button type="button" class="botao botao--branco" data-fechar>Concluir</button>`}</div>`
    : html`${topoFolha('Ligar no Android')}
      <p class="suave">No Android, o app MacroDroid manda ao Varde os avisos do seu banco. Leva uns 5 minutos, uma vez só. Os nomes podem mudar um pouco conforme a versão.</p>
      <ol class="and-passos">${passosDoAndroid(dados).map(([t, d, extra], i) => html`<li><i aria-hidden="true">${i + 1}</i><div><b>${t}</b><p>${d}</p>${extra || ''}</div></li>`)}</ol>
      <p class="suave" data-resposta role="status"></p>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-conferir>Conferir</button></div>`);
  const folha = abrirFolha(conteudo, {
    rotulo: 'Ligar no Android',
    aoFechar: () => { localStorage.removeItem(ABERTO); aoFechar?.(); },
    aoClicar: async (e) => {
      const b = e.target.closest('[data-copiar],[data-conferir],[data-avisar]');
      if (!b) return;
      if (b.dataset.copiar) {
        try { await navigator.clipboard.writeText(b.dataset.copiar); avisar('Copiado.', 'sucesso'); } catch { avisar('Não deu para copiar. Segure o dedo no texto.', 'erro'); }
        return;
      }
      b.disabled = true;
      if (b.hasAttribute('data-avisar')) { if (await ligarNumero()) folha.fechar(); else b.disabled = false; return; }
      const nota = b.closest('.folha').querySelector('[data-resposta]');
      nota.textContent = 'Conferindo…';
      const r = await conferir();
      if (!nota.isConnected) return;
      b.disabled = false;
      if (r.ok) { pronto = true; folha.refazer(); } else montar(nota, html`${r.texto}`);
    },
  });
}
