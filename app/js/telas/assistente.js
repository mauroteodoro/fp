// A conversa com o assistente, numa folha. Entende no aparelho
// (motor/assistente.js); o que ele não souber vai para a IA (dados/ia.js), se a
// pessoa tiver ligado. Nada é gravado sem o toque em Confirmar.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { valoresOcultos } from '../ui/valores.js';
import { responder, rascunho, descreverRascunho, falar, SUGESTOES } from '../motor/assistente.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { gravarMudancas } from '../dados/gravacao.js';
import { perguntarIA, lembrar } from '../dados/ia.js';
import { tomAtual } from '../ui/tom.js';

const ler = (k, padrao) => { try { return localStorage.getItem(k) || padrao; } catch { return padrao; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

let conversa = { dono: null, falas: [], ctx: {} };
const ocultar = (t) => (valoresOcultos() ? t.replace(/R\$\s?-?[\d.]+(,\d{2})?/g, 'R$ •••') : t);

function cartaoConfirmar(dados, fala, i) {
  const f = fala.rascunho;
  if (fala.estado) return html`<p class="as-estado">${fala.estado === 'salvo' ? 'Salvo no extrato.' : 'Cancelado.'}</p>`;
  return html`<div class="as-conf">
    <dl>${descreverRascunho(dados, f).filter(([k]) => !['Categoria', 'Sai de', 'Entra em'].includes(k)).map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    <label><span>Categoria</span><select data-campo="categoria" data-i="${i}">${listaDeCategorias(dados).map((c) => html`<option ${c.nome === f.categoria ? 'selected' : ''}>${c.nome}</option>`)}</select></label>
    <label><span>${f.natureza === 'Receita' ? 'Entra em' : 'Sai de'}</span><select data-campo="contaId" data-i="${i}">${dados.contas.map((c) => html`<option value="${c.id}" ${c.id === f.contaId ? 'selected' : ''}>${c.nome}</option>`)}</select></label>
    <div class="as-conf__acoes">
      <button type="button" class="botao botao--branco botao--p" data-confirmar="${i}"><span class="rot">Confirmar</span></button>
      <button type="button" class="botao botao--vidro botao--p" data-cancelar="${i}"><span class="rot">Cancelar</span></button>
    </div>
  </div>`;
}

const balao = (dados, fala, i) => html`<li class="as-fala as-fala--${fala.de}">
  <p>${ocultar(fala.texto)}</p>${fala.rascunho ? cartaoConfirmar(dados, fala, i) : ''}</li>`;

export function abrirAssistente(dados, { aoMudar, sobre = false } = {}) {
  if (conversa.dono !== dados) conversa = { dono: dados, falas: [], ctx: {} };
  if (!conversa.falas.length) conversa.falas.push({ de: 'ele', texto: falar(tomAtual(), 'oi') });
  let ocupado = false;

  const ligada = () => ler('norte:ia', '') === '1';
  // depois de ligada, a explicação sai do caminho da conversa
  const chaveIA = () => html`<label class="interruptor as-ia"><span><b>Usar IA</b>${ligada() ? '' : html`<small>Para perguntas que o app não sabe responder sozinho. Vão a pergunta e um resumo em números para a Cloudflare, que não guarda nem treina com eles. Seu nome e e-mail não vão.</small>`}</span><input type="checkbox" data-ia ${ligada() ? 'checked' : ''}><i></i></label>`;
  const conteudo = () => html`
    <div class="as">
      ${topoFolha('Assistente')}
      <div data-ia-chave>${chaveIA()}</div>
      <ul class="as-falas" aria-live="polite"></ul>
      <div class="as-pe">
        <div class="as-sugestoes">${SUGESTOES.map((s) => html`<button type="button" data-sugestao="${s}">${s}</button>`)}</div>
        <form class="as-caixa"><input name="pergunta" autocomplete="off" enterkeyhint="send" placeholder="Pergunte ou diga um gasto" aria-label="Mensagem para o assistente" maxlength="300">
          <button type="submit" aria-label="Enviar">${icone('seta', 20)}</button></form>
      </div>
    </div>`;

  let folha = null;
  const desenhar = () => {
    montar(folha.corpo.querySelector('.as-falas'), html`${conversa.falas.map((f, i) => balao(dados, f, i))}${ocupado ? html`<li class="as-fala as-fala--ele"><p><span class="giro"></span></p></li>` : ''}`);
    const rolagem = folha.el.querySelector('.folha');
    rolagem.scrollTop = rolagem.scrollHeight;
  };

  async function enviar(texto) {
    if (ocupado || !texto.trim()) return;
    ocupado = true;
    conversa.falas.push({ de: 'voce', texto: texto.trim() });
    desenhar();
    const tom = tomAtual();
    // o app responde primeiro: é na hora, exato e não gasta a cota da IA
    const doApp = responder(texto, dados, { tom, ctx: conversa.ctx });
    // "e em fevereiro?" depois de uma resposta da IA é continuação da conversa com ela
    const segueIA = conversa.porIA && /^\s*(e|mas|ent[ãa]o|por ?qu[eê])\b/i.test(texto) && !doApp.rascunho;
    let r = null;
    if (ligada() && (!doApp.certo || segueIA)) {
      try { r = await perguntarIA(texto, { dados, tom }); } catch (e) {
        console.warn('Norte: IA', e?.code || e?.message);
        avisar(e?.code === 'cota' ? 'A IA grátis de hoje acabou e volta amanhã. Respondi pelo próprio app.' : 'A IA não respondeu. Respondi pelo próprio app.');
      }
    }
    conversa.porIA = !!r;
    if (!r) { r = doApp; conversa.ctx = r.ctx; if (ligada()) lembrar(dados, texto, r.texto); }
    conversa.falas.push({ de: 'ele', texto: r.texto, rascunho: r.rascunho });
    ocupado = false;
    if (folha.el.isConnected) desenhar();
  }

  async function confirmar(i, botao) {
    const fala = conversa.falas[i];
    if (ocupado || !fala?.rascunho || fala.estado) return;
    const r = criarLancamento(fala.rascunho, { perfil: dados.perfil });
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    ocupado = true; botao.disabled = true;
    try {
      await gravarMudancas(dados, { docs: r.docs });
      fala.estado = 'salvo';
      conversa.falas.push({ de: 'ele', texto: falar(tomAtual(), fala.rascunho.natureza === 'Receita' ? 'receita' : 'lancado') });
      aoMudar?.();
    } catch (e) {
      console.error('Norte: falha ao gravar', e);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
    } finally { ocupado = false; if (folha.el.isConnected) desenhar(); }
  }

  folha = abrirFolha(conteudo(), {
    sobre,
    rotulo: 'Assistente',
    aoClicar: (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.sugestao) enviar(b.dataset.sugestao);
      else if (b.dataset.confirmar) confirmar(Number(b.dataset.confirmar), b);
      else if (b.dataset.cancelar) { conversa.falas[Number(b.dataset.cancelar)].estado = 'cancelado'; desenhar(); }
    },
  });
  folha.el.querySelector('.folha').classList.add('folha--conversa');
  folha.corpo.addEventListener('submit', (e) => {
    e.preventDefault();
    const campo = e.target.elements.pergunta;
    const texto = campo.value;
    campo.value = '';
    enviar(texto);
  });
  folha.corpo.addEventListener('change', (e) => {
    const t = e.target;
    if (t.hasAttribute('data-ia')) { guardar('norte:ia', t.checked ? '1' : '0'); setTimeout(() => montar(folha.corpo.querySelector('[data-ia-chave]'), chaveIA()), 260); }
    else if (t.dataset.campo) {
      const fala = conversa.falas[Number(t.dataset.i)];
      const f = fala.rascunho;
      fala.rascunho = rascunho(dados, { ...f, data: f.dataLancamento, fixa: f.tipo === 'Recorrente', [t.dataset.campo]: t.value, ...(t.dataset.campo === 'categoria' ? { subcategoria: '' } : {}) });
      desenhar();
    }
  });
  desenhar();
}
