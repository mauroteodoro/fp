// Modo viagem: orçamento separado, conversão de moeda, quanto dá por dia e os
// gastos por tipo. Regras em motor/viagem.js.
import { html, montar, avisar, seguro } from '../ui/dom.js';
import { vazio } from '../ui/vazio.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { folhaForm, campoMoeda, campoTexto, campoNumero, campoLista, topoFolha } from '../ui/campos.js';
import { MOEDAS, TIPOS_DE_GASTO, validarViagem, emReais, resumoDaViagem, gastosDaViagem, rateio, EU } from '../motor/viagem.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { paraNumero, formatarMoeda } from '../motor/dinheiro.js';
import { dataBR, lerDataBR } from '../motor/datas.js';
import { gravarRaiz, gravarLancamentos } from '../dados/gravacao.js';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const br = (s) => String(s).split('-').reverse().join('/');
const campoData = (nome, rotulo, v) => html`<label class="campo"><span>${rotulo}</span><input type="date" name="${nome}" value="${v || ''}"></label>`;

const linha = (l) => html`<li><span><b>${l.descricao}</b><small>${l.dataLancamento} · ${l.subcategoria || l.categoria}${l.naMoeda ? ` · ${l.naMoeda}` : ''}</small></span><span>${valor(paraNumero(l.valor))}</span><button type="button" class="botao-ic botao-ic--p" data-tirar="${l.id}" aria-label="Tirar ${l.descricao} da viagem">${icone('fechar', 14)}</button></li>`;

/** Dividir com o grupo: quem pagou quanto e quem passa dinheiro para quem. */
function blocoRateio(v, dados) {
  const r = rateio(v, dados.lancamentos);
  if (!r) return html`<a class="ini-mais viagem__dividir" href="#/rateio">Dividir com mais gente em Rateio</a>`;
  return html`<section class="viagem__rateio"><h3>Divisão do grupo</h3>
    <p class="suave pequeno">${valor(r.total)} no total, em partes iguais: ${valor(r.pessoas[0].parte)} para cada um.</p>
    <dl class="ini-conta-mes">${r.pessoas.map((p) => html`<div><dt>${p.nome} pagou</dt><dd>${valor(p.pagou)}</dd></div>`)}</dl>
    <ul>${r.acertos.length ? r.acertos.map((a) => html`<li><b>${a.de}</b> passa ${valor(a.valor)} para <b>${a.para === EU ? 'você' : a.para}</b></li>`) : html`<li>Ninguém deve nada.</li>`}</ul>
    ${(v.doGrupo || []).length ? html`<ul class="viagem__itens">${v.doGrupo.map((x) => html`<li><span><b>${x.descricao}</b><small>${x.quem} pagou</small></span><span>${valor(x.valor)}</span><button type="button" class="botao-ic botao-ic--p" data-tirar-grupo="${x.id}" aria-label="Tirar ${x.descricao}">${icone('fechar', 14)}</button></li>`)}</ul>` : ''}
    <button type="button" class="botao botao--sutil" data-gasto-grupo>Outra pessoa pagou</button></section>`;
}

function tela(dados, v, hoje) {
  if (!v) {
    return vazio({ ic: 'mala', titulo: 'Quanto dá para gastar por dia?', texto: 'Separe um orçamento para a viagem e informe a moeda de lá. O Vard mostra o que sobra para cada dia.', acao: { rotulo: 'Criar viagem', atributo: seguro('data-nova-viagem') } });
  }
  const r = resumoDaViagem(v, dados.lancamentos, hoje);
  const quando = r.fase === 'antes' ? `${r.total} dias de viagem` : r.fase === 'depois' ? 'Viagem encerrada' : `${r.restam} ${r.restam === 1 ? 'dia' : 'dias'} pela frente`;
  return html`
    <div class="viagem__topo"><h2>${v.nome}</h2><button type="button" class="ini-mais" data-editar-viagem>Editar</button></div>
    <p class="suave pequeno">${br(v.inicio)} a ${br(v.fim)} · ${quando}${v.moeda !== 'BRL' ? ` · 1 ${v.moeda} = ${formatarMoeda(paraNumero(v.cotacao))}` : ''}</p>
    <div class="ext-saldo"><div class="ext-saldo__topo"><span>${r.resta >= 0 ? 'Ainda dá para gastar' : 'Passou do orçamento'}</span></div><div class="ext-saldo__valor ${r.resta < 0 ? 'sai' : ''}">${valorGrande(Math.abs(r.resta))}</div></div>
    <div class="viagem__barra" aria-hidden="true"><i style="width:${Math.min(100, r.orcamento ? (r.gasto / r.orcamento) * 100 : 0)}%"></i></div>
    <p class="suave pequeno">Gasto ${valor(r.gasto)} de ${valor(r.orcamento)}${r.porDia ? html` · <b>${valor(r.porDia)} por dia</b>` : ''}</p>
    <div class="viagem__acoes"><button type="button" class="botao botao--branco" data-gasto-viagem>Anotar gasto</button><button type="button" class="botao botao--sutil" data-juntar>Juntar já lançado</button></div>
    ${blocoRateio(v, dados)}
    ${r.porTipo.length ? html`<ul class="viagem__tipos">${r.porTipo.map((t) => html`<li><span>${t.tipo}</span><span>${valor(t.valor)}</span></li>`)}</ul>` : ''}
    ${r.itens.length ? html`<ul class="viagem__itens">${[...r.itens].sort((a, b) => lerDataBR(b.dataLancamento) - lerDataBR(a.dataLancamento)).map(linha)}</ul>` : ''}`;
}

export function montarViagem(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let aberta = null; // id da viagem na tela; sem escolha, a mais nova
  const atual = () => (dados.viagens || []).find((v) => v.id === aberta) || (dados.viagens || []).at(-1) || null;
  const renderizar = () => {
    const v = atual();
    const outras = (dados.viagens || []).filter((x) => x.id !== v?.id);
    montar(raiz, html`<section class="extrato viagem">
      <header class="extrato__topo"><h1 class="extrato__titulo">Viagem</h1></header>
      ${tela(dados, v, new Date())}
      ${v ? html`<div class="viagem__outras">${[...outras].reverse().map((x) => html`<button type="button" class="ini-mais" data-ver="${x.id}">${x.nome}</button>`)}<button type="button" class="ini-mais" data-nova-viagem>Nova viagem</button></div>` : ''}
    </section>`);
  };
  const gravar = async (viagens, msg) => {
    try { await gravarRaiz(dados, { viagens }); avisar(msg, 'sucesso'); renderizar(); return true; } catch (e) {
      console.error('Vard: viagem', e);
      avisar('Não foi possível salvar. Nada foi alterado.', 'erro');
      return false;
    }
  };
  const salvarGastos = async (docs, msg) => {
    try { await gravarLancamentos(dados, docs); avisar(msg, 'sucesso'); renderizar(); return true; } catch (e) {
      console.error('Vard: viagem', e);
      avisar('Não foi possível salvar. Nada foi alterado.', 'erro');
      return false;
    }
  };
  const cru = (id) => dados.brutos.despesas.get(String(id));

  function formViagem(v) {
    const folha = abrirFolha(folhaForm('viagem', v ? 'Editar viagem' : 'Nova viagem', html`
      ${campoTexto('nome', 'Para onde', v?.nome, 'Viagem')}
      <div class="viagem__datas">${campoData('inicio', 'Ida', v?.inicio || iso(new Date()))}${campoData('fim', 'Volta', v?.fim)}</div>
      ${campoMoeda('orcamento', 'Quanto pretende gastar', v?.orcamento, { direto: true })}
      ${v?.pessoas?.length ? html`<label class="campo"><span>Dividir com (opcional)</span><input name="pessoas" value="${v.pessoas.join(', ')}" autocomplete="off" maxlength="200"></label>` : ''}
      ${campoLista('moeda', 'Moeda de lá', MOEDAS, v?.moeda || 'BRL')}
      ${campoNumero('cotacao', 'Cotação: 1 da moeda vale', v?.cotacao, 'reais', { exemplo: '5,40', dica: 'Só se a moeda não for o real. O app não busca cotação; use a que você pagou.' })}`,
    { rodape: v ? html`<button type="button" class="botao botao--sutil" data-apagar-viagem>Apagar viagem</button>` : '' }), { rotulo: 'Viagem' });
    let confirmou = false;
    folha.corpo.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-apagar-viagem]');
      if (!b) return;
      if (!confirmou) { confirmou = true; b.textContent = 'Tocar de novo para apagar (os lançamentos ficam)'; return; }
      aberta = null;
      if (await gravar(dados.viagens.filter((x) => x.id !== v.id), 'Viagem apagada.')) folha.fechar();
    });
    folha.corpo.addEventListener('submit', async (e) => {
      e.preventDefault();
      const el = e.target.elements;
      const novo = { id: v?.id || `v${Date.now()}`, nome: el.nome.value.trim(), inicio: el.inicio.value, fim: el.fim.value, orcamento: paraNumero(el.orcamento.value), moeda: el.moeda.value, cotacao: el.moeda.value === 'BRL' ? 1 : paraNumero(el.cotacao.value),
        pessoas: [...new Set((el.pessoas?.value || '').split(/,|;/).map((n) => n.trim().slice(0, 30)).filter((n) => n && n !== EU))].slice(0, 20), ...(v?.doGrupo ? { doGrupo: v.doGrupo } : {}) };
      const erro = validarViagem(novo);
      if (erro) { avisar(erro, 'erro'); return; }
      aberta = novo.id;
      const lista = v ? dados.viagens.map((x) => (x.id === v.id ? novo : x)) : [...(dados.viagens || []), novo];
      if (await gravar(lista, 'Viagem salva.')) folha.fechar();
    });
  }

  function formGasto(v) {
    const contas = [['', 'Escolha a conta'], ...dados.contas.map((c) => [c.id, c.nome])];
    const folha = abrirFolha(folhaForm('gasto-viagem', 'Gasto da viagem', html`
      ${campoNumero('valor', 'Valor', '', v.moeda === 'BRL' ? 'reais' : v.moeda, { exemplo: '0,00' })}
      ${campoTexto('descricao', 'O que foi', '', 'Almoço, metrô…')}
      ${campoLista('tipo', 'Tipo', [['', 'Escolha'], ...TIPOS_DE_GASTO.map((t) => [t, t])], '')}
      ${campoLista('conta', 'Saiu de qual conta', contas, '')}`,
    { previa: v.moeda !== 'BRL', intro: 'Entra como despesa paga hoje. Compra no cartão: lance como sempre e depois use “Juntar já lançado”.' }), { rotulo: 'Gasto da viagem' });
    folha.corpo.addEventListener('input', (e) => {
      const p = folha.corpo.querySelector('[data-previa]');
      if (p && e.target.name === 'valor') p.textContent = paraNumero(e.target.value) > 0 ? `Dá ${formatarMoeda(emReais(e.target.value, v))}` : '';
    });
    folha.corpo.addEventListener('submit', async (e) => {
      e.preventDefault();
      const el = e.target.elements;
      if (!el.tipo.value || !el.conta.value) { avisar(el.conta.value ? 'Escolha o tipo.' : 'Escolha a conta.', 'erro'); return; }
      const hoje = dataBR(new Date());
      const r = criarLancamento({ descricao: el.descricao.value.trim() || el.tipo.value, valor: emReais(el.valor.value, v), categoria: 'Viagem', subcategoria: el.tipo.value, contaId: el.conta.value, dataLancamento: hoje, vencimento: hoje, pago: true }, { perfil: dados.perfil });
      if (r.erro) { avisar(r.erro, 'erro'); return; }
      const extra = { viagem: v.id, ...(v.moeda === 'BRL' ? {} : { naMoeda: `${v.moeda} ${el.valor.value}` }) };
      if (await salvarGastos(r.docs.map((d) => ({ ...d, ...extra })), 'Gasto anotado.')) folha.fechar();
    });
  }

  const trocar = (v, muda, msg) => gravar(dados.viagens.map((x) => (x.id === v.id ? { ...v, ...muda } : x)), msg);
  function formGrupo(v) {
    const folha = abrirFolha(folhaForm('gasto-grupo', 'Outra pessoa pagou', html`
      ${campoLista('quem', 'Quem pagou', v.pessoas.map((n) => [n, n]), v.pessoas[0])}
      ${campoTexto('descricao', 'O que foi', '', 'Hotel, jantar…')}
      ${campoNumero('valor', 'Valor', '', v.moeda === 'BRL' ? 'reais' : v.moeda, { exemplo: '0,00' })}`,
    { intro: 'Só entra na divisão do grupo. Não sai das suas contas.' }), { rotulo: 'Outra pessoa pagou' });
    folha.corpo.addEventListener('submit', async (e) => {
      e.preventDefault();
      const el = e.target.elements;
      const quanto = emReais(el.valor.value, v);
      if (!(quanto > 0)) { avisar('Informe o valor.', 'erro'); return; }
      const item = { id: `g${Date.now()}`, quem: el.quem.value, descricao: el.descricao.value.trim() || 'Gasto do grupo', valor: quanto };
      if (await trocar(v, { doGrupo: [...(v.doGrupo || []), item] }, 'Anotado na divisão.')) folha.fechar();
    });
  }

  // o que já foi lançado perto das datas e ainda não é de viagem nenhuma (passagem comprada antes entra)
  function formJuntar(v) {
    const de = new Date(`${v.inicio}T00:00`); de.setDate(de.getDate() - 60);
    const ate = new Date(`${v.fim}T23:59`);
    const lista = dados.lancamentos.filter((l) => { const d = lerDataBR(l.dataLancamento); return d && d >= de && d <= ate && !l.viagem && l.natureza !== 'Receita' && !l.isTransferencia && !l.isAjuste; })
      .sort((a, b) => lerDataBR(b.dataLancamento) - lerDataBR(a.dataLancamento)).slice(0, 60);
    const folha = abrirFolha(html`${topoFolha('Juntar já lançado')}${lista.length ? html`<ul class="viagem__itens">${lista.map((l) => html`<li><span><b>${l.descricao}</b><small>${l.dataLancamento} · ${l.categoria}</small></span><span>${valor(paraNumero(l.valor))}</span><button type="button" class="ini-mais" data-juntar-id="${l.id}">Juntar</button></li>`)}</ul>` : html`<p class="suave">Não há despesa perto dessas datas.</p>`}`, { rotulo: 'Juntar já lançado' });
    folha.corpo.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-juntar-id]');
      if (!b) return;
      b.disabled = true;
      if (await salvarGastos([{ ...cru(b.dataset.juntarId), viagem: v.id }], 'Juntado à viagem.')) b.closest('li').remove(); else b.disabled = false;
    });
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const v = atual();
    if (b.hasAttribute('data-nova-viagem')) formViagem(null);
    else if (b.hasAttribute('data-editar-viagem')) formViagem(v);
    else if (b.hasAttribute('data-gasto-viagem')) formGasto(v);
    else if (b.hasAttribute('data-juntar')) formJuntar(v);
    else if (b.hasAttribute('data-gasto-grupo')) formGrupo(v);
    else if (b.dataset.tirarGrupo) trocar(v, { doGrupo: v.doGrupo.filter((x) => x.id !== b.dataset.tirarGrupo) }, 'Tirado da divisão.');
    else if (b.dataset.ver) { aberta = b.dataset.ver; renderizar(); }
    else if (b.dataset.tirar && gastosDaViagem(dados.lancamentos, v.id).some((l) => String(l.id) === b.dataset.tirar)) {
      const { viagem, naMoeda, ...doc } = cru(b.dataset.tirar);
      salvarGastos([{ ...doc, viagem: '' }], 'Tirado da viagem. O lançamento continua no Extrato.');
    }
  });
  renderizar();
}
