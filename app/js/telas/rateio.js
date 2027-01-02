// Grupo de rateio: viagem, churrasco, presente dividido. Vive separado do mês: nada entra
// no Extrato nem no "pode gastar", a não ser que a pessoa mande a parte dela. As contas
// estão em motor/rateio.js; os grupos ficam na conta de quem os criou.
import { html, montar, avisar, seguro } from '../ui/dom.js';
import { vazio } from '../ui/vazio.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { dobra } from '../ui/dobra.js';
import { abrirFolha } from '../ui/folha.js';
import { folhaForm, campoMoeda, campoTexto, campoSegmento, topoFolha } from '../ui/campos.js';
import { ligarGaleria } from '../ui/comprovantes.js';
import { legendaDoDocumento } from '../motor/documentos.js';
import { EU, MAX_PESSOAS, contasDoGrupo, partesDoGasto, salvarGrupo, salvarGasto } from '../motor/rateio.js';
import { rascunho } from '../motor/assistente.js';
import { botaoNota, blocoDeItens, lerNotaNaFolha, corrigirItens } from './nota.js';
import { paraNumero, formatarMoeda, formatarNumero } from '../motor/dinheiro.js';
import { dataBR } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';
import { abrirLancamento } from './lancamento.js';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const br = (s) => String(s || '').split('-').reverse().slice(0, 2).join('/');
const nomeDe = (n, minusculo = false) => (n === EU && minusculo ? 'você' : n);
const REGRA = 'Este grupo é separado das suas contas: nada daqui entra no Extrato nem no “pode gastar”, a não ser que você mande a sua parte.';

const cartao = (g) => { const c = contasDoGrupo(g); return html`<li><button type="button" class="grp-item" data-abrir="${g.id}"><span><b>${g.nome}</b><small>${g.pessoas.length} pessoas · ${g.gastos.length} ${g.gastos.length === 1 ? 'gasto' : 'gastos'}</small></span><b>${valor(c.total)}</b>${icone('seta', 16)}</button></li>`; };

function lista(grupos) {
  const vivos = grupos.filter((g) => !g.arquivado), velhos = grupos.filter((g) => g.arquivado);
  if (!grupos.length) return vazio({ ic: 'l-hand-coins', titulo: 'Dividir uma viagem ou um churrasco?', texto: 'Anote quem pagou cada coisa. O Vard divide por igual ou como vocês combinarem e diz quem passa quanto para quem.', acao: { rotulo: 'Criar grupo', atributo: seguro('data-novo-grupo') } });
  return html`<ul class="grp-lista">${[...vivos].reverse().map(cartao)}</ul>
    ${vivos.length ? '' : html`<p class="suave">Nenhum grupo aberto.</p>`}
    <button type="button" class="botao botao--branco grp-novo" data-novo-grupo><span class="rot">Criar grupo</span></button>
    ${velhos.length ? dobra('rateio-arquivados', 'Arquivados', String(velhos.length), html`<ul class="grp-lista">${[...velhos].reverse().map(cartao)}</ul>`) : ''}`;
}

const comoDividiu = (x, g) => {
  if (x.partes) return 'valores diferentes';
  const entre = x.entre ? g.pessoas.filter((n) => x.entre.includes(n)) : g.pessoas;
  return entre.length === g.pessoas.length ? 'por igual' : `entre ${entre.map((n) => nomeDe(n, true)).join(' e ')}`;
};

function grupoAberto(g) {
  const c = contasDoGrupo(g);
  return html`
    <div class="viagem__topo"><h2>${g.nome}</h2>${g.arquivado ? '' : html`<button type="button" class="ini-mais" data-editar-grupo>Editar</button>`}</div>
    <p class="suave pequeno">${g.pessoas.map((n) => n).join(', ')}</p>
    <section class="grp-bloco"><div class="grp-total"><span>Total do grupo</span><b>${valorGrande(c.total)}</b></div>
      ${c.orcamento ? html`<div class="viagem__barra" aria-hidden="true"><i style="width:${Math.min(100, (c.total / c.orcamento) * 100)}%"></i></div>
      <p class="suave pequeno">${c.resta >= 0 ? html`Restam ${valor(c.resta)} do orçamento de ${valor(c.orcamento)}.` : html`Passou ${valor(-c.resta)} do orçamento de ${valor(c.orcamento)}.`}</p>` : ''}
      <p class="grp-regra">${REGRA}</p></section>
    ${g.arquivado ? html`<p class="grp-regra">Grupo arquivado. Os números ficam aqui para consulta.</p><button type="button" class="botao botao--vidro" data-reabrir><span class="rot">Reabrir grupo</span></button>`
    : html`<div class="viagem__acoes"><button type="button" class="botao botao--branco" data-novo-gasto><span class="rot">Anotar gasto</span></button>${g.gastos.length ? html`<button type="button" class="botao botao--vidro" data-acertar><span class="rot">Acertar contas</span></button>` : ''}</div>`}
    ${g.gastos.length ? html`<h3 class="grp-titulo">Gastos</h3><ul class="grp-lista">${[...g.gastos].sort((a, b) => String(b.data).localeCompare(String(a.data))).map((x) => html`<li><button type="button" class="grp-item" data-gasto="${x.id}"><span><b>${x.descricao}</b><small>${br(x.data)} · ${nomeDe(x.quem)} pagou, ${comoDividiu(x, g)}${x.anexos?.length ? ' · com nota' : ''}</small></span><b>${valor(x.valor)}</b>${icone('seta', 16)}</button></li>`)}</ul>` : html`<p class="suave">Nenhum gasto ainda. Anote o primeiro.</p>`}`;
}

function acerto(g) {
  const c = contasDoGrupo(g), minha = c.minhaParte;
  return html`${topoFolha('Acertar contas')}
    <p class="suave pequeno">${g.nome}: ${valor(c.total)} em ${g.gastos.length} ${g.gastos.length === 1 ? 'gasto' : 'gastos'}.</p>
    <section class="grp-bloco"><h3>Quem passa para quem</h3>
      <ul class="grp-acertos">${c.acertos.length ? c.acertos.map((a) => html`<li><span><b>${nomeDe(a.de)}</b> passa para <b>${nomeDe(a.para, true)}</b></span><b>${valor(a.valor)}</b></li>`) : html`<li><span>Ninguém deve nada.</span></li>`}</ul>
      ${c.acertos.length ? html`<p class="suave pequeno">${c.acertos.length === 1 ? 'Uma transferência resolve tudo.' : `São ${c.acertos.length} transferências, o menor número possível${g.pessoas.length > 12 ? ' que o app encontrou' : ''}.`} O Vard não movimenta dinheiro: cada um faz o seu Pix.</p>` : ''}</section>
    <section class="grp-bloco"><h3>A conta de cada um</h3>
      <div class="grp-tabela" role="table"><div role="row"><span role="columnheader">Pessoa</span><span role="columnheader">Pagou</span><span role="columnheader">Parte</span></div>
      ${c.pessoas.map((p) => html`<div role="row"><b role="cell">${p.nome}</b><span role="cell">${valor(p.pagou)}</span><span role="cell">${valor(p.cabe)}</span></div>`)}</div></section>
    ${minha > 0 ? html`<section class="grp-bloco"><h3>Sua parte no Extrato</h3><p class="suave pequeno">${g.lancado ? html`Você já mandou ${valor(g.lancado)} para o Extrato.${Math.abs(g.lancado - minha) > 0.005 ? html` A sua parte agora é ${valor(minha)}: acerte o valor por lá.` : ''}` : html`Só entra se você quiser. Sua parte é ${valor(minha)}.`}</p>
      ${g.lancado ? '' : html`<button type="button" class="botao botao--vidro" data-para-extrato><span class="rot">Lançar minha parte no Extrato</span></button>`}</section>` : ''}
    <div class="folha__acoes"><button type="button" class="botao botao--branco" data-arquivar><span class="rot">Tudo certo, arquivar grupo</span></button></div>`;
}

const linhaPessoa = (n = '') => html`<div class="grp-pessoa"><input name="pessoa" data-antes="${n}" value="${n}" placeholder="Nome" maxlength="30" autocomplete="off" aria-label="Nome da pessoa"><button type="button" class="botao-ic botao-ic--p" data-tirar-pessoa aria-label="Tirar ${n || 'pessoa'}">${icone('fechar', 14)}</button></div>`;

export function montarRateio(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let aberto = location.hash.split('/')[2] || null;
  const grupos = () => dados.brutos.raiz.grupos || [];
  const atual = () => grupos().find((g) => g.id === aberto) || null;
  const renderizar = () => {
    const g = atual();
    montar(raiz, html`<section class="extrato rateio">
      <header class="extrato__topo"><h1 class="extrato__titulo">Rateio</h1></header>
      ${g ? html`<button type="button" class="ini-mais grp-todos" data-todos>Todos os grupos</button>${grupoAberto(g)}` : lista(grupos())}
    </section>`);
  };
  const gravar = async (novos, msg) => {
    try { await gravarRaiz(dados, { grupos: novos }); if (msg) avisar(msg, 'sucesso'); renderizar(); return true; } catch (e) {
      console.error('Vard: rateio', e);
      avisar('Não foi possível salvar. Nada foi alterado.', 'erro');
      return false;
    }
  };
  const trocar = (g, muda, msg) => gravar(grupos().map((x) => (x.id === g.id ? { ...x, ...muda } : x)), msg);
  /** Botão que só vale no segundo toque. */
  const confirmar = (b, texto) => { if (b.dataset.certeza) return true; b.dataset.certeza = '1'; b.querySelector('.rot').textContent = texto; return false; };

  function formGrupo(g) {
    const folha = abrirFolha(folhaForm('grupo', g ? 'Editar grupo' : 'Novo grupo', html`
      ${campoTexto('nome', 'Nome do grupo', g?.nome, 'Viagem para a praia')}
      ${campoMoeda('orcamento', 'Orçamento do grupo (opcional)', g?.orcamento || '', { direto: true })}
      <div class="campo"><span>Quem participa</span><p class="suave pequeno">Você já está dentro. As outras pessoas são só nomes: elas não precisam do Vard e não recebem nada.</p>
        <div data-pessoas>${(g?.pessoas.filter((n) => n !== EU) || ['', '']).map((n) => linhaPessoa(n))}</div>
        <button type="button" class="botao botao--vidro botao--p grp-mais" data-mais-pessoa><span class="rot">Adicionar pessoa</span></button></div>`,
    { rodape: g ? html`<button type="button" class="botao botao--vidro" data-apagar-grupo><span class="rot">Apagar grupo</span></button>` : '' }), { rotulo: 'Grupo' });
    folha.corpo.addEventListener('click', async (e) => {
      const caixa = folha.corpo.querySelector('[data-pessoas]');
      if (e.target.closest('[data-mais-pessoa]') && caixa.children.length < MAX_PESSOAS - 1) { caixa.insertAdjacentHTML('beforeend', linhaPessoa().__html); caixa.lastElementChild.querySelector('input').focus(); }
      e.target.closest('[data-tirar-pessoa]')?.parentElement.remove();
      const b = e.target.closest('[data-apagar-grupo]');
      if (b && confirmar(b, 'Tocar de novo para apagar') && await gravar(grupos().filter((x) => x.id !== g.id), 'Grupo apagado.')) { aberto = null; renderizar(); folha.fechar(); }
    });
    folha.corpo.addEventListener('submit', async (e) => {
      e.preventDefault();
      const el = e.target.elements;
      const r = salvarGrupo(g, { nome: el.nome.value, orcamento: paraNumero(el.orcamento.value || '0'), pessoas: [...folha.corpo.querySelectorAll('[name=pessoa]')].map((i) => ({ antes: i.dataset.antes, nome: i.value })) });
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      aberto = r.grupo.id;
      if (await gravar(g ? grupos().map((x) => (x.id === g.id ? r.grupo : x)) : [...grupos(), r.grupo], 'Grupo salvo.')) folha.fechar();
    });
  }

  function formGasto(g, x) {
    let anexos = x?.anexos || [], itens = x?.itens || [];
    const partes = x && partesDoGasto(x, g.pessoas), entre = x?.entre || g.pessoas;
    const folha = abrirFolha(folhaForm('gasto-rateio', x ? 'Editar gasto' : 'Novo gasto do grupo', html`${x ? '' : botaoNota()}
      ${campoMoeda('valor', 'Valor', x?.valor || '', { direto: true })}
      <div data-itens-nota>${itens.length ? blocoDeItens(itens, { editar: true }) : ''}</div>
      ${campoTexto('descricao', 'O que foi', x?.descricao, 'Mercado, pousada, gasolina')}
      <div class="campo"><span>Quem pagou</span><div class="grp-chips">${g.pessoas.map((n) => html`<label><input type="radio" name="quem" value="${n}" ${n === x?.quem ? 'checked' : ''}><span>${n}</span></label>`)}</div></div>
      <label class="campo"><span>Dia</span><input type="date" name="data" value="${x?.data || iso(new Date())}"></label>
      ${campoSegmento('Como dividir', 'modo', [['igual', 'Por igual'], ['valores', 'Valores diferentes']], x?.partes ? 'valores' : 'igual')}
      <div class="grp-divide" data-divide="igual"><p class="suave pequeno">Desmarque quem não entra neste gasto.</p>${g.pessoas.map((n) => html`<label class="grp-parte"><input type="checkbox" name="entre" value="${n}" ${entre.includes(n) ? 'checked' : ''}><b>${n}</b><span data-igual="${n}"></span></label>`)}</div>
      <div class="grp-divide" data-divide="valores">${g.pessoas.map((n) => html`<label class="grp-parte"><b>${n}</b><input name="parte" data-de="${n}" data-moeda inputmode="numeric" placeholder="0,00" autocomplete="off" value="${x?.partes && partes.get(n) ? formatarNumero(partes.get(n) / 100) : ''}"></label>`)}<p class="grp-falta" data-falta role="status"></p></div>
      <div class="campo"><span>Foto da nota (opcional)</span><div data-galeria></div></div>`,
    { rodape: x ? html`<button type="button" class="botao botao--vidro" data-apagar-gasto><span class="rot">Apagar gasto</span></button>` : '' }), { rotulo: 'Gasto do grupo' });
    const form = folha.corpo.querySelector('form');
    const redesenhar = ligarGaleria(folha.corpo, { uid: dados.uid, obter: () => anexos, definir: (l) => { anexos = l; },
      legenda: (a) => legendaDoDocumento(a, { descricao: form.elements.descricao.value.trim(), valor: form.elements.valor.value, dataLancamento: form.elements.data.value.split('-').reverse().join('/') }) });
    redesenhar?.();
    const ler = () => ({ descricao: form.elements.descricao.value, valor: paraNumero(form.elements.valor.value || '0'), quem: form.querySelector('[name=quem]:checked')?.value || '', data: form.elements.data.value, modo: form.querySelector('[name=modo]:checked').value,
      entre: [...form.querySelectorAll('[name=entre]:checked')].map((i) => i.value), partes: Object.fromEntries([...form.querySelectorAll('[name=parte]')].map((i) => [i.dataset.de, paraNumero(i.value || '0')])), anexos, itens });
    const mostrar = () => {
      const f = ler();
      for (const d of form.querySelectorAll('[data-divide]')) d.hidden = d.dataset.divide !== f.modo;
      const iguais = partesDoGasto({ valor: f.valor, entre: f.entre }, g.pessoas);
      for (const s of form.querySelectorAll('[data-igual]')) s.textContent = f.entre.includes(s.dataset.igual) ? formatarMoeda(iguais.get(s.dataset.igual) / 100) : 'fora';
      const falta = Math.round((f.valor - Object.values(f.partes).reduce((s, v) => s + v, 0)) * 100) / 100;
      form.querySelector('[data-falta]').textContent = !f.valor ? 'Informe o valor do gasto.' : falta > 0 ? `Faltam ${formatarMoeda(falta)} para dividir.` : falta < 0 ? `Passou ${formatarMoeda(-falta)} do valor.` : 'Fechou certinho.';
    };
    form.addEventListener('input', () => setTimeout(mostrar));
    form.addEventListener('change', mostrar);
    mostrar();
    const comItens = (lista) => { itens = lista; montar(form.querySelector('[data-itens-nota]'), itens.length ? blocoDeItens(itens, { editar: true }) : ''); };
    const porTotal = (total) => { if (total) { form.elements.valor.value = formatarNumero(total); form.elements.valor.dispatchEvent(new Event('input', { bubbles: true })); } };
    folha.corpo.addEventListener('click', async (e) => {
      const foto = e.target.closest('[data-nota]')?.dataset.nota;
      if (foto) lerNotaNaFolha(folha, dados, foto, ({ nota, arquivos }) => {
        comItens(nota.itens); porTotal(nota.total);
        if (!form.elements.descricao.value.trim()) form.elements.descricao.value = nota.loja || '';
        if (nota.data) form.elements.data.value = nota.data.split('/').reverse().join('-');
        if (arquivos.length) redesenhar.enviar(arquivos);
      }, { grupo: true });
      if (e.target.closest('[data-editar-itens]')) corrigirItens(folha, dados, { itens, total: paraNumero(form.elements.valor.value || '0') }, ({ nota }) => { comItens(nota.itens); porTotal(nota.total); });
      const b = e.target.closest('[data-apagar-gasto]');
      if (b && confirmar(b, 'Tocar de novo para apagar') && await trocar(g, { gastos: g.gastos.filter((y) => y.id !== x.id) }, 'Gasto apagado.')) folha.fechar();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = salvarGasto(x, ler(), g.pessoas);
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      if (await trocar(g, { gastos: x ? g.gastos.map((y) => (y.id === x.id ? r.gasto : y)) : [...g.gastos, r.gasto] }, 'Gasto salvo.')) folha.fechar();
    });
  }

  function abrirAcerto(g) {
    const folha = abrirFolha(acerto(g), { rotulo: 'Acertar contas', aoClicar: async (e) => {
      const b = e.target.closest('button');
      if (b?.hasAttribute('data-arquivar') && await trocar(g, { arquivado: true }, 'Grupo arquivado.')) folha.fechar();
      if (b?.hasAttribute('data-para-extrato')) {
        const parte = contasDoGrupo(g).minhaParte;
        const f = rascunho(dados, { natureza: 'Despesa', descricao: g.nome, valor: parte, data: dataBR(new Date()), pagoDito: true });
        folha.fechar();
        abrirLancamento(dados, { inicial: f, aoSalvar: () => trocar(g, { lancado: parte }) });
      }
    } });
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const g = atual();
    if (b.hasAttribute('data-novo-grupo')) formGrupo(null);
    else if (b.dataset.abrir) { aberto = b.dataset.abrir; renderizar(); scrollTo(0, 0); }
    else if (b.hasAttribute('data-todos')) { aberto = null; renderizar(); }
    else if (b.hasAttribute('data-editar-grupo')) formGrupo(g);
    else if (b.hasAttribute('data-novo-gasto')) formGasto(g, null);
    else if (b.dataset.gasto && !g.arquivado) formGasto(g, g.gastos.find((x) => x.id === b.dataset.gasto));
    else if (b.hasAttribute('data-acertar')) abrirAcerto(g);
    else if (b.hasAttribute('data-reabrir')) trocar(g, { arquivado: false }, 'Grupo reaberto.');
  });
  renderizar();
}
