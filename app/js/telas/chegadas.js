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
import { chaveDaCaixa, ligarCaixa, desligarCaixa, lerCaixa, tirarDaCaixa, deixarNaCaixa } from '../dados/caixa.js';
import { abrirLancamento } from './lancamento.js';
import { guiaAtalhos, irParaPasso } from './guia-atalhos.js';

let itens = [];      // o que está na caixa
let dono = null;
let ultimaLeitura = 0;
const ESPERA = 20 * 1000;
const TESTE = 'Vard | Teste | '; // o que o próprio Vard manda ao conferir
const CONTATO = 'norte:atalho-contato'; // { chave, quando } do último envio do Atalhos
const resolvidas = new Set(); // já lançadas ou ignoradas: não voltam se a leitura vier atrasada

/** Guarda a hora do último envio do Atalhos, mesmo quando não é um movimento. */
function anotarContato(dados, recebidos) {
  const doAtalho = recebidos.filter((i) => !i.texto.startsWith(TESTE));
  if (doAtalho.length) localStorage.setItem(CONTATO, JSON.stringify({ chave: chaveDaCaixa(dados), quando: Math.max(...doAtalho.map((i) => +i.quando), ultimoContato(dados) || 0) }));
  return recebidos;
}
function ultimoContato(dados) {
  const c = JSON.parse(localStorage.getItem(CONTATO) || 'null');
  return c && c.chave === chaveDaCaixa(dados) ? c.quando : null;
}

/** Busca o que chegou. Devolve true se a lista mudou. Sem conexão ou sem regra, fica quieta. */
export async function buscarChegadas(dados, { agora = false } = {}) {
  if (dono !== dados) { dono = dados; itens = []; ultimaLeitura = 0; }
  if (!chaveDaCaixa(dados) || (!agora && Date.now() - ultimaLeitura < ESPERA)) return false;
  ultimaLeitura = Date.now();
  try {
    const antes = itens.map((i) => i.id).join();
    const novos = anotarContato(dados, await lerCaixa(dados)).filter((i) => !resolvidas.has(i.id));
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

export function montarNotificacoes(caixa, dados) {
  const raiz = document.createElement('div');
  caixa.replaceChildren(raiz);
  const desenhar = () => montar(raiz, html`<section class="inicio conf cheg-tela">
    <header class="extrato__topo"><h1 class="extrato__titulo">Notificações</h1></header>
    <p class="suave">O app Atalhos do iPhone (iOS 27 ou mais novo) manda para o Vard as notificações de compra e Pix. Elas aparecem na Carteira para você confirmar.</p>
    ${chaveDaCaixa(dados) ? html`<div data-guia-caixa>${guiaAtalhos(dados)}</div>
      <p class="suave pequeno" data-resultado role="status"></p>
      <div class="cheg-tela__fim"><button type="button" data-testar>Testar</button><button type="button" data-trocar>Trocar o endereço</button><button type="button" data-desligar>Desligar</button></div>`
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
    if (b.dataset.guia) {
      irParaPasso(b.dataset.guia);
      const guia = raiz.querySelector('[data-guia-caixa]');
      montar(guia, guiaAtalhos(dados));
      guia.querySelector('h2').focus({ preventScroll: true });
      if (guia.getBoundingClientRect().top < 80) guia.scrollIntoView();
    } else if (b.dataset.copiar) {
      try { await navigator.clipboard.writeText(b.dataset.copiar); avisar('Copiado.', 'sucesso'); } catch { avisar('Não deu para copiar. Segure o dedo no texto.', 'erro'); }
    } else if (b.hasAttribute('data-ligar')) mudar(b, ligarCaixa, 'Endereço criado.');
    else if (b.hasAttribute('data-trocar')) mudar(b, ligarCaixa, 'Endereço trocado. Atualize o atalho.');
    else if (b.hasAttribute('data-desligar')) mudar(b, desligarCaixa, 'Desligado.');
    else if (b.hasAttribute('data-testar')) {
      const res = raiz.querySelector('[data-resultado]');
      b.disabled = true; res.textContent = 'Conferindo…';
      try {
        const id = await deixarNaCaixa(dados, `${TESTE}Teste do Vard`);
        const recebidos = await lerCaixa(dados);
        await tirarDaCaixa(dados, id);
        anotarContato(dados, recebidos);
        const contato = ultimoContato(dados);
        res.textContent = !recebidos.some((i) => i.id === id) ? 'O teste foi enviado, mas não chegou. Tente de novo.'
          : contato ? `Tudo certo: o atalho falou com o Vard em ${hora(new Date(contato))}.`
            : 'O Vard está pronto para receber. O atalho ainda não mandou nada.';
      } catch (erro) {
        console.warn('Norte: teste da caixa', erro?.status || erro);
        res.textContent = erro?.status === 403 ? 'O Vard ainda não tem permissão para receber: falta publicar a regra no Firebase.' : 'Não deu para testar agora. Confira a conexão.';
      } finally { b.disabled = false; res.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }
  });
}
