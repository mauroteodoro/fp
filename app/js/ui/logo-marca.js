// O círculo no começo de cada lançamento: o logo da loja ou do serviço, os dois bancos
// de uma transferência ou o ícone da categoria. Nas listas da Bolsa, o logo da empresa.
import { html } from './dom.js';
import { icone } from './icones.js';
import { bancoValido } from './selo.js';
import { BANCOS, logoDoBanco } from '../dados/bancos.js';
import { iconeDaCategoria, iconeDaSubcategoria } from '../dados/categorias.js';
import { COM_LOGO, CHEIAS_DE_COR, REDONDAS_DE_MARCA, COR_DA_MARCA, MARCAS_DE_UMA_COR, MARCAS_ESCURAS, SOMEM_NO_CLARO, SOMEM_NO_ESCURO } from '../dados/logos.js';
import { marcaDoLancamento } from '../motor/marcas-lancamento.js';

export const logoDaMarca = (id) => (COM_LOGO.has(id) ? `../assets/marcas/${id}.webp` : null);

// imagem que não chega (sem internet, papel sem logo) sai, e fica o que está por baixo dela
document.addEventListener('error', (e) => { if (e.target.matches?.('.logo-item img')) e.target.closest('.logo-item').classList.add('logo-item--sem'); }, true);

const comImagem = (src, reserva, cheia, classe = '') => html`<span class="logo-item ${cheia ? 'logo-item--cheio' : ''} ${classe}" aria-hidden="true"><span class="logo-item__reserva">${reserva}</span><img src="${src}" alt="" decoding="async"></span>`;
const soIcone = (nome) => html`<span class="logo-item logo-item--sem" aria-hidden="true"><span class="logo-item__reserva">${icone(nome, 18)}</span></span>`;

const banco = (conta) => {
  const id = conta ? bancoValido(conta) : null, src = id && logoDoBanco(id);
  return html`<span class="logo-par__um">${src ? html`<img src="${src}" alt="" decoding="async">` : icone(id ? BANCOS[id]?.icone || 'carteira' : 'pessoa', 13)}</span>`;
};

const classeDaMarca = (id) => `${REDONDAS_DE_MARCA.has(id) ? 'logo-item--redondo' : ''} ${MARCAS_DE_UMA_COR.has(id) ? 'logo-item--uma' : ''} ${MARCAS_ESCURAS.has(id) ? 'logo-item--escuro' : ''} ${SOMEM_NO_CLARO.has(id) ? 'logo-item--some-claro' : ''} ${SOMEM_NO_ESCURO.has(id) ? 'logo-item--some-escuro' : ''}`;
/** O fundo da capa na cor de quem cobra; sem marca ou sem cor própria, nada (fica o cinza). */
export function fundoDaMarca(l) {
  const id = marcaDoLancamento(l)?.id, cor = COR_DA_MARCA[id] || (MARCAS_ESCURAS.has(id) ? '3a3d44' : '');
  if (!MARCAS_DE_UMA_COR.has(id) && !REDONDAS_DE_MARCA.has(id) && !CHEIAS_DE_COR.has(id)) return '';
  return cor ? `radial-gradient(circle at 30% 18%,color-mix(in srgb,#${cor} 88%,#000),transparent 72%),linear-gradient(150deg,color-mix(in srgb,#${cor} 62%,#000),color-mix(in srgb,#${cor} 26%,#000))` : '';
}

/** O logo de uma empresa que com certeza tem um (COM_LOGO). */
export const logoDaEmpresa = (id) => comImagem(logoDaMarca(id), '', CHEIAS_DE_COR.has(id), classeDaMarca(id));

/** De onde sai e para onde vai: o par da transferência ou, se ele não existir, o nome guardado na subcategoria. */
function contasDaTransferencia(l, { contas, lancamentos = [] }) {
  const minha = contas.find((c) => c.id === l.contaId);
  const par = l.isTerceiro ? null : lancamentos.find((x) => x.transferenciaId && x.transferenciaId === l.transferenciaId && String(x.id) !== String(l.id));
  const outra = l.isTerceiro ? null : contas.find((c) => c.id === par?.contaId) || contas.find((c) => c.nome === l.subcategoria);
  return l.direcao === 'entrada' ? [outra, minha] : [minha, outra];
}

/** `categorias` é listaDeCategorias(dados), lida uma vez por lista. */
export function logoDoLancamento(l, dados, categorias) {
  if (l.isTransferencia) return html`<span class="logo-par" aria-hidden="true">${contasDaTransferencia(l, dados).map(banco)}</span>`;
  if (l.isAjuste) return soIcone('ajuste');
  const cat = categorias.find((c) => c.nome === l.categoria) || l.categoria;
  // com subcategoria, o desenho é o dela
  const desenho = l._calculado ? 'l-banknote' : l.subcategoria ? iconeDaSubcategoria(cat, l.subcategoria) : iconeDaCategoria(cat);
  const marca = l._receita ? null : marcaDoLancamento(l)?.id, src = logoDaMarca(marca);
  return src ? comImagem(src, icone(desenho, 18), CHEIAS_DE_COR.has(marca), classeDaMarca(marca)) : soIcone(desenho);
}

/** O logo de um papel da Bolsa. Sem logo, as duas primeiras letras do código. */
export function logoDoPapel(src, codigo) {
  const letras = html`<b>${codigo.slice(0, 2)}</b>`;
  return src ? comImagem(src, letras, src.startsWith('../logo/'), 'logo-item--caixa') : html`<span class="logo-item logo-item--sem" aria-hidden="true"><span class="logo-item__reserva">${letras}</span></span>`;
}
