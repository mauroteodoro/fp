// "Dividir em mais de uma forma", dentro do formulário de lançamento: cada parte com o seu
// valor, a forma e a conta (ou o cartão). Uma das partes sempre completa o que falta para o
// total, então quem paga de dois jeitos só digita um valor. As contas ficam em motor/dividir.js.
import { html, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { formatarNumero, formatarMoeda, paraNumero } from '../motor/dinheiro.js';
import { FORMAS, faturaDaCompra } from '../motor/cartoes.js';
import { deduzirPagamento } from '../motor/pagamento.js';
import { restoDaDivisao } from '../motor/dividir.js';
import { nomeMes, dataBR } from '../motor/datas.js';

const pedeCartao = (forma) => forma === 'debito' || forma === 'credito';
export const parteNova = (p = {}) => ({ valor: 0, forma: '', contaId: '', cartaoId: '', vezes: 1, toque: 0, ...p });

/**
 * Liga a divisão a `caixa`. `contexto()` devolve { receita, total, compra (Date), descricao, loja, categoria,
 * subcategoria }; `rotuloCartao(c)`, o nome do cartão; `aoMudar()` roda a cada mudança; `aoFechar(parte)`, quando
 * sobra uma forma só; `cadastrar(tipo, depois)` abre o cadastro do cartão. `minimo` 1: a única parte que sobra fica aqui.
 */
export function ligarDivisao(caixa, dados, partes, { contexto, rotuloCartao, aoMudar, aoFechar, cadastrar, minimo = 2 }) {
  let vez = Math.max(0, ...partes.map((p) => p.toque));
  const carteira = () => dados.contas.find((c) => c.id === 'c_padrao' || c.banco === 'carteira')?.id || '';

  /** A parte em que a pessoa mexeu há mais tempo fica com o que falta. Sem total, ninguém completa nada. */
  function completar(menos = -1) {
    const { total } = contexto();
    if (!(total > 0)) return;
    const livres = partes.map((p, i) => ({ p, i })).filter(({ i }) => i !== menos || partes.length === 1);
    const alvo = livres.reduce((a, b) => (b.p.toque < a.p.toque ? b : a)).p;
    alvo.valor = Math.max(0, restoDaDivisao(total, partes.filter((p) => p !== alvo)));
  }

  /** Conta e cartão que a forma já diz, ou que saem do uso da pessoa. */
  function deduzir(p) {
    const c = contexto();
    if (c.receita) {
      if (p.contaDita && p.contaId) return;
      p.contaId = (p.forma === 'dinheiro' && carteira()) || deduzirPagamento(dados, { ...c, natureza: 'Receita' }).contaId;
      return;
    }
    const r = deduzirPagamento(dados, { ...c, natureza: 'Despesa', tipo: 'À Vista', forma: p.forma, contaId: p.contaDita ? p.contaId : '', cartaoId: '' });
    Object.assign(p, { contaId: r.contaId, cartaoId: r.cartaoId });
  }

  const linha = (p, i) => {
    const { receita, compra } = contexto(), cartoes = dados.cartoes || [];
    const sem = receita ? [] : ['debito', 'credito'].filter((t) => p.forma !== t && !cartoes.some((c) => c.tipo === t));
    const meus = cartoes.filter((c) => c.tipo === p.forma), cartao = meus.find((c) => c.id === p.cartaoId);
    const comCartao = !receita && pedeCartao(p.forma) && meus.length > 0;
    const fatura = comCartao && p.forma === 'credito' && cartao && compra ? faturaDaCompra(cartao, compra) : null;
    return html`<li class="parte" data-parte="${i}">
      <div class="parte__topo"><label class="parte__valor"><span>R$</span><input inputmode="numeric" autocomplete="off" data-moeda data-p="valor" value="${p.valor ? formatarNumero(p.valor) : ''}" placeholder="0,00" aria-label="Valor da ${i + 1}ª parte"></label>
        ${partes.length > 1 ? html`<button type="button" class="botao-ic botao-ic--p" data-tirar-parte="${i}" aria-label="Tirar a ${i + 1}ª parte">${icone('fechar', 16)}</button>` : ''}</div>
      <div class="segmento" role="radiogroup" aria-label="Forma da ${i + 1}ª parte">${Object.entries(FORMAS).map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="parteForma${i}" data-p="forma" value="${v}" ${v === p.forma ? 'checked' : ''} ${sem.includes(v) ? 'disabled' : ''}><span>${t}</span></label>`)}</div>
      ${!p.forma ? '' : html`<div class="parte__de ${fatura ? 'parte__de--duas' : ''}">${comCartao
        ? html`<select data-p="cartaoId" aria-label="Cartão">${cartao ? '' : html`<option value="" selected disabled>Escolha o cartão</option>`}${meus.map((c) => html`<option value="${c.id}" ${c.id === p.cartaoId ? 'selected' : ''}>${rotuloCartao(c)}</option>`)}</select>`
        : html`<select data-p="contaId" aria-label="Conta">${p.contaId ? '' : html`<option value="" selected disabled>${receita ? 'Entra em qual conta?' : 'Sai de qual conta?'}</option>`}${dados.contas.map((c) => html`<option value="${c.id}" ${c.id === p.contaId ? 'selected' : ''}>${c.nome}</option>`)}</select>`}
        ${fatura ? html`<select data-p="vezes" aria-label="Em quantas vezes">${Array.from({ length: Math.max(24, p.vezes) }, (_, n) => html`<option value="${n + 1}" ${n + 1 === Number(p.vezes) ? 'selected' : ''}>${n + 1}x</option>`)}</select>` : ''}</div>`}
      ${fatura ? html`<p class="suave pequeno" data-fatura-parte>${textoFatura(p, fatura)}</p>` : ''}
      ${!i && sem.length ? html`<p class="suave pequeno">Falta cadastrar: ${sem.map((t) => html`<button type="button" class="dica__link" data-cadastrar-parte="${t}">cartão de ${t === 'debito' ? 'débito' : 'crédito'}</button> `)}</p>` : ''}
    </li>`;
  };
  const textoFatura = (p, fatura) => `${p.vezes > 1 && p.valor ? `${p.vezes}x de ${formatarMoeda(p.valor / p.vezes)}. ` : ''}${p.vezes > 1 ? '1ª na' : 'Entra na'} fatura de ${nomeMes(fatura.vencimento.getMonth())}, vence em ${dataBR(fatura.vencimento)}.`;

  function situacao() {
    const el = caixa.querySelector('[data-resto]');
    if (!el) return;
    const { total } = contexto(), r = total > 0 ? restoDaDivisao(total, partes) : 0;
    el.hidden = Math.abs(r) < 0.005;
    el.textContent = r > 0 ? `Faltam ${formatarMoeda(r)} para fechar ${formatarMoeda(total)}.` : `Passou ${formatarMoeda(-r)} de ${formatarMoeda(total)}.`;
  }

  function desenhar() {
    const { receita } = contexto(), foco = document.activeElement?.closest?.('[data-parte]') && caixa.contains(document.activeElement) ? [document.activeElement.closest('[data-parte]').dataset.parte, document.activeElement.dataset.p] : null;
    montar(caixa, html`<div class="divisao"><div class="divisao__topo"><span>${receita ? 'Recebi com' : 'Paguei com'}</span></div>
      <ul class="partes-lista">${partes.map(linha)}</ul>
      <p class="sal-previa sal-previa--passa" data-resto role="status" hidden></p>
      <button type="button" class="botao botao--vidro" data-mais-parte>${icone('mais', 16)}<span class="rot">Outra forma</span></button></div>`);
    situacao();
    if (foco) caixa.querySelector(`[data-parte="${foco[0]}"] [data-p="${foco[1]}"]${foco[1] === 'forma' ? ':checked' : ''}`)?.focus({ preventScroll: true });
  }
  /** Só os números, sem tirar o cursor de quem digita. */
  function valores(menos = -1) {
    const { compra } = contexto();
    partes.forEach((p, i) => {
      const li = caixa.querySelector(`[data-parte="${i}"]`), campo = li?.querySelector('[data-p=valor]');
      if (campo && i !== menos) campo.value = p.valor ? formatarNumero(p.valor) : '';
      const f = li?.querySelector('[data-fatura-parte]'), cartao = f && dados.cartoes.find((c) => c.id === p.cartaoId);
      if (cartao && compra) f.textContent = textoFatura(p, faturaDaCompra(cartao, compra));
    });
    situacao();
  }

  // o que é das partes não chega ao formulário, que trataria como a conta e a forma dele
  const meu = (e) => { const p = e.target.dataset?.p; if (!p) return null; e.stopPropagation(); return [p, Number(e.target.closest('[data-parte]').dataset.parte)]; };
  caixa.oninput = (e) => {
    const m = meu(e);
    if (m?.[0] !== 'valor') return;
    Object.assign(partes[m[1]], { valor: paraNumero(e.target.value || '0'), toque: ++vez });
    completar(m[1]); valores(m[1]); aoMudar();
  };
  caixa.onchange = (e) => {
    const m = meu(e);
    if (!m || m[0] === 'valor') return;
    const p = partes[m[1]];
    if (m[0] === 'forma') { Object.assign(p, { forma: e.target.value, cartaoId: '', contaId: p.contaDita ? p.contaId : '' }); if (p.forma !== 'credito') p.vezes = 1; deduzir(p); }
    if (m[0] === 'contaId') Object.assign(p, { contaId: e.target.value, contaDita: true });
    if (m[0] === 'cartaoId') Object.assign(p, { cartaoId: e.target.value, contaId: dados.cartoes.find((c) => c.id === e.target.value)?.contaId || p.contaId });
    if (m[0] === 'vezes') p.vezes = Number(e.target.value) || 1;
    desenhar(); aoMudar();
  };
  caixa.onclick = (e) => {
    const tirar = e.target.closest('[data-tirar-parte]');
    if (tirar) {
      partes.splice(Number(tirar.dataset.tirarParte), 1);
      if (partes.length < minimo) { aoFechar(partes[0]); return; }
      const { total } = contexto();
      if (partes.length === 1 && total > 0) partes[0].valor = total; else completar();
      desenhar(); aoMudar(); return;
    }
    if (e.target.closest('[data-mais-parte]')) {
      partes.push(parteNova()); desenhar(); aoMudar();
      caixa.querySelector(`[data-parte="${partes.length - 1}"] [data-p=valor]`)?.focus();
      return;
    }
    const falta = e.target.closest('[data-cadastrar-parte]')?.dataset.cadastrarParte;
    if (falta) cadastrar(falta, desenhar);
  };

  // partes ditas na fala: só a forma (e talvez a conta) é certa, o resto sai do uso
  for (const p of partes) if (p.falada) { delete p.falada; deduzir(p); }
  desenhar();
  return {
    partes,
    /** O total ou a data mudaram no formulário. */
    acompanhar(mudouTotal) { if (mudouTotal) { if (partes.length === 1 && contexto().total > 0) partes[0].valor = contexto().total; else completar(); } valores(); },
    desligar() { caixa.oninput = caixa.onchange = caixa.onclick = null; caixa.innerHTML = ''; },
  };
}
