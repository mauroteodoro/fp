// A conversa com o assistente, numa folha. Entende no aparelho
// (motor/assistente.js); o que ele não souber vai para a IA (dados/ia.js), a não ser
// que a pessoa a desligue em Configurações. Nada é gravado sem o toque em Confirmar.
import { html, montar, avisar } from '../ui/dom.js';
import { semInternet } from '../ui/rede.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { valoresOcultos } from '../ui/valores.js';
import { responder, rascunho, descreverRascunho, falar, SUGESTOES } from '../motor/assistente.js';
import { arrumarFala } from '../motor/fala.js';
import { corrigirNomes } from '../motor/vocabulario.js';
import { perfilEm } from '../motor/fases.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { listaDeCategorias } from '../dados/categorias.js';
import { gravarMudancas } from '../dados/gravacao.js';
import { perguntarIA, transcrever, lembrar, iaLigada, voltaDaIA } from '../dados/ia.js';
import { memoria, recusar } from '../dados/memoria.js';
import { entender } from '../motor/entender.js';
import { tomAtual } from '../ui/tom.js';
import { ligarFala } from '../ui/falar.js';

const ler = (k, padrao) => { try { return localStorage.getItem(k) || padrao; } catch { return padrao; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

const MAXIMO = 1500; // letras de uma mensagem: cabe a fala mais longa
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

/** Só na última resposta do próprio app: se ele entendeu errado, a IA responde e ele aprende. */
const naoEraIsso = (fala, i) => (fala.pergunta && i === conversa.falas.length - 1 && iaLigada() && !voltaDaIA() ? html`<button type="button" class="as-nao" data-nao-era="${i}">Não era isso</button>` : '');
const balao = (dados, fala, i) => html`<li class="as-fala as-fala--${fala.de}">
  <p>${ocultar(fala.texto)}</p>${fala.rascunho ? cartaoConfirmar(dados, fala, i) : ''}${naoEraIsso(fala, i)}</li>`;

export function abrirAssistente(dados, { aoMudar, sobre = false } = {}) {
  if (conversa.dono !== dados) conversa = { dono: dados, falas: [], ctx: {} };
  if (!conversa.falas.length) conversa.falas.push({ de: 'ele', texto: falar(tomAtual(), 'oi') });
  let ocupado = false, voz = null;
  // antes da primeira pergunta, uma vez por aparelho: o que vai para a IA e onde desligar
  const avisarIA = iaLigada() && !ler('norte:ia-avisou', '');
  guardar('norte:ia-avisou', '1');

  const conteudo = () => html`
    <div class="as">
      ${topoFolha('Assistente')}
      <ul class="as-falas" aria-live="polite"></ul>
      ${avisarIA ? html`<p class="as-sobre-ia">Quando o app não sabe, a IA responde. Vão a pergunta e um resumo das suas contas, sem seu nome nem e-mail. Dá para desligar em Configurações.</p>` : ''}
      <div class="as-pe">
        <div class="as-sugestoes">${SUGESTOES.map((s, i) => (i === 0 && perfilEm(dados.perfil, new Date().getFullYear(), new Date().getMonth())?.regime === 'PJ' ? 'Quanto eu recebo este mês?' : s)).map((s) => html`<button type="button" data-sugestao="${s}">${s}</button>`)}</div>
        <form class="as-caixa">
          <div class="as-campo"><textarea name="pergunta" rows="1" autocomplete="off" enterkeyhint="send" placeholder="Pergunte ou diga um gasto" aria-label="Mensagem para o assistente" maxlength="${MAXIMO}"></textarea>
            <button type="button" class="as-mic" data-falar-aqui aria-label="Falar">${icone('microfone', 20)}</button></div>
          <button type="submit" class="as-enviar" aria-label="Enviar">${icone('seta', 20)}</button></form>
        <div class="as-voz" hidden></div>
      </div>
    </div>`;

  let folha = null;
  const desenhar = () => {
    montar(folha.corpo.querySelector('.as-falas'), html`${conversa.falas.map((f, i) => balao(dados, f, i))}${ocupado ? html`<li class="as-fala as-fala--ele"><p><span class="giro"></span></p></li>` : ''}`);
    if (conversa.falas.some((f) => f.de === 'voce')) folha.corpo.querySelector('.as-sobre-ia')?.remove();
    const rolagem = folha.el.querySelector('.folha');
    rolagem.scrollTop = rolagem.scrollHeight;
  };

  async function enviar(texto, { querIA = false } = {}) {
    texto = texto.trim();
    if (ocupado || !texto) return;
    ocupado = true;
    if (!querIA) conversa.falas.push({ de: 'voce', texto });
    desenhar();
    const tom = tomAtual();
    // o app responde primeiro: é na hora, exato e não gasta a cota da IA
    const opcoes = { tom, ctx: conversa.ctx };
    const doApp = querIA ? responder(texto, dados, opcoes) : entender(texto, dados, { ...opcoes, memoria: memoria() });
    // "e em fevereiro?" depois de uma resposta da IA é continuação da conversa com ela
    const segueIA = conversa.porIA && !conversa.ctx?.espera && /^\s*(e|mas|ent[ãa]o|por ?qu[eê])\b/i.test(texto) && !doApp.papo && !doApp.rascunho
      // "sim", "quero" e "não" depois da IA respondem ao que ela perguntou
      || conversa.porIA && !conversa.ctx?.espera && (doApp.papo === 'sim' || /^\s*n[ãa]o\W*$/i.test(texto));
    let r = null;
    if (iaLigada() && !voltaDaIA() && (querIA || !doApp.certo || segueIA)) {
      if (semInternet()) avisar('Sem internet, a IA não responde. Respondi pelo próprio app.');
      else try { r = await perguntarIA(texto, { dados, tom }); } catch (e) {
        console.warn('Norte: IA', e?.code || e?.message);
        avisar(e?.code === 'cota' ? `A IA de hoje acabou e volta às ${voltaDaIA()}. Até lá, respondo pelo próprio app.` : 'A IA não respondeu. Respondi pelo próprio app.');
      }
    }
    conversa.porIA = !!r;
    if (r) conversa.ctx = r.ctx || {};
    else { r = doApp; conversa.ctx = r.ctx || {}; r.doApp = true; lembrar(dados, texto, r.texto); }
    conversa.falas.push({ de: 'ele', texto: r.texto, rascunho: r.rascunho, pergunta: r.doApp && !r.conversa ? texto : '' });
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
    aoFechar: () => voz?.cancelar(),
    aoClicar: (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.sugestao) enviar(b.dataset.sugestao);
      else if (b.hasAttribute('data-falar-aqui')) falarAqui();
      else if (b.dataset.naoEra) {
        const { pergunta } = conversa.falas[Number(b.dataset.naoEra)];
        recusar(pergunta);
        enviar(pergunta, { querIA: true });
      } else if (b.dataset.confirmar) confirmar(Number(b.dataset.confirmar), b);
      else if (b.dataset.cancelar) { conversa.falas[Number(b.dataset.cancelar)].estado = 'cancelado'; desenhar(); }
    },
  });
  folha.el.querySelector('.folha').classList.add('folha--conversa');
  const pe = folha.corpo.querySelector('.as-pe');
  const campo = pe.querySelector('textarea');
  const ajustar = () => { campo.style.height = 'auto'; campo.style.height = `${campo.scrollHeight + 2}px`; };
  // a fala vira texto no campo, para conferir; quem envia é a pessoa
  voz = ligarFala(pe.querySelector('.as-voz'), {
    transcrever,
    aoMudar: (falando) => pe.classList.toggle('as-pe--voz', falando),
    aoTexto: (dito) => {
      const novo = corrigirNomes(arrumarFala(dito), dados);
      campo.value = [campo.value.trim(), novo].filter(Boolean).join(' ').slice(0, MAXIMO);
      ajustar();
      campo.scrollTop = campo.scrollHeight;
    },
    aoFalhar: (motivo) => { avisar(motivo); campo.focus(); },
    semCota: voltaDaIA,
  });
  function falarAqui() {
    if (!iaLigada()) { avisar('Falar por aqui usa a IA, que está desligada em Configurações. Use o microfone do teclado.'); campo.focus(); return; }
    if (semInternet()) { avisar('Sem internet não dá para falar por aqui. Use o microfone do teclado.'); campo.focus(); return; }
    voz.comecar();
  }
  campo.addEventListener('input', ajustar);
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); campo.form.requestSubmit(); } });
  folha.corpo.addEventListener('submit', (e) => {
    e.preventDefault();
    if (ocupado) return; // a resposta ainda vem: o texto fica no campo
    const texto = campo.value;
    campo.value = '';
    ajustar();
    enviar(texto);
  });
  folha.corpo.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.campo) {
      const fala = conversa.falas[Number(t.dataset.i)];
      const f = fala.rascunho;
      fala.rascunho = rascunho(dados, { ...f, data: f.dataLancamento, fixa: f.tipo === 'Recorrente', [t.dataset.campo]: t.value, ...(t.dataset.campo === 'categoria' ? { subcategoria: '' } : {}) });
      desenhar();
    }
  });
  desenhar();
}
