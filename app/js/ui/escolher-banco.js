// A escolha do banco nos cadastros de conta e de cartão: a lupinha em cima, os mais usados
// embaixo e, na busca (ou em "Ver todos"), os outros bancos do país.
import { html } from './dom.js';
import { icone } from './icones.js';
import { selo } from './selo.js';
import { BANCOS, naFrente } from '../dados/bancos.js';
import { bancoAchado } from '../motor/achar-banco.js';

/** `opcoes`: [[valor do campo, id do banco, texto pequeno opcional]]. */
export function escolherBanco({ nome, opcoes, atual, classe = 'ini-bancos-op', fixo = false, rotulos = {} }) {
  // `fixo`: o banco já veio de onde a pessoa estava; a escolha nem aparece
  return html`<div class="campo" data-escolher-banco ${fixo ? 'hidden' : ''}><span>Banco</span>
    <label class="busca__campo banco-busca">${icone('busca', 18)}<input type="search" data-busca-banco placeholder="Buscar banco" aria-label="Buscar banco" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label>
    <div class="${classe}" role="radiogroup" aria-label="Banco">${opcoes.map(([valor, id, extra]) => html`
      <label class="ini-banco-op" data-banco="${id}" ${naFrente(id) || rotulos[id] || valor === atual || extra === 'meu' ? '' : html`data-escondido hidden`}><input type="radio" name="${nome}" value="${valor}" ${valor === atual ? 'checked' : ''}>${selo(id)}<small>${rotulos[id] || BANCOS[id].nome}</small>${extra && extra !== 'meu' ? html`<em>${extra}</em>` : ''}</label>`)}
    </div>
    <p class="suave pequeno" data-sem-banco role="status" hidden></p>
    <button type="button" class="botao botao--vidro" data-todos-bancos><span class="rot">Ver todos os bancos</span></button>
  </div>`;
}

/** Liga a lupinha de um formulário já na tela. `nada`: o que dizer quando não acha. */
export function ligarEscolhaDeBanco(form, nada) {
  const raiz = form.querySelector('[data-escolher-banco]');
  const campo = raiz.querySelector('[data-busca-banco]'), aviso = raiz.querySelector('[data-sem-banco]'), botao = raiz.querySelector('[data-todos-bancos]');
  const itens = [...raiz.querySelectorAll('[data-banco]')];
  let todos = false;
  const filtrar = () => {
    const busca = campo.value.trim();
    let quantos = 0;
    for (const el of itens) {
      const fica = busca ? bancoAchado(el.dataset.banco, busca) : todos || !('escondido' in el.dataset) || el.querySelector('input').checked;
      el.hidden = !fica;
      quantos += fica;
    }
    botao.hidden = todos || !!busca;
    aviso.hidden = quantos > 0;
    aviso.textContent = quantos ? '' : nada;
  };
  campo.addEventListener('input', filtrar);
  // o "buscar" do teclado só fecha o teclado: não pode salvar o formulário
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); campo.blur(); } });
  botao.addEventListener('click', () => { todos = true; filtrar(); });
}
