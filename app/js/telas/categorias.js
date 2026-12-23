// Categorias: ver, criar, editar e apagar, com ícone e subcategorias.
// Gravação só por dados/gravacao.js (backup antes), no formato do app atual.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { salvarCategoria } from '../motor/ajustes.js';
import { listaDeCategorias, iconeDaCategoria, CATEGORIAS_PADRAO, ICONES_DE_CATEGORIA } from '../dados/categorias.js';
import { gravarCategorias, gravarMudancas } from '../dados/gravacao.js';

const igual = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;

/** As do app que a pessoa ainda não tem. */
const faltando = (dados) => (dados.categorias?.length ? CATEGORIAS_PADRAO.filter((s) => !listaDeCategorias(dados).some((c) => igual(c.nome, s.nome))) : []);

function tela(dados) {
  const cats = [...listaDeCategorias(dados)].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const novas = faltando(dados);
  return html`
  <section class="extrato categorias">
    <header class="extrato__topo"><h1 class="extrato__titulo">Categorias</h1>
      <button type="button" class="ini-mais" data-nova>${icone('mais', 16)}<span class="rot">Categoria</span></button></header>
    <ul class="cat-lista">${cats.map((c) => html`<li><button type="button" class="cat-item" data-categoria="${c.id}">
      <span class="cat-ic">${icone(iconeDaCategoria(c), 20)}</span>
      <span class="cat-item__texto"><b>${c.nome}</b><small>${c.subcategorias?.length ? c.subcategorias.join(', ') : 'Sem subcategorias'}</small></span>${icone('seta', 16)}</button></li>`)}
    </ul>
    ${novas.length ? html`<h2 class="cat-sub">Sugestões para adicionar</h2>
      <div class="cat-sugestoes">${novas.map((s) => html`<button type="button" data-sugestao="${s.id}">${icone(s.icone, 16)}<span class="rot">${s.nome}</span></button>`)}</div>
      <button type="button" class="botao botao--vidro" data-todas><span class="rot">Adicionar todas</span></button>` : ''}
  </section>`;
}

const pilha = (s) => html`<span class="cat-pilha" data-sub="${s}">${s}<button type="button" data-tirar aria-label="Tirar ${s}">${icone('fechar', 14)}</button></span>`;

function formulario(dados, c) {
  const atual = c ? iconeDaCategoria(c) : 'etiqueta';
  const usados = c ? dados.lancamentos.filter((l) => l.categoria === c.nome).length : 0;
  return html`
  <form class="form-lanc" data-form="${c?.id || ''}" novalidate>
    ${topoFolha(c ? 'Editar categoria' : 'Nova categoria')}
    <label class="campo"><span>Nome</span><input name="nome" value="${c?.nome || ''}" autocomplete="off" maxlength="40"></label>
    <div class="campo"><span>Ícone</span><div class="cat-icones" role="radiogroup" aria-label="Ícone">${ICONES_DE_CATEGORIA.map((i) => html`
      <label><input type="radio" name="icone" value="${i}" ${i === atual ? 'checked' : ''} aria-label="${i}"><span>${icone(i, 20)}</span></label>`)}</div></div>
    <div class="campo"><span>Subcategorias</span>
      <div class="cat-pilhas" data-subs>${(c?.subcategorias || []).map(pilha)}</div>
      <div class="cat-nova"><input name="novaSub" placeholder="Nova subcategoria" autocomplete="off" enterkeyhint="done" maxlength="40"><button type="button" data-por aria-label="Adicionar subcategoria">${icone('mais', 20)}</button></div>
    </div>
    ${usados ? html`<label class="interruptor"><span><b>Atualizar lançamentos antigos</b><small>${usados} com esta categoria passam a usar o nome novo</small></span><input type="checkbox" name="antigos" checked><i></i></label>` : ''}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${c ? 'Salvar' : 'Criar categoria'}</button>
      ${c ? html`<button type="button" class="botao botao--fantasma botao--perigo" data-apagar>${icone('lixeira', 16)}<span class="rot">Apagar categoria</span></button>` : ''}</div>
  </form>`;
}

export function montarCategorias(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const desenhar = () => montar(raiz, tela(dados));
  let gravando = false;
  async function gravar(acao, mensagem) {
    if (gravando) return false;
    gravando = true;
    try { await acao(); avisar(mensagem, 'sucesso'); return true; } catch (e) {
      console.error('Norte: falha ao gravar', e);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    } finally { gravando = false; }
  }
  const adicionar = (novas) => gravar(() => gravarCategorias(dados, { docs: novas.map((c) => structuredClone(c)) }, CATEGORIAS_PADRAO), novas.length > 1 ? 'Categorias adicionadas.' : 'Categoria adicionada.').then(desenhar);

  function abrir(c) {
    let apagando = false;
    const folha = abrirFolha(formulario(dados, c), {
      rotulo: c ? 'Editar categoria' : 'Nova categoria',
      aoClicar: async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-por')) porSub();
        else if (b.hasAttribute('data-tirar')) b.closest('[data-sub]').remove();
        else if (b.hasAttribute('data-apagar')) {
          if (!apagando) { apagando = true; b.querySelector('.rot').textContent = 'Tocar de novo para apagar'; return; }
          if (await gravar(() => gravarCategorias(dados, { apagar: [c.id] }, CATEGORIAS_PADRAO), 'Categoria apagada. Os lançamentos continuam com o nome dela.')) { folha.fechar(); desenhar(); }
        }
      },
    });
    const form = folha.corpo.querySelector('form');
    const porSub = () => {
      const v = form.elements.novaSub.value.trim();
      if (!v) return;
      const caixa = form.querySelector('[data-subs]');
      if (![...caixa.querySelectorAll('[data-sub]')].some((s) => igual(s.dataset.sub, v))) caixa.insertAdjacentHTML('beforeend', pilha(v).__html);
      form.elements.novaSub.value = '';
    };
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.name === 'novaSub') { e.preventDefault(); porSub(); } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      porSub();
      const lista = listaDeCategorias(dados);
      const nome = form.elements.nome.value.trim();
      if (c && lista.some((x) => x.id !== c.id && igual(x.nome, nome))) { avisar('Já existe uma categoria com esse nome.', 'erro'); return; }
      const r = salvarCategoria({ id: c?.id, nome, subcategorias: [...form.querySelectorAll('[data-sub]')].map((s) => s.dataset.sub) }, lista);
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      r.doc.icone = form.querySelector('[name=icone]:checked')?.value || 'etiqueta';
      const antigos = c && c.nome !== r.doc.nome && form.elements.antigos?.checked
        ? [...dados.brutos.despesas.values()].filter((d) => d.categoria === c.nome).map((d) => ({ ...d, categoria: r.doc.nome })) : [];
      const ok = await gravar(async () => {
        await gravarCategorias(dados, { docs: [r.doc] }, CATEGORIAS_PADRAO);
        await gravarMudancas(dados, { docs: antigos });
      }, c ? 'Categoria salva.' : 'Categoria criada.');
      if (ok) { folha.fechar(); desenhar(); }
    });
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-nova')) abrir(null);
    else if (b.dataset.categoria) abrir(listaDeCategorias(dados).find((c) => String(c.id) === b.dataset.categoria));
    else if (b.dataset.sugestao) adicionar(faltando(dados).filter((c) => c.id === b.dataset.sugestao));
    else if (b.hasAttribute('data-todas')) adicionar(faltando(dados));
  });
  desenhar();
}
