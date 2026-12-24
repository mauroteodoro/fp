// O que chegou do banco: o aviso no alto da Carteira, a lista para confirmar e a
// tela que ensina a ligar o app Atalhos. Nada vira lançamento sem um toque.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { selo } from '../ui/selo.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { nomeMesCurto } from '../motor/datas.js';
import { FORMAS } from '../motor/cartoes.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { prepararChegadas } from '../motor/notificacao.js';
import { gravarMudancas } from '../dados/gravacao.js';
import { chaveDaCaixa, enderecoDaCaixa, ligarCaixa, desligarCaixa, lerCaixa, tirarDaCaixa, deixarNaCaixa } from '../dados/caixa.js';
import { abrirLancamento } from './lancamento.js';

let itens = [];      // o que está na caixa
let dono = null;
let ultimaLeitura = 0;
const ESPERA = 20 * 1000;
const resolvidas = new Set(); // já lançadas ou ignoradas: não voltam se a leitura vier atrasada

/** Busca o que chegou. Devolve true se a lista mudou. Sem conexão ou sem regra, fica quieta. */
export async function buscarChegadas(dados, { agora = false } = {}) {
  if (dono !== dados) { dono = dados; itens = []; ultimaLeitura = 0; }
  if (!chaveDaCaixa(dados) || (!agora && Date.now() - ultimaLeitura < ESPERA)) return false;
  ultimaLeitura = Date.now();
  try {
    const antes = itens.map((i) => i.id).join();
    const novos = (await lerCaixa(dados)).filter((i) => !resolvidas.has(i.id));
    if (dono !== dados) return false;
    const { descartar } = prepararChegadas(novos, dados);
    itens = novos.filter((i) => !descartar.includes(i.id));
    descartar.forEach((id) => { resolvidas.add(id); tirarDaCaixa(dados, id).catch(() => {}); });
    return itens.map((i) => i.id).join() !== antes;
  } catch (e) {
    console.warn('Norte: caixa de notificações', e?.status || e);
    return false;
  }
}

const daVez = (dados) => (dono === dados ? prepararChegadas(itens, dados).lista : []);

/** O aviso no alto da Carteira, ou vazio. */
export function avisoChegadas(dados) {
  const n = daVez(dados).length;
  return n ? html`<div class="cheg-aviso"><button type="button" data-chegadas><span class="cheg-aviso__ic">${icone('sino', 20)}</span>
    <span><b>${n === 1 ? '1 movimento do banco' : `${n} movimentos do banco`}</b><small>Toque para conferir e lançar</small></span>${icone('seta', 16)}</button></div>` : '';
}

const hora = (d) => `${d.getDate()} ${nomeMesCurto(d.getMonth())}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;

function linha(dados, x) {
  const { f } = x;
  const conta = dados.contas.find((c) => c.id === f.contaId)?.nome || '';
  const entra = f.natureza === 'Receita';
  return html`<li class="cheg" data-id="${x.id}">
    <div class="cheg__topo">${selo(x.banco || 'outros')}<span class="cheg__txt"><b>${f.descricao}</b>
      <small>${[f.categoria, conta, FORMAS[f.forma], f.parcelas > 1 ? `${f.parcelas}x` : '', hora(x.quando)].filter(Boolean).join(' · ')}</small></span>
      <b class="${entra ? 'entra' : 'sai'}">${entra ? '+' : '−'}${valor(f.valor)}</b></div>
    ${x.avisos.map((a) => html`<p class="cheg__alerta">${icone('alerta', 14)} ${a}</p>`)}
    <p class="cheg__original">“${x.texto.replace(/ \| /g, ': ')}”</p>
    <div class="cheg__acoes"><button type="button" class="botao botao--branco botao--p" data-lancar><span class="rot">Lançar</span></button>
      <button type="button" class="botao botao--vidro botao--p" data-editar><span class="rot">Editar</span></button>
      <button type="button" class="botao botao--fantasma botao--p" data-ignorar><span class="rot">Ignorar</span></button></div></li>`;
}

export function abrirChegadas(dados, { aoMudar } = {}) {
  let ocupado = false;
  const conteudo = () => {
    const lista = daVez(dados);
    const certas = lista.filter((x) => !x.avisos.length);
    return html`${topoFolha('Chegou do banco')}
      ${lista.length ? html`<ul class="cheg-lista">${lista.map((x) => linha(dados, x))}</ul>` : html`<p class="suave">Tudo conferido.</p>`}
      ${certas.length > 1 ? html`<div class="folha__acoes"><button type="button" class="botao botao--branco" data-lancar-todas>Lançar ${certas.length === lista.length ? 'todos' : `os ${certas.length} sem dúvida`}</button></div>` : ''}`;
  };
  const resolver = (id) => {
    resolvidas.add(id);
    itens = itens.filter((i) => i.id !== id);
    tirarDaCaixa(dados, id).catch((e) => console.warn('Norte: caixa', e?.code || e));
  };
  const lancar = async (xs) => {
    const docs = xs.flatMap((x, i) => {
      const r = criarLancamento(x.f, { perfil: dados.perfil, idBase: Date.now() + i * 1000 });
      if (r.erro) throw new Error(r.erro);
      return r.docs;
    });
    await gravarMudancas(dados, { docs });
    xs.forEach((x) => resolver(x.id));
  };
  const depois = () => { aoMudar?.(); if (daVez(dados).length) folha.refazer(); else folha.fechar(); };

  const folha = abrirFolha(conteudo, {
    rotulo: 'Chegou do banco',
    aoClicar: async (e) => {
      const b = e.target.closest('[data-lancar],[data-editar],[data-ignorar],[data-lancar-todas]');
      if (!b || ocupado) return;
      const lista = daVez(dados);
      const x = lista.find((y) => y.id === b.closest('.cheg')?.dataset.id);
      if (b.hasAttribute('data-editar')) {
        abrirLancamento(dados, { modo: x.f.natureza === 'Receita' ? 'entrada' : 'saida', inicial: x.f, sobre: true, aoSalvar: () => { resolver(x.id); aoMudar?.(); } });
        return;
      }
      if (b.hasAttribute('data-ignorar')) { resolver(x.id); depois(); return; }
      ocupado = true; b.disabled = true;
      try {
        const vao = x ? [x] : lista.filter((y) => !y.avisos.length);
        await lancar(vao);
        avisar(vao.length > 1 ? `${vao.length} lançamentos salvos.` : 'Lançamento salvo.', 'sucesso');
        depois();
      } catch (erro) {
        console.error('Norte: falha ao gravar', erro);
        avisar('Não foi possível salvar. Confira a conexão e tente de novo.', 'erro');
        b.disabled = false;
      } finally { ocupado = false; }
    },
  });
}

// ---------- Tela que ensina a ligar ----------

const copiavel = (rotulo, texto) => html`<div class="cheg-copia"><span><small>${rotulo}</small><code>${texto}</code></span>
  <button type="button" class="botao botao--vidro botao--p" data-copiar="${texto}"><span class="rot">Copiar</span></button></div>`;

const passos = (dados) => html`<ol class="cheg-passos">
  <li><b>Crie o atalho</b><p>No app Atalhos, toque em + e dê o nome Vard.</p></li>
  <li><b>Escolha quando ele roda</b><p>Na edição, abra Automação e escolha Notificação. Em App, marque os seus bancos. Em filtro, escolha Mensagem contém:</p>${copiavel('Filtro', 'R$')}</li>
  <li><b>Junte o texto</b><p>Adicione a ação Texto. Dentro dela, coloque as variáveis da notificação nesta ordem, separadas por uma barra em pé: App | Título | Mensagem.</p></li>
  <li><b>Mande para o Vard</b><p>Adicione a ação Obter Conteúdo de URL e cole o seu endereço:</p>${copiavel('Seu endereço (não mostre a ninguém)', enderecoDaCaixa(dados))}
    <p>Abra os detalhes da ação: Método POST e Corpo do Pedido JSON. Depois adicione, um dentro do outro:</p>
    ${copiavel('1. Dicionário com a chave', 'fields')}${copiavel('2. Dentro dele, Dicionário com a chave', 'texto')}${copiavel('3. Dentro dele, Texto com a chave', 'stringValue')}
    <p>No valor do último, escolha a variável Texto do passo 3.</p></li>
  <li><b>Deixe rodar sozinho</b><p>Nas informações do atalho, em Privacidade, ligue Permitir com a Tela Bloqueada. Em Biblioteca, Automação, confira se ela está ligada: ela nasce desligada.</p></li>
</ol>`;

export function montarNotificacoes(caixa, dados) {
  const raiz = document.createElement('div');
  caixa.replaceChildren(raiz);
  const desenhar = () => montar(raiz, html`<section class="inicio conf cheg-tela">
    <header class="extrato__topo"><h1 class="extrato__titulo">Notificações</h1></header>
    <p class="suave">O app Atalhos do iPhone (iOS 27 ou mais novo) manda para o Vard as notificações de compra e Pix. Elas aparecem na Carteira para você confirmar.</p>
    ${chaveDaCaixa(dados) ? html`${passos(dados)}
      <button type="button" class="botao botao--branco" data-testar>Testar o recebimento</button>
      <p class="suave pequeno" data-resultado role="status"></p>
      <div class="cheg-tela__fim"><button type="button" data-trocar>Trocar o endereço</button><button type="button" data-desligar>Desligar</button></div>`
      : html`<button type="button" class="botao botao--branco" data-ligar>Começar</button>`}
  </section>`);
  desenhar();

  const mudar = async (b, fazer, texto) => {
    b.disabled = true;
    try { await fazer(dados); avisar(texto, 'sucesso'); desenhar(); } catch (e) {
      console.error('Norte: falha ao gravar', e);
      avisar('Não foi possível salvar. Confira a conexão.', 'erro'); b.disabled = false;
    }
  };
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.copiar) {
      try { await navigator.clipboard.writeText(b.dataset.copiar); avisar('Copiado.', 'sucesso'); } catch { avisar('Não deu para copiar. Segure o dedo no texto.', 'erro'); }
    } else if (b.hasAttribute('data-ligar')) mudar(b, ligarCaixa, 'Endereço criado.');
    else if (b.hasAttribute('data-trocar')) mudar(b, ligarCaixa, 'Endereço trocado. Atualize o atalho.');
    else if (b.hasAttribute('data-desligar')) mudar(b, desligarCaixa, 'Desligado.');
    else if (b.hasAttribute('data-testar')) {
      const res = raiz.querySelector('[data-resultado]');
      b.disabled = true; res.textContent = 'Testando…';
      try {
        const id = await deixarNaCaixa(dados, 'Vard | Teste | Teste do Vard');
        const chegou = (await lerCaixa(dados)).some((i) => i.id === id);
        await tirarDaCaixa(dados, id);
        res.textContent = chegou ? 'Funcionou: o Vard está pronto para receber.' : 'O teste foi enviado, mas não chegou. Tente de novo.';
      } catch (erro) {
        console.warn('Norte: teste da caixa', erro?.status || erro);
        res.textContent = erro?.status === 403 ? 'O Vard ainda não tem permissão para receber: falta publicar a regra no Firebase.' : 'Não deu para testar agora. Confira a conexão.';
      } finally { b.disabled = false; }
    }
  });
}
