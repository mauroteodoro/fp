// A lupa: procura em todos os meses e leva ao lançamento no extrato.
import { html, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { estado, focoExtrato } from '../ui/estado.js';
import { buscarLancamentos } from '../motor/busca.js';
import { nomeMes, nomeMesCurto, dataBR } from '../motor/datas.js';

const LIMITE = 60;

/** "Conta fixa, todo mês", "Parcela 3 de 10"… o que a pessoa precisa saber antes de abrir. */
function explicacao(r) {
  if (r.fixa) {
    const tipo = r.receita ? 'Entrada fixa' : 'Conta fixa';
    if (!r.encerradoEm) return `${tipo} · repete todo mês`;
    const d = new Date(Math.floor(r.encerradoEm / 100), (r.encerradoEm % 100) - 2, 1);
    return `${tipo} · encerrada em ${nomeMes(d.getMonth())} de ${d.getFullYear()}`;
  }
  return r.parcelas ? `Parcelado · parcela ${r.parcela} de ${r.parcelas}` : '';
}

function resultados(achados, texto) {
  if (texto.trim().length < 2) return html`<p class="busca__vazio suave">Digite o começo do nome ou algo que você anotou na observação.</p>`;
  if (!achados.length) return html`<p class="busca__vazio suave">Nada encontrado para “${texto.trim()}”.</p>`;
  return html`<p class="suave pequeno busca__qtd">${achados.length} ${achados.length === 1 ? 'resultado' : 'resultados'}${achados.length > LIMITE ? `, mostrando os ${LIMITE} mais recentes` : ''}</p>
  <ul class="busca__lista">${achados.slice(0, LIMITE).map((r) => html`<li><button type="button" data-ir-lanc="${r.id}">
    <span class="busca__texto"><b>${r.descricao}</b>
      <small>${r.fixa ? `Em ${nomeMes(r.mes)} de ${r.ano}` : r.data ? dataBR(r.data) : ''}${r.categoria ? ` · ${r.categoria}` : ''}${r.pago ? ` · ${r.receita ? 'recebido' : 'pago'}` : ''}</small>
      ${explicacao(r) ? html`<small class="busca__marca">${icone('repetir', 12)}<span class="rot">${explicacao(r)}</span></small>` : ''}
      ${r.observacao ? html`<small class="busca__obs">Observação: ${r.observacao}</small>` : ''}</span>
    <span class="busca__fim"><b class="${r.receita ? 'entra' : 'sai'}">${r.receita ? '+' : '−'}${valor(Math.abs(r.valor))}</b><small>${nomeMesCurto(r.mes)} ${r.ano}</small></span>
  </button></li>`)}</ul>`;
}

/** `irParaExtrato()` mostra a tela do extrato já no mês e no lançamento escolhidos. */
export function abrirBusca(dados, { irParaExtrato }) {
  let achados = [];
  const folha = abrirFolha(html`${topoFolha('Buscar')}
    <div class="busca">
      <label class="busca__campo">${icone('busca', 18)}<input type="search" name="busca" placeholder="Nome ou observação" autocomplete="off" enterkeyhint="search" aria-label="Buscar lançamentos"></label>
      <div data-resultados aria-live="polite">${resultados([], '')}</div>
    </div>`, {
    rotulo: 'Buscar',
    aoClicar: (e, fl) => {
      const b = e.target.closest('[data-ir-lanc]');
      if (!b) return;
      const r = achados.find((x) => String(x.id) === b.dataset.irLanc);
      if (!r) return;
      estado.ano = r.ano;
      estado.mes = r.mes;
      focoExtrato.id = r.id;
      focoExtrato.aba = r.receita ? 'entradas' : 'saidas';
      fl.fechar();
      irParaExtrato();
    },
  });
  const campo = folha.corpo.querySelector('input[name=busca]');
  campo.addEventListener('input', () => {
    achados = buscarLancamentos(dados.lancamentos, campo.value);
    montar(folha.corpo.querySelector('[data-resultados]'), resultados(achados, campo.value));
  });
  campo.focus(); // dentro do toque, para o teclado abrir no iPhone
}
