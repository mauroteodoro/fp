// O quadro "Separar de cada recebimento" do Simulador de quem é PJ.
import { html, avisar } from '../ui/dom.js';
import { valor } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { folhaForm, campoNumero } from '../ui/campos.js';
import { lerSeparacao, validarSeparacao, separar } from '../motor/separar.js';
import { paraNumero } from '../motor/dinheiro.js';
import { nomeMes } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';

/** `recebimentos`: [{ nome, valor }] do mês; vazio mostra só a regra. */
export function blocoSeparar(dados, recebimentos, mes) {
  const s = lerSeparacao(dados.perfil?.norte);
  const total = separar(recebimentos.reduce((t, r) => t + r.valor, 0), s || { imposto: 0, prolabore: 0 });
  return html`<section class="separar">
    <header><h2>Separar de cada recebimento</h2><button type="button" class="ini-mais" data-separar-pj>${s ? 'Mudar' : 'Definir'}</button></header>
    ${s ? html`
      <dl class="separar__total"><div><dt>Imposto (${s.imposto}%)</dt><dd>${valor(total.imposto)}</dd></div><div><dt>Pró-labore (${s.prolabore}%)</dt><dd>${valor(total.prolabore)}</dd></div><div><dt>Fica na empresa</dt><dd>${valor(total.resto)}</dd></div></dl>
      ${recebimentos.length ? html`<ul class="separar__itens">${recebimentos.map((r) => { const p = separar(r.valor, s); return html`<li><span>${r.nome} · ${valor(r.valor)}</span><small>imposto ${valor(p.imposto)} · pró-labore ${valor(p.prolabore)}</small></li>`; })}</ul>` : html`<p class="suave pequeno">Nada lançado em ${nomeMes(mes)} ainda.</p>`}`
    : html`<p class="suave pequeno">Diga quanto vai para imposto e para pró-labore, e o app separa cada recebimento. Confirme as porcentagens com quem faz a sua contabilidade.</p>`}
  </section>`;
}

/** Liga o botão do quadro; `depois()` redesenha a tela. */
export function ligarSeparar(raiz, dados, depois) {
  raiz.addEventListener('click', (e) => {
    if (!e.target.closest('[data-separar-pj]')) return;
    const atual = lerSeparacao(dados.perfilNorte) || {};
    const folha = abrirFolha(folhaForm('separa', 'Separar de cada recebimento', html`${campoNumero('imposto', 'Imposto', atual.imposto, '%', { exemplo: '6' })}${campoNumero('prolabore', 'Pró-labore', atual.prolabore, '%', { exemplo: '28' })}`, { intro: 'Sobre o valor que cai na empresa. Os exemplos não valem para todo mundo.' }), { rotulo: 'Separar' });
    folha.corpo.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const el = ev.target.elements;
      const novo = { imposto: paraNumero(el.imposto.value || '0'), prolabore: paraNumero(el.prolabore.value || '0') };
      const erro = validarSeparacao(novo);
      if (erro) { avisar(erro, 'erro'); return; }
      try { await gravarRaiz(dados, { perfilNorte: { ...dados.perfilNorte, separaPJ: novo } }); folha.fechar(); avisar('Salvo.', 'sucesso'); depois(); } catch (x) {
        console.error('Vard: separar', x);
        avisar('Não foi possível salvar. Nada foi alterado.', 'erro');
      }
    });
  });
}
