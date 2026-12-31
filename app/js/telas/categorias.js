// Categorias: ver, criar, editar e apagar, com ícone e subcategorias.
// Gravação só por dados/gravacao.js (backup antes), no formato do app atual.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha, campoMoeda } from '../ui/campos.js';
import { definirTeto } from '../motor/mes.js';
import { formatarMoeda, paraNumero } from '../motor/dinheiro.js';
import { salvarCategoria } from '../motor/ajustes.js';
import { listaDeCategorias, iconeDaCategoria, iconeDaSubcategoria, CATEGORIAS_PADRAO } from '../dados/categorias.js';
import { GRUPOS_DE_ICONES, nomeDoIcone } from '../ui/icones-categorias.js';
import { gravarCategorias, gravarMudancas, gravarRaiz } from '../dados/gravacao.js';

const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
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
    <input type="search" class="cat-busca--tela" data-busca-cat placeholder="Buscar categoria ou subcategoria" aria-label="Buscar categoria ou subcategoria" autocomplete="off" enterkeyhint="search">
    <div class="cat-nada" data-nada-cat hidden><p class="suave pequeno">Nada com esse nome.</p>
      <button type="button" class="botao botao--vidro" data-criar-busca><span class="rot">Criar categoria</span></button></div>
    <ul class="cat-lista">${cats.map((c) => html`<li data-nomes="${[c.nome, ...(c.subcategorias || [])].join(' | ')}"><button type="button" class="cat-item" data-categoria="${c.id}">
      <span class="cat-ic">${icone(iconeDaCategoria(c), 20)}</span>
      <span class="cat-item__texto"><b>${c.nome}</b><small>${dados.orcamentos?.[c.nome] > 0 ? `Limite de ${formatarMoeda(dados.orcamentos[c.nome])} por mês · ` : ''}${c.subcategorias?.length ? c.subcategorias.join(', ') : 'Sem subcategorias'}</small></span>${icone('seta', 16)}</button></li>`)}
    </ul>
    ${novas.length ? html`<h2 class="cat-sub">Sugestões para adicionar</h2>
      <div class="cat-sugestoes">${novas.map((s) => html`<button type="button" data-sugestao="${s.id}">${icone(s.icone, 16)}<span class="rot">${s.nome}</span></button>`)}</div>
      <button type="button" class="botao botao--vidro" data-todas><span class="rot">Adicionar todas</span></button>` : ''}
  </section>`;
}

// `proprio`: o ícone que a pessoa escolheu; sem ele, o app escolhe pelo nome
const pilha = (c, s, proprio = c?.iconesSub?.[s] || '') => html`<span class="cat-pilha" data-sub="${s}" data-icone="${proprio}">
  <button type="button" class="cat-pilha__nome" data-trocar aria-label="Trocar o ícone de ${s}"><span data-desenho>${icone(proprio || iconeDaSubcategoria(c, s), 16)}</span>${s}${icone('editar', 12)}</button>
  <button type="button" data-tirar aria-label="Tirar ${s}">${icone('fechar', 14)}</button></span>`;

// o mesmo desenho aparecia em mais de um assunto: fica no primeiro, com as palavras de todos
const ICONES_SEM_REPETIR = (() => {
  const visto = new Map();
  return GRUPOS_DE_ICONES.map(([assunto, itens]) => [assunto, itens.filter(([i, palavras]) => {
    const antes = visto.get(i);
    if (antes) { antes[1] += ` ${palavras} ${assunto}`; return false; }
    const par = [i, palavras];
    visto.set(i, par);
    return true;
  }).map(([i]) => visto.get(i))]);
})();

const seletor = (atual) => html`
  <button type="button" class="cat-escolhido" data-abrir-icones aria-expanded="false"><span class="cat-ic" data-previa>${icone(atual, 20)}</span><span>Trocar o ícone</span>${icone('seta', 16)}</button>
  <div data-grade hidden>
  <input type="search" class="cat-busca" placeholder="Buscar ícone" aria-label="Buscar ícone" autocomplete="off" enterkeyhint="search">
  <div class="cat-icones" role="radiogroup" aria-label="Ícone">${ICONES_SEM_REPETIR.map(([assunto, itens]) => html`
    <section data-grupo="${assunto}"><h3>${assunto}</h3><div>${itens.map(([i, palavras]) => html`
      <label data-palavras="${palavras}" data-nome="${nomeDoIcone(palavras)}" title="${nomeDoIcone(palavras)}"><input type="radio" name="icone" value="${i}" ${i === atual ? 'checked' : ''} aria-label="${nomeDoIcone(palavras)}"><span>${icone(i, 22)}</span></label>`)}</div></section>`)}
    <p class="suave pequeno" data-nada hidden>Nenhum ícone com essa palavra.</p>
  </div></div>`;

function formulario(dados, c, nomeNovo = '') {
  const atual = c ? iconeDaCategoria(c) : nomeNovo ? iconeDaCategoria({ nome: nomeNovo }) : 'l-tag';
  const usados = c ? dados.lancamentos.filter((l) => l.categoria === c.nome).length : 0;
  return html`
  <form class="form-lanc" data-form="${c?.id || ''}" novalidate>
    ${topoFolha(c ? 'Editar categoria' : 'Nova categoria')}
    <label class="campo"><span>Nome</span><input name="nome" value="${c?.nome || nomeNovo}" autocomplete="off" maxlength="40"></label>
    ${campoMoeda('limite', 'Limite por mês (opcional)', dados.orcamentos?.[c?.nome], { dica: 'A Análise mostra quanto do limite já foi usado em cada mês.', exemplo: 'Sem limite' })}
    <div class="campo"><span>Subcategorias</span>
      <div class="cat-pilhas" data-subs>${(c?.subcategorias || []).map((x) => pilha(c, x))}</div>
      <div class="cat-nova"><input name="novaSub" placeholder="Nova subcategoria" autocomplete="off" enterkeyhint="done" maxlength="40"><button type="button" data-por aria-label="Adicionar subcategoria">${icone('mais', 20)}</button></div>
      <small class="suave">Toque numa subcategoria para escolher o ícone dela.</small>
    </div>
    <div class="campo" data-seletor><span data-alvo-icone>Ícone da categoria</span>${seletor(atual)}</div>
    ${usados ? html`<label class="interruptor" data-antigos hidden><span><b>Renomear também o que já foi lançado</b><small>${usados} ${usados === 1 ? 'lançamento usa' : 'lançamentos usam'} “${c.nome}”. Ligado, passam a mostrar o nome novo; desligado, continuam com o antigo.</small></span><input type="checkbox" name="antigos" checked><i></i></label>` : ''}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${c ? 'Salvar' : 'Criar categoria'}</button>
      ${c ? html`<button type="button" class="botao botao--fantasma botao--perigo" data-apagar>${icone('lixeira', 16)}<span class="rot">Apagar categoria</span></button>` : ''}</div>
  </form>`;
}

/** No celular não há mouse: segurar o dedo num ícone mostra o nome, sem escolher. */
function nomesAoSegurar(raiz) {
  let espera = 0, aberto = null, segurou = false;
  const soltar = () => clearTimeout(espera);
  const esconder = () => { aberto?.classList.remove('cat-nome'); aberto = null; };
  raiz.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('label[data-nome]');
    segurou = false; esconder();
    if (!el || e.pointerType === 'mouse') return;
    espera = setTimeout(() => { segurou = true; aberto = el; el.classList.add('cat-nome'); setTimeout(esconder, 1800); }, 450);
  });
  for (const tipo of ['pointerup', 'pointercancel', 'pointerleave']) raiz.addEventListener(tipo, soltar);
  raiz.addEventListener('scroll', soltar, true);
  raiz.addEventListener('contextmenu', (e) => { if (e.target.closest('label[data-nome]')) e.preventDefault(); });
  raiz.addEventListener('click', (e) => { if (segurou && e.target.closest('label[data-nome]')) { e.preventDefault(); e.stopPropagation(); segurou = false; } }, true);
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

  raiz.addEventListener('input', (e) => {
    if (!e.target.matches('[data-busca-cat]')) return;
    const q = semAcento(e.target.value).trim();
    let achou = 0;
    for (const li of raiz.querySelectorAll('.cat-lista li')) { li.hidden = !!q && !semAcento(li.dataset.nomes).includes(q); if (!li.hidden) achou += 1; }
    raiz.querySelector('[data-nada-cat]').hidden = !!achou || !q;
    for (const el of raiz.querySelectorAll('.cat-sub, .cat-sugestoes, [data-todas]')) el.hidden = !!q;
  });

  function abrir(c, nomeNovo = '') {
    let apagando = false;
    let alvoIcone = null; // a subcategoria que está escolhendo ícone (null: a categoria)
    let daCategoria = c ? iconeDaCategoria(c) : nomeNovo ? iconeDaCategoria({ nome: nomeNovo }) : 'l-tag';
    let escolheu = !!c?.icone;
    const marcar = (i) => {
      folha.corpo.querySelectorAll('[name=icone]').forEach((r) => { r.checked = r.value === i; });
      folha.corpo.querySelector('[data-previa]').innerHTML = icone(i, 20).__html;
    };
    const grade = (aberta) => {
      folha.corpo.querySelector('[data-grade]').hidden = !aberta;
      folha.corpo.querySelector('[data-abrir-icones]').setAttribute('aria-expanded', String(aberta));
    };
    const mirar = (p) => {
      alvoIcone = p;
      folha.corpo.querySelectorAll('[data-sub]').forEach((x) => x.classList.toggle('cat-pilha--mira', x === p));
      folha.corpo.querySelector('[data-alvo-icone]').textContent = p ? `Ícone de ${p.dataset.sub}` : 'Ícone da categoria';
      marcar(p ? p.dataset.icone || iconeDaSubcategoria(c, p.dataset.sub) : daCategoria);
    };
    const folha = abrirFolha(formulario(dados, c, nomeNovo), {
      rotulo: c ? 'Editar categoria' : 'Nova categoria',
      aoClicar: async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-por')) { const nova = porSub(); if (nova) escolherPara(nova); }
        else if (b.hasAttribute('data-tirar')) { const p = b.closest('[data-sub]'); if (p === alvoIcone) mirar(null); p.remove(); }
        else if (b.hasAttribute('data-abrir-icones')) grade(folha.corpo.querySelector('[data-grade]').hidden);
        else if (b.hasAttribute('data-trocar')) escolherPara(b.closest('[data-sub]'));
        else if (b.hasAttribute('data-apagar')) {
          if (!apagando) { apagando = true; b.querySelector('.rot').textContent = 'Tocar de novo para apagar'; return; }
          const apagarTudo = async () => {
            await gravarCategorias(dados, { apagar: [c.id] }, CATEGORIAS_PADRAO);
            // o limite dela sai junto
            if (dados.orcamentos?.[c.nome] > 0) await gravarRaiz(dados, { orcamentos: definirTeto(dados.orcamentos, c.nome, 0) });
          };
          if (await gravar(apagarTudo, 'Categoria apagada. Os lançamentos continuam com o nome dela.')) { folha.fechar(); desenhar(); }
        }
      },
    });
    const form = folha.corpo.querySelector('form');
    nomesAoSegurar(form);
    const escolherPara = (p) => { mirar(p); grade(true); form.querySelector('[data-seletor]').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const porSub = () => {
      const v = form.elements.novaSub.value.trim();
      if (!v) return;
      const caixa = form.querySelector('[data-subs]');
      let nova = null;
      if (![...caixa.querySelectorAll('[data-sub]')].some((s) => igual(s.dataset.sub, v))) { caixa.insertAdjacentHTML('beforeend', pilha(c, v, '').__html); nova = caixa.lastElementChild; }
      form.elements.novaSub.value = '';
      return nova;
    };
    form.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.target.name === 'novaSub') { e.preventDefault(); const nova = porSub(); if (nova) escolherPara(nova); } else if (e.target.type === 'search') e.preventDefault();
    });
    form.addEventListener('change', (e) => {
      if (e.target.name !== 'icone') return;
      const i = e.target.value;
      if (!alvoIcone) { daCategoria = i; escolheu = true; marcar(i); grade(false); return; }
      alvoIcone.dataset.icone = i;
      alvoIcone.querySelector('[data-desenho]').innerHTML = icone(i, 16).__html;
      mirar(null);
      grade(false);
    });
    form.addEventListener('input', (e) => {
      if (e.target.name === 'nome') {
        const antigos = form.querySelector('[data-antigos]');
        if (antigos) antigos.hidden = e.target.value.trim() === c.nome || !e.target.value.trim();
        // categoria nova: o ícone acompanha o nome até a pessoa escolher um
        if (!c && !escolheu) { daCategoria = iconeDaCategoria({ nome: e.target.value }); if (!alvoIcone) marcar(daCategoria); }
      }
      if (e.target.type === 'search') {
        const q = semAcento(e.target.value);
        let total = 0;
        form.querySelectorAll('[data-grupo]').forEach((g) => {
          let n = 0;
          g.querySelectorAll('label').forEach((l) => { l.hidden = !!q && !semAcento(`${l.dataset.palavras} ${g.dataset.grupo}`).includes(q); if (!l.hidden) n += 1; });
          g.hidden = !n; total += n;
        });
        form.querySelector('[data-nada]').hidden = !!total;
      }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      porSub();
      const lista = listaDeCategorias(dados);
      const nome = form.elements.nome.value.trim();
      if (c && lista.some((x) => x.id !== c.id && igual(x.nome, nome))) { avisar('Já existe uma categoria com esse nome.', 'erro'); return; }
      const r = salvarCategoria({ id: c?.id, nome, subcategorias: [...form.querySelectorAll('[data-sub]')].map((s) => s.dataset.sub) }, lista);
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      r.doc.icone = daCategoria;
      r.doc.iconesSub = Object.fromEntries([...form.querySelectorAll('[data-sub]')].filter((p) => p.dataset.icone).map((p) => [p.dataset.sub, p.dataset.icone]));
      const antigos = c && c.nome !== r.doc.nome && form.elements.antigos?.checked
        ? [...dados.brutos.despesas.values()].filter((d) => d.categoria === c.nome).map((d) => ({ ...d, categoria: r.doc.nome })) : [];
      const ok = await gravar(async () => {
        await gravarCategorias(dados, { docs: [r.doc] }, CATEGORIAS_PADRAO);
        await gravarMudancas(dados, { docs: antigos });
        // o limite acompanha o nome da categoria
        const limite = paraNumero(form.elements.limite.value || '0');
        let tetos = dados.orcamentos || {};
        if (c && c.nome !== r.doc.nome) tetos = definirTeto(tetos, c.nome, 0);
        tetos = definirTeto(tetos, r.doc.nome, limite);
        if (JSON.stringify(tetos) !== JSON.stringify(dados.orcamentos || {})) await gravarRaiz(dados, { orcamentos: tetos });
      }, c ? 'Categoria salva.' : 'Categoria criada.');
      if (ok) { folha.fechar(); desenhar(); }
    });
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-nova')) abrir(null);
    else if (b.hasAttribute('data-criar-busca')) abrir(null, raiz.querySelector('[data-busca-cat]').value.trim().slice(0, 40));
    else if (b.dataset.categoria) abrir(listaDeCategorias(dados).find((c) => String(c.id) === b.dataset.categoria));
    else if (b.dataset.sugestao) adicionar(faltando(dados).filter((c) => c.id === b.dataset.sugestao));
    else if (b.hasAttribute('data-todas')) adicionar(faltando(dados));
  });
  desenhar();
}
