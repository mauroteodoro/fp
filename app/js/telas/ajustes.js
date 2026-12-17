// Ajustes (Fase 7): perfil, categorias e checkpoints (backups).
// Gravação via dados/gravacao.js, com backup antes, no formato do app atual.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { preferenciaTema, escolherTema } from '../ui/tema.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { salvarPerfil, salvarCategoria } from '../motor/ajustes.js';
import { listaDeCategorias, CATEGORIAS_PADRAO } from '../dados/categorias.js';
import { gravarRaiz, gravarCategorias, listarBackups, criarBackupManual, apagarBackup, restaurarBackup, montarSnapshot, NOME_BACKUP_NORTE } from '../dados/gravacao.js';

const CIDADES = ['Iperó - SP', 'Sorocaba - SP'];
const segmento = (nome, opcoes, atual) => html`
  <div class="segmento" role="radiogroup">
    ${opcoes.map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="${nome}" value="${v}" ${v === atual ? 'checked' : ''}><span>${t}</span></label>`)}
  </div>`;
const fechar = html`<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button>`;

let backupsCache = null; // lista carregada sob demanda

export function telaAjustes(dados, usuario) {
  const p = dados.perfil;
  const pj = p.regime === 'PJ';
  const cats = [...listaDeCategorias(dados)].sort((a, b) => a.nome.localeCompare(b.nome));
  const inicial = (p.nome || usuario?.email || 'N').trim().charAt(0).toUpperCase();
  const linhas = [
    ['Regime', pj ? 'Autônomo (PJ)' : 'CLT'],
    [pj ? 'Faturamento' : 'Salário bruto', valor(paraNumero(p.salario))],
    pj ? null : ['Vale (adiantamento)', p.temVale === 'Não' ? 'Não recebe' : 'Recebe no dia 20'],
    ['Cidade (feriados)', p.cidade],
    pj ? null : ['Jornada', `${p.horas || 220} h/mês`],
    pj ? null : ['Dependentes', String(p.dependentes || 0)],
  ].filter(Boolean);
  return html`
  <section class="tela tela--ajustes">
    <h1 class="titulo">Ajustes</h1>
    <div class="ajustes-grade">
      <div class="planejar-col">
        <article class="vidro cartao">
          <header class="perfil-topo">
            <span class="avatar">${inicial}</span>
            <span class="perfil-topo__nome"><b>${p.nome || 'Sem nome'}</b><small class="suave">${usuario?.email || ''}</small></span>
            <button type="button" class="pilula pilula--vidro" data-editar-perfil>${icone('editar', 16)}<span class="rot">Editar</span></button>
          </header>
          <dl class="folha__campos">${linhas.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
        </article>

        <article class="vidro cartao">
          <header class="cartao__topo"><span class="cartao__titulo">${icone('sol', 18)}<span class="rot">Aparência</span></span></header>
          <div class="segmento segmento--tema" role="radiogroup" aria-label="Tema">
            ${[['claro', 'Claro', 'sol'], ['escuro', 'Escuro', 'lua'], ['sistema', 'Sistema', 'aparelho']].map(([v, t, ic]) => html`<label class="segmento__op"><input type="radio" name="tema" value="${v}" data-tema-op ${v === preferenciaTema() ? 'checked' : ''}><span>${icone(ic, 16)}<span class="rot">${t}</span></span></label>`)}
          </div>
          <p class="suave pequeno">Em Sistema, o Norte acompanha o modo claro ou escuro do celular ou do computador.</p>
        </article>

        <article class="vidro cartao">
          <header class="cartao__topo"><span class="cartao__titulo">${icone('documento', 18)}<span class="rot">Checkpoints</span></span>
            <button type="button" class="pilula pilula--branca" data-criar-backup>${icone('mais', 16)}<span class="rot">Criar agora</span></button></header>
          <p class="suave pequeno">Cópias de tudo (lançamentos, contas, categorias, perfil e holerite). O Norte faz uma automática por dia e uma antes de qualquer restauração.</p>
          <div data-backups>${listaBackupsHtml()}</div>
          <button type="button" class="botao botao--fantasma" data-baixar>${icone('externo', 16)}<span class="rot">Baixar uma cópia (arquivo .json)</span></button>
        </article>
      </div>

      <div class="planejar-col">
        <article class="vidro cartao">
          <header class="cartao__topo"><span class="cartao__titulo">${icone('alvo', 18)}<span class="rot">Categorias</span></span>
            <button type="button" class="pilula pilula--vidro" data-nova-categoria>${icone('mais', 16)}<span class="rot">Nova</span></button></header>
          <ul class="lista-cats">${cats.map((c) => html`
            <li><button type="button" data-categoria="${c.id}"><span><b>${c.nome}</b><small class="suave">${c.subcategorias?.length ? c.subcategorias.join(', ') : 'Sem subcategorias'}</small></span>${icone('seta', 16)}</button></li>`)}
          </ul>
        </article>

        <article class="vidro cartao">
          <a class="linha-ajuste" href="marca/identidade.html" target="_blank" rel="noopener">${icone('bussola', 18)}<span><b>Identidade visual</b><small class="suave">Marca, cores, tipos, ícones e componentes do Norte</small></span></a>
          <a class="linha-ajuste" href="../classico/" data-classico>${icone('externo', 18)}<span><b>Abrir o app clássico</b><small class="suave">A versão anterior, com os mesmos dados</small></span></a>
          <button type="button" class="linha-ajuste linha-ajuste--perigo" data-sair>${icone('sair', 18)}<span><b>Sair</b><small class="suave">${usuario?.email || ''}</small></span></button>
        </article>
      </div>
    </div>
  </section>`;
}

function listaBackupsHtml() {
  if (!backupsCache) return html`<p class="suave pequeno" data-carregando>Carregando…</p>`;
  if (!backupsCache.length) return html`<p class="suave pequeno">Nenhum checkpoint ainda.</p>`;
  return html`<ul class="lista-backups">${backupsCache.map((b) => html`
    <li>
      <span class="lista-backups__texto"><b>${b.data || '—'}</b><small class="suave">${b.nome}${b.nome === NOME_BACKUP_NORTE ? ' · protegido' : ''} · ${b.resumo?.despesas ?? '?'} lanç. · ${b.resumo?.contas ?? '?'} contas</small></span>
      <button type="button" class="pilula pilula--vidro" data-restaurar="${b.id}">Restaurar</button>
      ${b.nome === NOME_BACKUP_NORTE ? html`<span class="espaco-ic" title="Protegido: não pode ser apagado">${icone('alvo', 14)}</span>` : html`<button type="button" class="botao-ic botao-ic--p" data-apagar-backup="${b.id}" aria-label="Apagar checkpoint de ${b.data}">${icone('lixeira', 16)}</button>`}
    </li>`)}</ul>`;
}

// ---------- Folhas ----------

function formPerfil(p) {
  const pj = p.regime === 'PJ';
  return html`
  <form class="form-lanc" data-form-perfil novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">Perfil</span>${fechar}</header>
    <label class="campo"><span>Nome</span><input name="nome" value="${p.nome || ''}" autocomplete="name"></label>
    <div class="campo"><span>Regime</span>${segmento('regime', [['CLT', 'CLT'], ['PJ', 'Autônomo (PJ)']], pj ? 'PJ' : 'CLT')}</div>
    <div class="campo" data-so-clt ${pj ? 'hidden' : ''}><span>Recebe vale (adiantamento)?</span>${segmento('temVale', [['Sim', 'Sim, no dia 20'], ['Não', 'Não']], p.temVale === 'Não' ? 'Não' : 'Sim')}</div>
    <label class="campo"><span>Cidade (para os feriados)</span><select name="cidade">${CIDADES.map((c) => html`<option ${c === (p.cidade || CIDADES[0]) ? 'selected' : ''}>${c}</option>`)}</select></label>
    <label class="campo"><span data-rotulo-salario>${pj ? 'Faturamento mensal' : 'Salário bruto'}</span><div class="campo__caixa"><small>R$</small><input name="salario" inputmode="numeric" data-moeda value="${paraNumero(p.salario) ? formatarNumero(paraNumero(p.salario)) : ''}" placeholder="0,00"></div></label>
    <div class="duas" data-so-clt ${pj ? 'hidden' : ''}>
      <label class="campo"><span>Jornada</span><div class="campo__caixa"><input name="horas" inputmode="numeric" value="${p.horas || '220'}"><small>h/mês</small></div></label>
      <label class="campo"><span>Dependentes</span><div class="campo__caixa"><input name="dependentes" inputmode="numeric" value="${p.dependentes || '0'}"></div></label>
    </div>
    <p class="dica suave pequeno">Se o salário mudar, as projeções salvas a partir do mês seguinte ao que você está vendo recebem o novo valor. Se o vale mudar, as projeções são recalculadas, como no app atual.</p>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Salvar perfil</button></div>
  </form>`;
}

function formCategoria(c) {
  return html`
  <form class="form-lanc" data-form-categoria="${c?.id || ''}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${c ? 'Editar categoria' : 'Nova categoria'}</span>${fechar}</header>
    <label class="campo"><span>Nome</span><input name="nome" value="${c?.nome || ''}" autocomplete="off"></label>
    <div class="campo"><span>Subcategorias</span>
      <div class="subcats" data-subcats>${(c?.subcategorias || []).map((s) => subcat(s))}</div>
      <div class="campo__linha"><input name="novaSub" placeholder="Nova subcategoria" autocomplete="off" enterkeyhint="done"><button type="button" class="campo__acao" data-add-sub aria-label="Adicionar subcategoria">${icone('mais', 18)}</button></div>
    </div>
    ${c ? html`<p class="dica suave pequeno">Mudar o nome não muda os lançamentos antigos, que continuam com o nome anterior (como no app atual).</p>` : ''}
    <div class="folha__acoes">
      <button type="submit" class="botao botao--branco">${c ? 'Salvar categoria' : 'Criar categoria'}</button>
      ${c ? html`<button type="button" class="botao botao--fantasma botao--perigo" data-apagar-categoria="${c.id}">${icone('lixeira', 16)}<span class="rot">Apagar categoria</span></button>` : ''}
    </div>
  </form>`;
}
const subcat = (s) => html`<span class="subcat" data-sub="${s}">${s}<button type="button" data-tirar-sub aria-label="Tirar ${s}">${icone('fechar', 14)}</button></span>`;

function confirmar({ etiqueta, titulo, texto, botao, acao, id }) {
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--perigo">${etiqueta}</span>${fechar}</header>
  <h2 class="folha__titulo">${titulo}</h2>
  <p class="suave">${texto}</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--perigo-cheio" data-confirmar="${acao}" data-id="${id}">${botao}</button>
    <button type="button" class="botao botao--vidro" data-fechar>Voltar</button>
  </div>`;
}

// ---------- Interação ----------

const mascara = (input) => {
  const d = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  input.value = d ? formatarNumero(parseInt(d, 10) / 100) : '';
};

export function ligarAjustes(tela, dados, renderizar, signal) {
  let folha = null;
  let gravando = false;
  const cats = () => (dados.brutos.categorias.length ? dados.brutos.categorias : listaDeCategorias(dados));

  async function gravar(acao, mensagem) {
    if (gravando) return false;
    gravando = true;
    try { await acao(); if (mensagem) avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    } finally { gravando = false; }
  }

  async function carregarBackups() {
    try { backupsCache = await listarBackups(dados.uid); } catch (e) { console.error(e); backupsCache = []; }
    const alvo = tela.querySelector('[data-backups]');
    if (alvo) montar(alvo, listaBackupsHtml());
  }
  carregarBackups();

  const abrir = (conteudo, rotulo) => {
    if (folha && document.body.contains(folha.el)) { folha.trocar(conteudo); return; }
    folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
    folha.corpo.addEventListener('input', (e) => {
      if (e.target.matches('[data-moeda]')) mascara(e.target);
      if (e.target.name === 'regime') {
        const pj = e.target.value === 'PJ';
        folha.corpo.querySelectorAll('[data-so-clt]').forEach((el) => { el.hidden = pj; });
        folha.corpo.querySelector('[data-rotulo-salario]').textContent = pj ? 'Faturamento mensal' : 'Salário bruto';
      }
    });
    folha.corpo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.name === 'novaSub') { e.preventDefault(); adicionarSub(); } });
    folha.corpo.addEventListener('submit', aoEnviar);
  };

  function adicionarSub() {
    const input = folha?.corpo.querySelector('[name=novaSub]');
    const v = input?.value.trim();
    if (!v) return;
    const caixa = folha.corpo.querySelector('[data-subcats]');
    if (![...caixa.querySelectorAll('[data-sub]')].some((s) => s.dataset.sub.toLowerCase() === v.toLowerCase())) caixa.insertAdjacentHTML('beforeend', subcat(v).__html);
    input.value = '';
    input.focus();
  }

  async function aoEnviar(e) {
    e.preventDefault();
    const form = e.target;
    const botao = form.querySelector('[type=submit]');
    if (form.matches('[data-form-perfil]')) {
      const v = (n) => form.querySelector(`[name=${n}]:checked`)?.value ?? form.elements[n]?.value;
      const r = salvarPerfil({ nome: v('nome').trim(), regime: v('regime'), temVale: v('regime') === 'PJ' ? (dados.perfil.temVale || 'Sim') : v('temVale'), cidade: v('cidade'), salario: v('salario'), horas: v('horas'), dependentes: v('dependentes') },
        { perfil: dados.brutos.raiz.perfil || dados.perfil, configHolerite: dados.brutos.raiz.configHolerite || {}, saldoBaseMensal: dados.brutos.raiz.saldoBaseMensal || {} }, estado.ano, estado.mes);
      const campos = { perfil: r.perfil };
      if (r.mesesVale || r.mesesSalario) { campos.configHolerite = r.configHolerite; campos.saldoBaseMensal = r.saldoBaseMensal; }
      botao.disabled = true;
      if (await gravar(() => gravarRaiz(dados, campos), 'Perfil salvo.')) {
        dados.perfil = { ...dados.perfil, ...r.perfil };
        if (r.mesesVale) setTimeout(() => avisar(`${r.mesesVale} ${r.mesesVale === 1 ? 'projeção recalculada' : 'projeções recalculadas'} para o novo vale.`), 400);
        if (r.mesesSalario) setTimeout(() => avisar(`${r.mesesSalario} ${r.mesesSalario === 1 ? 'projeção futura recebeu' : 'projeções futuras receberam'} o novo salário.`), 800);
        folha?.fechar(); renderizar();
      } else botao.disabled = false;
    } else if (form.dataset.formCategoria !== undefined) {
      const id = form.dataset.formCategoria || null;
      const subs = [...form.querySelectorAll('[data-sub]')].map((s) => s.dataset.sub);
      const pendente = form.elements.novaSub.value.trim();
      if (pendente) subs.push(pendente);
      const r = salvarCategoria({ id, nome: form.elements.nome.value, subcategorias: subs }, cats());
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      botao.disabled = true;
      if (await gravar(() => gravarCategorias(dados, { docs: [r.doc] }, CATEGORIAS_PADRAO), id ? 'Categoria salva.' : 'Categoria criada.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    }
  }

  async function aoClicarFolha(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (b.hasAttribute('data-add-sub')) adicionarSub();
    else if (b.hasAttribute('data-tirar-sub')) b.closest('[data-sub]').remove();
    else if (d.apagarCategoria) {
      const c = cats().find((x) => x.id === d.apagarCategoria);
      abrir(confirmar({ etiqueta: 'Apagar categoria', titulo: `Apagar "${c.nome}"?`, texto: 'Os lançamentos com esta categoria não são apagados e continuam com o nome dela. Um backup é feito antes.', botao: 'Apagar categoria', acao: 'categoria', id: c.id }), 'Apagar categoria');
    } else if (d.confirmar === 'categoria') {
      b.disabled = true;
      if (await gravar(() => gravarCategorias(dados, { apagar: [d.id] }, CATEGORIAS_PADRAO), 'Categoria apagada.')) { folha?.fechar(); renderizar(); } else b.disabled = false;
    } else if (d.confirmar === 'restaurar') {
      b.disabled = true;
      b.textContent = 'Restaurando…';
      if (await gravar(() => restaurarBackup(dados, d.id), 'Checkpoint restaurado. Recarregando…')) setTimeout(() => location.reload(), 900);
      else { b.disabled = false; b.textContent = 'Restaurar'; }
    } else if (d.confirmar === 'apagar-backup') {
      b.disabled = true;
      if (await gravar(() => apagarBackup(dados, d.id), 'Checkpoint apagado.')) { folha?.fechar(); await carregarBackups(); } else b.disabled = false;
    }
  }

  tela.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-editar-perfil],[data-nova-categoria],[data-categoria],[data-criar-backup],[data-restaurar],[data-apagar-backup],[data-baixar]');
    if (!b) return;
    const d = b.dataset;
    if (b.hasAttribute('data-editar-perfil')) abrir(formPerfil(dados.perfil), 'Perfil');
    else if (b.hasAttribute('data-nova-categoria')) abrir(formCategoria(null), 'Nova categoria');
    else if (d.categoria) abrir(formCategoria(cats().find((c) => c.id === d.categoria)), 'Categoria');
    else if (b.hasAttribute('data-criar-backup')) {
      b.disabled = true;
      if (await gravar(() => criarBackupManual(dados), 'Checkpoint criado.')) await carregarBackups();
      b.disabled = false;
    } else if (d.restaurar) {
      const bk = backupsCache.find((x) => x.id === d.restaurar);
      abrir(confirmar({ etiqueta: 'Restaurar checkpoint', titulo: `Voltar para ${bk.data}?`, texto: 'Lançamentos, categorias, perfil, holerite e orçamentos voltam a ser como estavam neste checkpoint. Os saldos iniciais das contas não mudam. Antes, o Norte guarda um checkpoint de segurança do estado de agora, para você poder desfazer.', botao: 'Restaurar', acao: 'restaurar', id: bk.id }), 'Restaurar');
    } else if (d.apagarBackup) {
      const bk = backupsCache.find((x) => x.id === d.apagarBackup);
      abrir(confirmar({ etiqueta: 'Apagar checkpoint', titulo: `Apagar o checkpoint de ${bk.data}?`, texto: 'Esta cópia some para sempre. Seus dados de agora não mudam.', botao: 'Apagar checkpoint', acao: 'apagar-backup', id: bk.id }), 'Apagar checkpoint');
    } else if (b.hasAttribute('data-baixar')) {
      const blob = new Blob([JSON.stringify(montarSnapshot(dados), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      const h = new Date();
      a.download = `norte-copia-${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  }, { signal });
  tela.addEventListener('change', (e) => {
    if (!e.target.matches('[data-tema-op]')) return;
    const r = e.target.closest('label').getBoundingClientRect();
    escolherTema(e.target.value, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }, { signal });
  signal.addEventListener('abort', () => { folha?.fechar(); });
}
