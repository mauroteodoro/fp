// Contas vencendo ou atrasadas: o aviso no alto da Carteira, a lista com
// "Paguei" e "Ignorar", e o número no ícone do app. Regras em motor/vencimentos.js.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { aVencer, chaveDoAviso, quandoVence } from '../motor/vencimentos.js';
import { alternarPago } from '../motor/acoes.js';
import { gravarMudancas } from '../dados/gravacao.js';
import { abrirCartao } from './cartoes.js';

export const ANTECEDENCIA = 'norte:avisar';
const IGNORADOS = 'norte:avisos-ignorados';
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };

export const diasDeAviso = () => ler(ANTECEDENCIA, 3);
export const contasDaVez = (dados, hoje = new Date()) => aVencer(dados, hoje, { antes: diasDeAviso(), ignorados: ler(IGNORADOS, []) });

export function avisoContas(dados, hoje = new Date()) {
  const lista = contasDaVez(dados, hoje);
  if (!lista.length) return '';
  const atrasadas = lista.filter((a) => a.dias < 0).length;
  const a = lista[0];
  return html`<button type="button" class="ini-aviso ${atrasadas ? 'ini-aviso--atraso' : ''}" data-vencendo>
    <span class="ini-aviso__ic" aria-hidden="true">${icone('alerta', 18)}</span>
    <span class="ini-aviso__texto"><b>${lista.length === 1 ? '1 conta para pagar' : `${lista.length} contas para pagar`}</b><small>${a.nome} ${quandoVence(a.dias)}</small></span>${icone('seta', 16)}</button>`;
}

/** O número no ícone, quando o iPhone deixa (precisa da permissão de avisos). */
export function numeroNoIcone(dados, extra = 0) {
  if (!navigator.setAppBadge || globalThis.Notification?.permission !== 'granted') return;
  const n = contasDaVez(dados).length + extra;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge?.())?.catch?.(() => {});
}

export function abrirVencendo(dados, { aoMudar } = {}) {
  let folha = null;
  const corpo = () => {
    const lista = contasDaVez(dados);
    return html`${topoFolha('Contas para pagar')}
    ${lista.length ? html`<ul class="venc">${lista.map((a, i) => html`<li>
      <div class="venc__linha"><span><b>${a.nome}</b><small class="${a.dias < 0 ? 'sai' : ''}">${quandoVence(a.dias)}${a.quantas > 1 ? ` · ${a.quantas} compras` : ''}</small></span><b>${valor(a.valor)}</b></div>
      <div class="venc__acoes">${a.cartaoId ? html`<button type="button" class="botao botao--branco botao--p" data-fatura-de="${i}"><span class="rot">Ver fatura</span></button>`
      : html`<button type="button" class="botao botao--branco botao--p" data-paguei="${i}"><span class="rot">Paguei</span></button>`}
        <button type="button" class="botao botao--vidro botao--p" data-ignorar="${i}"><span class="rot">Ignorar</span></button></div></li>`)}</ul>`
    : html`<p class="suave">Nada vencendo agora.</p>`}
    <p class="suave pequeno">Ignorar só tira o aviso; a conta continua no extrato. A antecedência se escolhe em Ajustes.</p>`;
  };
  const refazer = () => { montar(folha.corpo, corpo()); numeroNoIcone(dados); aoMudar?.(); };
  folha = abrirFolha(corpo(), {
    rotulo: 'Contas para pagar',
    aoClicar: async (e) => {
      const b = e.target.closest('[data-paguei],[data-ignorar],[data-fatura-de]');
      if (!b || b.disabled) return;
      const d = b.dataset;
      const a = contasDaVez(dados)[Number(d.paguei ?? d.ignorar ?? d.faturaDe)];
      if (!a) return;
      if (d.faturaDe !== undefined) { abrirCartao(dados, a.cartaoId, { aoMudar: refazer, sobre: true }); return; }
      if (d.ignorar !== undefined) {
        localStorage.setItem(IGNORADOS, JSON.stringify([...ler(IGNORADOS, []), chaveDoAviso(a)].slice(-200)));
        refazer();
        return;
      }
      const bruto = dados.brutos.despesas.get(String(a.id));
      if (!bruto) return;
      b.disabled = true;
      try {
        const mes = `${a.data.getFullYear()}${String(a.data.getMonth() + 1).padStart(2, '0')}`;
        await gravarMudancas(dados, { docs: alternarPago(bruto, [...dados.brutos.despesas.values()], mes) });
        avisar(`${a.nome}: marcada como paga.`, 'sucesso');
        refazer();
      } catch (erro) {
        console.error('Norte: falha ao gravar', erro);
        avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
        b.disabled = false;
      }
    },
  });
  return folha;
}
