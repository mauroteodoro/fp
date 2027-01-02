// A conversa com o assistente, numa folha. Entende no aparelho
// (motor/assistente.js); o que ele não souber vai para a IA (dados/ia.js), a não ser
// que a pessoa a desligue em Ajustes. Nada é gravado sem o toque em Confirmar.
import { contar } from '../dados/uso.js';
import { comPonto } from '../motor/observacao.js';
import { telaDoAssunto, caminhoCerto } from '../motor/mapa.js';
import { conferirFalas, falasEmDia, marcaDosNumeros } from '../motor/emdia.js';
import { html, montar, avisar } from '../ui/dom.js';
import { semInternet } from '../ui/rede.js';
import { icone } from '../ui/icones.js';
import { abrirFolha, fecharFolha } from '../ui/folha.js';
import { topoFolha, botaoFechar } from '../ui/campos.js';
import { valoresOcultos } from '../ui/valores.js';
import { responder, rascunho, descreverRascunho, pedirConfirmacao, falar, dinheiro, SUGESTOES } from '../motor/assistente.js';
import { arrumarFala } from '../motor/fala.js';
import { corrigirNomes } from '../motor/vocabulario.js';
import { perfilEm } from '../motor/fases.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { listaDeCategorias, subcategoriaDeHoje } from '../dados/categorias.js';
import { gravarMudancas } from '../dados/gravacao.js';
import { perguntarIA, transcrever, lapidar, iaLigada, voltaDaIA, motivoDaCota, quantoResta, aoMudarCota, verCota } from '../dados/ia.js';
import { abrirLancamento } from './lancamento.js';
import { conversas, guardarConversa, apagarConversa, apagarConversas } from '../dados/conversas.js';
import { assuntoDaMesa, mensagensDe, respostaGuardada } from '../motor/conversas.js';
import { lerPedidoDeMudanca, resolverProposta, escoposDeApagar } from '../motor/mexer.js';
import { pareceFala, juntarLapidado } from '../motor/lapidar.js';
import { carregando } from '../ui/marca.js';
import { dataBR } from '../motor/datas.js';
import { memoria, recusar } from '../dados/memoria.js';
import { separarPergunta } from '../dados/ensino.js';
import { faixaEnsinar, tocarEnsinar } from './ensinar.js';
import { entender } from '../motor/entender.js';
import { tomAtual } from '../ui/tom.js';
import { ligarFala } from '../ui/falar.js';
import { formatarMoeda, paraNumero } from '../motor/dinheiro.js';
import { pendencias, oQueFalta, soODito, contasPorUso, cartoesPorUso, formasPorUso } from '../motor/pagamento.js';
import { FORMAS, contaDoCartao } from '../motor/cartoes.js';
import { assinaturas, perguntaDeUso } from '../motor/assinaturas.js';

import { perguntaDeCartao, resumoDoCartao } from '../motor/qualcartao.js';
import { opcoesDeCartao, listaDeOpcoes } from './qualcartao.js';
import { nomeDoCartao } from './cartoes.js';

const USO = 'norte:assinaturas-uso'; // { ultima, de: { id: quando } }
const lerUso = () => { try { return JSON.parse(localStorage.getItem(USO)) || {}; } catch { return {}; } };

/** "Você ainda usa?": discreto, no máximo a cada duas semanas (motor/assinaturas.js). */
function perguntaAssinatura(dados) {
  const x = perguntaDeUso(assinaturas(dados.lancamentos).itens, lerUso());
  return x ? html`<div class="as-uso" data-uso-caixa><span>Você ainda usa ${x.nome} (${formatarMoeda(x.mes)} por mês)?</span>
    <button type="button" data-uso="sim" data-id="${x.id}">Uso</button><button type="button" data-uso="nao" data-id="${x.id}">Não uso</button></div>` : '';
}

const ler = (k, padrao) => { try { return localStorage.getItem(k) || padrao; } catch { return padrao; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

const MAXIMO = 1500; // letras de uma mensagem: cabe a fala mais longa
const VOLTA = 6 * 36e5; // reabrir o app logo depois continua a conversa; mais tarde, começa outra
/** A revisão do texto é um extra: se demorar, vai como o app entendeu. */
const noTempo = (promessa, ms = 6000) => Promise.race([promessa, new Promise((_, falhar) => { setTimeout(() => falhar(new Error('demorou')), ms); })]);
const nova = (dono) => ({ id: `c${Date.now()}`, dono, falas: [], ctx: {} });
let conversa = nova(null);
const ocultar = (t) => (valoresOcultos() ? t.replace(/R\$\s?-?[\d.]+(,\d{2})?/g, 'R$ •••') : t);

const ESTADOS = { salvo: 'Salvo no extrato', cancelado: 'Cancelado.', trocado: 'Trocado pelo de baixo.' };
const estadoDe = (f) => (f.estado !== 'salvo' ? ESTADOS[f.estado] : `${{ apagar: 'Apagado do extrato', editar: 'Mudança salva no extrato' }[f.acao] || ESTADOS.salvo}${f.qual ? `: ${ocultar(f.qual)}` : ''}.`);
const linhaConf = ([k, v]) => html`<div><dt>${k}</dt><dd class="${String(v).includes('\n') ? 'topicos' : ''}">${v}</dd></div>`;
const acoes = (i, confirmar, classe = 'botao--branco', parado = false) => html`<div class="as-conf__acoes">
      <button type="button" class="botao ${classe} botao--p" data-confirmar="${i}" ${parado ? 'disabled' : ''}><span class="rot">${confirmar}</span></button>
      <button type="button" class="botao botao--vidro botao--p" data-cancelar="${i}"><span class="rot">Cancelar</span></button>
    </div>`;

/** Transferir, mudar ou apagar: o que vai acontecer, antes de acontecer. */
function cartaoProposta(dados, p, i) {
  const r = resolverProposta(dados, p);
  if (r.erro) return html`<p class="as-estado">${r.erro}</p>`;
  const escopos = p.acao === 'apagar' ? escoposDeApagar(dados, p.id, p.onde) : [];
  return html`<div class="as-conf">
    ${r.titulo ? html`<p class="as-conf__titulo">${r.titulo}</p>` : ''}
    <dl>${p.acao === 'editar' ? r.linhas.map(([k, antes, depois]) => html`<div><dt>${k}</dt><dd class="as-muda">${antes ? html`<s>${antes}</s>` : ''}<b class="${depois.includes('\n') ? 'topicos' : ''}">${depois || 'Vazio'}</b></dd></div>`) : r.linhas.map(linhaConf)}</dl>
    ${escopos.length > 1 ? html`<label><span>Apagar</span><select data-escopo data-i="${i}">${escopos.map(([v, t]) => html`<option value="${v}" ${v === (p.escopo || 'todas') ? 'selected' : ''}>${t}</option>`)}</select></label>` : ''}
    ${r.nota ? html`<p class="as-conf__nota">${r.nota}</p>` : ''}
    ${p.acao === 'apagar' ? acoes(i, 'Apagar', 'botao--perigo-cheio') : acoes(i, p.acao === 'editar' ? 'Salvar mudança' : 'Confirmar')}
  </div>`;
}

function cartaoConfirmar(dados, fala, i) {
  if (fala.estado) return html`<p class="as-estado">${estadoDe(fala)}</p>`;
  if (fala.escolher) return html`<div class="as-escolher">${fala.escolher.opcoes.map((o, n) => html`<button type="button" data-escolher="${i}" data-n="${n}"><span>${o.texto}</span><small>${o.detalhe}</small></button>`)}</div>`;
  if (fala.proposta) return cartaoProposta(dados, fala.proposta, i);
  const f = fala.rascunho;
  const subs = listaDeCategorias(dados).find((c) => c.nome === f.categoria)?.subcategorias || [];
  const sub = subcategoriaDeHoje(dados, f.categoria, f.subcategoria);
  const falta = pendencias(f), receita = f.natureza === 'Receita', tem = (k) => falta.includes(k);
  // em um toque, na ordem de uso da pessoa; o que ela não disse vem do uso dela, dito como sugestão
  const chaveDe = { forma: 'forma', cartao: 'cartaoId', conta: 'contaId' };
  const opcoes = (campo, titulo, lista, atual) => html`<div class="as-pede ${tem(campo) ? 'as-pede--falta' : ''}"><b>${titulo}${f.deduzido?.includes(chaveDe[campo]) ? html` <small class="as-sugestao">sugestão</small>` : ''}</b><div class="as-pede__ops">${lista.map(([v, t]) => html`<button type="button" data-por="${campo}" data-i="${i}" data-valor="${v}" aria-pressed="${String(v === atual)}">${t}</button>`)}</div></div>`;
  const cartoes = f.forma === 'debito' || f.forma === 'credito' ? cartoesPorUso(dados, f.forma) : [];
  const semEle = (x) => (x === 'debito' || x === 'credito') && !(dados.cartoes || []).some((c) => c.tipo === x);
  const formas = formasPorUso(dados).filter((x) => !semEle(x) || x === f.forma).map((x) => [x, FORMAS[x]]);
  const nomeCartao = (c) => `${c.apelido || contaDoCartao(dados, c)?.nome || 'Cartão'} •••• ${c.final}`;
  return html`<div class="as-conf">
    <dl>${descreverRascunho(dados, f).filter(([k, v]) => !/^Categoria/.test(k) && !['Sai de', 'Entra em', 'Forma', 'Cartão'].includes(k) && !(k === 'Valor' && f.pedeValor)).map(linhaConf)}</dl>
    ${f.pedeValor ? html`<label class="${tem('valor') ? 'as-falta' : ''}"><span>Valor (R$)</span><input data-campo="valor" data-i="${i}" data-moeda inputmode="numeric" placeholder="0,00" autocomplete="off" value="${f.valor ? formatarMoeda(f.valor).replace(/[^\d.,]/g, '') : ''}"></label>` : ''}
    ${receita ? '' : opcoes('forma', 'Como pagou?', formas, f.forma)}
    ${cartoes.length ? opcoes('cartao', 'Qual cartão?', cartoes.map((c) => [c.id, nomeCartao(c)]), f.cartaoId) : semEle(f.forma) ? html`<p class="as-conf__nota">Você ainda não cadastrou cartão de ${f.forma === 'debito' ? 'débito' : 'crédito'}. Cadastre em Cartões ou escolha outra forma.</p>` : ''}
    ${!receita && (cartoes.length || semEle(f.forma)) ? '' : opcoes('conta', receita ? 'Entrou em qual conta?' : 'Saiu de qual conta?', contasPorUso(dados, f.natureza).map((c) => [c.id, c.nome]), f.contaId)}
    <label class="${tem('categoria') ? 'as-falta' : ''}"><span>Categoria${f.sugestao ? html` <small class="as-sugestao">sugestão</small>` : ''}</span><select data-campo="categoria" data-i="${i}">${f.categoria ? '' : html`<option value="" selected disabled>Escolha</option>`}${listaDeCategorias(dados).map((c) => html`<option ${c.nome === f.categoria ? 'selected' : ''}>${c.nome}</option>`)}</select></label>
    ${subs.length ? html`<label><span>Subcategoria</span><select data-campo="subcategoria" data-i="${i}"><option value="">Nenhuma</option>${subs.map((x) => html`<option ${x === sub ? 'selected' : ''}>${x}</option>`)}</select></label>` : ''}
    ${!sub && f.subSugerida ? html`<button type="button" class="as-sub" data-por="subcategoria" data-i="${i}" data-valor="${f.subSugerida}">Usar a subcategoria ${f.subSugerida}</button>` : ''}
    ${falta.length ? html`<p class="as-conf__nota" role="status">Falta ${oQueFalta(falta)}.</p>` : ''}
    ${acoes(i, 'Confirmar', 'botao--branco', falta.length > 0)}
  </div>`;
}

/** Em uma linha, o que está no cartão: é o que a IA sabe dele e o que fica no histórico. */
function resumoDaFala(dados, f) {
  if (f.rascunho) return `lançamento ${f.rascunho.natureza === 'Receita' ? 'de entrada' : 'de gasto'}: ${descreverRascunho(dados, f.rascunho).map(([k, v]) => `${k} ${v}`).join('; ')}`;
  if (!f.proposta) return '';
  const r = resolverProposta(dados, f.proposta);
  if (r.erro) return '';
  if (f.proposta.acao === 'editar') return `mudança em ${r.titulo}: ${r.linhas.map(([k, a, b]) => `${k} de ${a || 'vazio'} para ${b || 'vazio'}`).join('; ')}`;
  return `${f.proposta.acao === 'apagar' ? `apagar ${r.titulo}` : 'transferência'}: ${r.linhas.map(([k, v]) => `${k} ${v}`).join('; ')}`;
}

/** Só na última resposta do próprio app: se ele entendeu errado, a IA responde e ele aprende. */
const naoEraIsso = (fala, i) => (fala.pergunta && i === conversa.falas.length - 1 && iaLigada() && !voltaDaIA() ? html`<button type="button" class="as-nao" data-nao-era="${i}">Não era isso</button>` : '');
/** A resposta que cita uma tela ganha o link que leva lá. */
const noComputador = () => matchMedia('(min-width: 1024px)').matches;
const atalho = (fala, pergunta) => {
  const tela = fala.de === 'ele' && !fala.rascunho && !fala.proposta && telaDoAssunto(fala.texto, pergunta);
  return tela ? html`<a class="as-atalho" href="${tela.hash}" data-atalho>Abrir ${tela.nome}${icone('seta', 14)}</a>` : '';
};
const escrito = (fala, texto = fala.texto) => ocultar(fala.de === 'ele' ? caminhoCerto(texto, noComputador()) : texto);
/** A resposta cujos números já não valem: apagada, com data, e a de agora logo abaixo. */
const envelhecida = (fala, velha, pergunta) => html`<div class="as-velha"><small>${velha.app ? 'Resposta antiga: o app mudou' : 'Resposta antiga: os seus números mudaram'}</small><p>${escrito(fala)}</p></div>
  ${velha.agora ? html`<p class="as-agora"><b>Agora</b>${escrito(fala, velha.agora)}</p>` : html`<button type="button" class="as-nao" data-de-novo="${pergunta}">Perguntar de novo</button>`}`;
const balao = (dados, fala, i, velha, pergunta) => html`<li class="as-fala as-fala--${fala.de}">
  ${velha ? envelhecida(fala, velha, pergunta) : html`<p>${escrito(fala)}</p>`}${fala.cartoes ? listaDeOpcoes(dados, fala.cartoes) : ''}${atalho(velha?.agora ? { ...fala, texto: velha.agora } : fala, pergunta)}${fala.rascunho || fala.proposta || fala.escolher || fala.estado ? cartaoConfirmar(dados, fala, i) : ''}${naoEraIsso(fala, i)}</li>`;

export function abrirAssistente(dados, { aoMudar, sobre = false } = {}) {
  // a conversa é da pessoa, não da tela: gravar ou atualizar os dados não a recomeça
  if (conversa.dono !== dados.uid) {
    const [ultima] = conversas(dados.uid);
    conversa = ultima && Date.now() - ultima.em < VOLTA ? { ...nova(dados.uid), id: ultima.id, falas: ultima.falas } : nova(dados.uid);
  }
  const cumprimentar = () => { if (!conversa.falas.length) conversa.falas.push({ de: 'ele', texto: falar(tomAtual(), 'oi') }); };
  cumprimentar();
  let ocupado = false, voz = null, naoEntendeu = false;
  // antes da primeira pergunta, uma vez por aparelho: o que vai para a IA e onde desligar
  const avisarIA = iaLigada() && !ler('norte:ia-avisou', '');
  guardar('norte:ia-avisou', '1');

  const conteudo = () => html`
    <div class="as">
      <header class="folha__topo"><h2 class="sal-folha-titulo">Assistente<small class="as-resta" role="status"></small></h2>
        <button type="button" class="botao-ic botao-ic--p as-topo-bt" data-historico aria-label="Conversas anteriores">${icone('historico', 18)}<span class="so-pc">Conversas</span></button>
        <button type="button" class="botao-ic botao-ic--p as-topo-bt" data-nova-conversa aria-label="Nova conversa" hidden>${icone('novaConversa', 18)}<span class="so-pc">Nova conversa</span></button>
        ${botaoFechar()}</header>
      <ul class="as-falas" aria-live="polite"></ul>
      ${avisarIA ? html`<p class="as-sobre-ia">Quando o app não sabe, a IA responde. Vão a pergunta e um resumo das suas contas, sem seu nome nem e-mail. Dá para desligar em Ajustes.</p>` : ''}
      <div class="as-pe">
        ${perguntaAssinatura(dados)}
        <div data-ensinar-faixa></div>
        <div class="as-sugestoes">${SUGESTOES.map((s, i) => (i === 0 && perfilEm(dados.perfil, new Date().getFullYear(), new Date().getMonth())?.regime === 'PJ' ? 'Quanto eu recebo este mês?' : s)).map((s) => html`<button type="button" data-sugestao="${s}">${s}</button>`)}</div>
        <form class="as-caixa">
          <div class="as-campo"><textarea name="pergunta" rows="1" autocomplete="off" enterkeyhint="send" placeholder="Pergunte ou lance" aria-label="Mensagem para o assistente" maxlength="${MAXIMO}"></textarea>
            <button type="button" class="as-foto" data-foto-nota aria-label="Foto da nota">${icone('camera', 20)}</button>
            <button type="button" class="as-mic" data-falar-aqui aria-label="Falar">${icone('microfone', 20)}</button></div>
          <button type="submit" class="as-enviar" aria-label="Enviar">${icone('seta', 20)}</button></form>
        <div class="as-voz" hidden></div>
      </div>
    </div>`;

  let folha = null;
  /** Numa conversa ainda vazia, "Nova conversa" não teria o que fazer: o botão nem aparece. */
  const comecou = () => conversa.falas.some((f) => f.de === 'voce');
  /** Mais uma resposta na conversa, com o resumo do que ela mostra. */
  const dizer = (f) => {
    // já está assim, ou não dá: a explicação no lugar do cartão
    const erro = f.proposta && resolverProposta(dados, f.proposta).erro;
    if (erro) { conversa.falas.push({ de: 'ele', texto: erro }); return; }
    if (f.rascunho && !(f.rascunho.valor > 0)) f.rascunho.pedeValor = true;
    conversa.falas.push({ de: 'ele', marca: marcaDosNumeros(dados), ...f, ...(f.rascunho || f.proposta ? { resumo: resumoDaFala(dados, f) } : {}) });
  };
  const guardarAgora = () => guardarConversa(dados.uid, conversa);
  /** O que a pessoa escolheu no cartão. O resto continua como estava. */
  const mudarNoCartao = (fala, qual, v) => {
    const f = soODito(fala.rascunho);
    const mud = { valor: () => ({ valor: paraNumero(v || '0') }), categoria: () => ({ categoria: v, subcategoria: '', sugestao: false }), subcategoria: () => ({ subcategoria: v, sugestao: false }),
      // trocar a forma refaz conta, cartão, vencimento e "já paguei", que dependem dela
      forma: () => ({ forma: v, cartaoId: '', pago: f.pagoDito ?? null, vencimento: f.forma === 'credito' ? '' : f.vencimento, contaId: f.cartaoId ? '' : f.contaId }),
      cartao: () => ({ cartaoId: v, contaId: '', pago: f.pagoDito ?? null }), conta: () => ({ contaId: v }) }[qual]();
    fala.rascunho = { ...rascunho(dados, { ...f, data: f.dataLancamento, fixa: f.tipo === 'Recorrente', pagoDito: f.pagoDito ?? null, ...mud }), ...(f.pedeValor ? { pedeValor: true } : {}) };
    if (/^(?:Anotei\. Só falta|Confere antes)/.test(fala.texto)) fala.texto = pedirConfirmacao(fala.rascunho);
  };
  const desenhar = ({ rolar = true } = {}) => {
    if (!folha.corpo.querySelector('.as-falas')) return; // está no histórico
    const velhas = conferirFalas(conversa.falas, dados);
    montar(folha.corpo.querySelector('.as-falas'), html`${conversa.falas.map((f, i) => balao(dados, f, i, velhas[i], conversa.falas.slice(0, i).findLast((x) => x.de === 'voce')?.texto || ''))}${ocupado ? html`<li class="as-fala as-fala--ele"><p class="as-pensando">${carregando()}</p></li>` : ''}`);
    folha.corpo.querySelector('[data-nova-conversa]').hidden = !comecou();
    if (comecou()) folha.corpo.querySelector('.as-sobre-ia')?.remove();
    const faixa = folha.corpo.querySelector('[data-ensinar-faixa]');
    if (faixa) montar(faixa, html`${ocupado || folha.corpo.querySelector('[data-uso-caixa]') ? '' : faixaEnsinar(dados, naoEntendeu)}`); // um pedido por vez
    const rolagem = folha.el.querySelector('.folha');
    if (rolar) rolagem.scrollTop = rolagem.scrollHeight;
  };

  async function enviar(texto, { querIA = false } = {}) {
    texto = texto.trim();
    if (ocupado || !texto) return;
    ocupado = true;
    if (!querIA) contar('acao.assistente');
    if (!querIA) conversa.falas.push({ de: 'voce', texto });
    desenhar();
    const tom = tomAtual();
    const mesa = assuntoDaMesa(conversa.falas);
    // o que espera a confirmação dá lugar ao que veio corrigido
    const trocar = () => { if (mesa && conversa.falas[mesa.i] && !conversa.falas[mesa.i].estado) conversa.falas[mesa.i].estado = 'trocado'; };
    const terminar = () => { ocupado = false; guardarAgora(); if (folha.el.isConnected) desenhar(); };
    // "qual cartão uso?": com a miniatura de cada um
    const pedidoCartao = !querIA && !conversa.ctx?.espera && perguntaDeCartao(texto);
    if (pedidoCartao) {
      const opcoes = opcoesDeCartao(dados, pedidoCartao.valor, (c) => c.apelido || nomeDoCartao(dados, c));
      conversa.porIA = false;
      dizer(opcoes.length ? { texto: pedidoCartao.valor ? resumoDoCartao(opcoes, pedidoCartao.valor) : 'Estes dão mais prazo hoje. Diga o valor para eu conferir o limite.', cartoes: opcoes }
        : { texto: 'Cadastre seus cartões em Cartões e eu digo qual usar.' });
      terminar();
      return;
    }
    // transferir, corrigir ou apagar um lançamento: o app prepara, e só a pessoa confirma
    const mexer = querIA || conversa.ctx?.espera ? null : lerPedidoDeMudanca(texto, dados, { sobre: mesa, transferindo: conversa.ctx?.transferindo });
    if (mexer && !mexer.duvida) {
      if (mexer.desistir) conversa.falas[mesa.i].estado = 'cancelado';
      else if (mexer.rascunho || (mexer.proposta && mesa && (mesa.transferencia || mexer.proposta.id === mesa.pendente?.id))) trocar();
      // corrigindo uma correção que ainda não foi salva: valem as duas
      if (mexer.proposta?.acao === 'editar' && mesa?.pendente?.acao === 'editar' && mesa.pendente.id === mexer.proposta.id) mexer.proposta.mud = { ...mesa.pendente.mud, ...mexer.proposta.mud };
      conversa.ctx = { transferindo: mexer.transferindo };
      conversa.porIA = false;
      dizer({ texto: mexer.texto, rascunho: mexer.rascunho, proposta: mexer.proposta, escolher: mexer.escolher });
      terminar();
      return;
    }
    // o app responde primeiro: é na hora, exato e não gasta a cota da IA
    const opcoes = { tom, ctx: { ...conversa.ctx, transferindo: undefined } };
    const doApp = querIA ? responder(texto, dados, opcoes) : entender(texto, dados, { ...opcoes, memoria: memoria() });
    // "e em fevereiro?" depois de uma resposta da IA é continuação da conversa com ela
    const segueIA = conversa.porIA && !conversa.ctx?.espera && /^\s*(e|mas|ent[ãa]o|por ?qu[eê])\b/i.test(texto) && !doApp.papo && !doApp.rascunho
      // "sim", "quero" e "não" depois da IA respondem ao que ela perguntou
      || conversa.porIA && !conversa.ctx?.espera && (doApp.papo === 'sim' || /^\s*n[ãa]o\W*$/i.test(texto));
    let r = null;
    // o app não separou bem o nome do lançamento do resto da conversa: a IA arruma só o texto
    if (!mexer && !segueIA && doApp.rascunho && pareceFala(doApp.rascunho.descricao) && iaLigada() && !voltaDaIA() && !semInternet()) {
      const f = doApp.rascunho, dito = texto.slice(0, 600);
      try { Object.assign(f, juntarLapidado(f, await noTempo(lapidar(dito)), dito, listaDeCategorias(dados))); } catch (e) { console.warn('Norte: revisão da fala', e?.code || e?.message); }
    }
    // o que o app não soube serve para ensiná-lo, se a pessoa quis ajudar (dados/ensino.js)
    if (querIA || (!mexer && !segueIA && !doApp.certo && !doApp.papo && !doApp.rascunho)) { naoEntendeu = true; separarPergunta(dados, texto); }
    const precisaDaIA = querIA || mexer?.duvida || !doApp.certo || segueIA;
    // a mesma pergunta, com os mesmos números: a IA já respondeu hoje, e não gasta de novo
    const abre = conversa.falas.filter((f) => f.de === 'voce').length === 1;
    const jaDita = iaLigada() && precisaDaIA && abre && !querIA && !mexer ? respostaGuardada(conversas(dados.uid), texto, { marca: marcaDosNumeros(dados), tom, atual: conversa.id }) : '';
    if (jaDita) r = { texto: jaDita };
    else if (iaLigada() && !voltaDaIA() && precisaDaIA) {
      if (semInternet()) avisar('Sem internet, a IA não responde. Respondi pelo próprio app.');
      else try { r = await perguntarIA(texto, { dados, tom, antes: mensagensDe(falasEmDia(querIA ? conversa.falas.slice(0, -2) : conversa.falas.slice(0, -1), dados)) }); } catch (e) {
        console.warn('Norte: IA', e?.code || e?.message);
        avisar(e?.code === 'cota' ? `${motivoDaCota()} Até lá, respondo pelo próprio app.` : 'A IA não respondeu. Respondi pelo próprio app.');
      }
    }
    if (!r && mexer?.duvida) r = { texto: 'Me diga o que está errado e como deve ficar, por exemplo: “o valor é 600”, “a categoria é Lazer” ou “vai só até outubro”.', ctx: conversa.ctx };
    conversa.porIA = !!r;
    if (!r) { r = doApp; r.doApp = true; }
    conversa.ctx = r.ctx || {};
    // a IA refez o que estava esperando a confirmação, ou a pessoa disse o mesmo lançamento de novo, com outras palavras
    if (mesa && ((r.rascunho && mesa.rascunho && (!r.doApp || r.rascunho.valor === mesa.rascunho.valor)) || (r.proposta && r.proposta.id === mesa.pendente?.id))) trocar();
    if (r.rascunho?.observacao) r.rascunho.observacao = comPonto(r.rascunho.observacao);
    dizer({ texto: r.texto, rascunho: r.rascunho, proposta: r.proposta, pergunta: r.doApp && !r.conversa ? texto : '', ...(r.doApp ? {} : { ia: true, tom }) });
    terminar();
  }

  async function confirmar(i, botao) {
    const fala = conversa.falas[i];
    if (ocupado || !(fala?.rascunho || fala?.proposta) || fala.estado || (fala.rascunho && pendencias(fala.rascunho).length)) return;
    const acao = fala.rascunho ? 'criar' : fala.proposta.acao;
    const r = fala.rascunho ? criarLancamento(fala.rascunho, { perfil: dados.perfil }) : resolverProposta(dados, fala.proposta);
    if (r.erro) { avisar(r.erro, 'erro'); desenhar(); return; }
    ocupado = true; botao.disabled = true;
    try {
      await gravarMudancas(dados, { docs: r.docs, apagar: r.apagar || [] });
      Object.assign(fala, { estado: 'salvo', acao, qual: fala.rascunho ? `${fala.rascunho.descricao}, ${dinheiro(fala.rascunho.valor)}` : r.titulo || `transferência de ${dinheiro(fala.proposta.f.valor)}`, id: acao === 'apagar' ? '' : r.docs[0]?.id });
      const feito = { criar: () => falar(tomAtual(), fala.rascunho.natureza === 'Receita' ? 'receita' : 'lancado'), transferir: () => 'Transferência registrada.', editar: () => 'Pronto, mudei no extrato.', apagar: () => 'Pronto, apaguei do extrato.' }[acao]();
      conversa.falas.push({ de: 'ele', texto: feito });
      guardarAgora();
      aoMudar?.();
    } catch (e) {
      console.error('Norte: falha ao gravar', e);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
    } finally { ocupado = false; if (folha.el.isConnected) desenhar(); }
  }

  // ---------- Nova conversa e as anteriores ----------
  const quando = (em) => { const d = dataBR(new Date(em)); return d === dataBR(new Date()) ? 'Hoje' : d === dataBR(new Date(Date.now() - 864e5)) ? 'Ontem' : d; };
  const historico = () => {
    const lista = conversas(dados.uid);
    return html`<div class="as-historico">${topoFolha('Conversas')}
      ${lista.length ? html`${comecou() ? html`<button type="button" class="botao botao--branco as-nova" data-nova-conversa>${icone('novaConversa', 18)}<span class="rot">Nova conversa</span></button>` : ''}
      <ul>${lista.map((c) => html`<li><button type="button" class="as-conversa" data-abrir-conversa="${c.id}"><span>${ocultar(c.titulo)}</span><small>${quando(c.em)}</small></button>
        <button type="button" class="botao-ic botao-ic--p" data-apagar-conversa="${c.id}" aria-label="Apagar esta conversa">${icone('lixeira', 18)}</button></li>`)}</ul>
      <button type="button" class="botao botao--fantasma" data-apagar-conversas><span class="rot">Apagar todas</span></button>
      <p class="as-sobre-ia">As últimas 20 ficam só neste aparelho.</p>` : html`<div class="as-vazio">${icone('conversa', 28)}<b>Nenhuma conversa guardada</b><p>O que você conversar com o assistente aparece aqui, para rever e continuar. As últimas 20 ficam só neste aparelho.</p></div>`}</div>`;
  };
  function verHistorico() {
    if (ocupado) return;
    voz?.cancelar();
    folha.avancar(historico());
    folha.aoVoltar(voltarAConversa);
  }
  function voltarAConversa() {
    cumprimentar();
    folha.aoVoltar(null);
    folha.trocar(conteudo());
    ligar();
    desenhar();
  }
  function comecarOutra() {
    if (ocupado) return;
    voz?.cancelar();
    conversa = nova(dados.uid);
    voltarAConversa();
  }

  folha = abrirFolha(conteudo(), {
    sobre,
    rotulo: 'Assistente',
    aoFechar: () => voz?.cancelar(),
    aoClicar: (e) => {
      // o link da resposta: sai da conversa e abre a tela
      const atalhoTocado = e.target.closest('[data-atalho]');
      if (atalhoTocado) { e.preventDefault(); fecharFolha(true); location.hash = atalhoTocado.getAttribute('href'); return; }
      const b = e.target.closest('button');
      if (!b) return;
      if (tocarEnsinar(b, dados, { mostrar: (c, avancar) => { if (!avancar) { montar(folha.corpo, c); return; } voz?.cancelar(); folha.avancar(c); folha.aoVoltar(voltarAConversa); }, voltar: () => { if (folha.el.isConnected) voltarAConversa(); } })) return;
      if (b.dataset.por) {
        const fala = conversa.falas[Number(b.dataset.i)];
        mudarNoCartao(fala, b.dataset.por, b.dataset.valor);
        fala.resumo = resumoDaFala(dados, fala);
        desenhar({ rolar: false });
        folha.corpo.querySelector(`[data-por="${b.dataset.por}"][data-i="${b.dataset.i}"][data-valor="${CSS.escape(b.dataset.valor)}"]`)?.focus({ preventScroll: true });
        return;
      }
      if (b.dataset.uso) {
        const memoria = lerUso();
        localStorage.setItem(USO, JSON.stringify({ ultima: Date.now(), de: { ...memoria.de, [b.dataset.id]: Date.now() } }));
        const caixa = b.closest('[data-uso-caixa]');
        montar(caixa, b.dataset.uso === 'sim' ? html`<span>Anotado.</span>` : html`<span>Vale cancelar no serviço. Depois, encerre a conta fixa no Extrato. <a data-atalho href="#/assinaturas">Ver assinaturas</a></span>`);
      } else if (b.dataset.sugestao) enviar(b.dataset.sugestao);
      else if (b.dataset.deNovo) enviar(b.dataset.deNovo);
      else if (b.hasAttribute('data-foto-nota')) abrirLancamento(dados, { sobre: true, lerNota: 'arquivo', aoSalvar: aoMudar });
      else if (b.hasAttribute('data-falar-aqui')) falarAqui();
      else if (b.dataset.naoEra) {
        const { pergunta } = conversa.falas[Number(b.dataset.naoEra)];
        recusar(pergunta);
        enviar(pergunta, { querIA: true });
      } else if (b.dataset.confirmar) confirmar(Number(b.dataset.confirmar), b);
      else if (b.dataset.cancelar) { conversa.falas[Number(b.dataset.cancelar)].estado = 'cancelado'; guardarAgora(); desenhar(); }
      else if (b.dataset.escolher) {
        const fala = conversa.falas[Number(b.dataset.escolher)], o = fala.escolher.opcoes[Number(b.dataset.n)];
        const { acao } = fala.escolher;
        fala.escolher = null;
        conversa.falas.push({ de: 'voce', texto: `${o.texto}, ${o.detalhe}` });
        dizer({ texto: acao.acao === 'apagar' ? 'Apago este lançamento? Só some depois que você confirmar.' : 'Vou mudar assim. Confere?', proposta: { ...acao, id: o.id, ...(acao.onde ? { onde: { ano: o.ano, mes: o.mes } } : {}) } });
        guardarAgora(); desenhar();
      } else if (b.hasAttribute('data-nova-conversa')) comecarOutra();
      else if (b.hasAttribute('data-historico')) verHistorico();
      else if (b.dataset.abrirConversa) {
        const c = conversas(dados.uid).find((x) => x.id === b.dataset.abrirConversa);
        if (c) conversa = { ...nova(dados.uid), id: c.id, falas: c.falas };
        voltarAConversa();
      } else if (b.dataset.apagarConversa) {
        apagarConversa(dados.uid, b.dataset.apagarConversa);
        if (b.dataset.apagarConversa === conversa.id) conversa = nova(dados.uid);
        montar(folha.corpo, historico());
      } else if (b.hasAttribute('data-apagar-conversas')) {
        if (!b.dataset.certeza) { b.dataset.certeza = '1'; b.querySelector('.rot').textContent = 'Toque de novo para apagar tudo'; return; }
        apagarConversas(dados.uid); conversa = nova(dados.uid); montar(folha.corpo, historico());
      }
    },
  });
  folha.el.querySelector('.folha').classList.add('folha--conversa');
  let campo = null;
  const ajustar = () => { campo.style.height = 'auto'; campo.style.height = `${campo.scrollHeight + 2}px`; };
  /** No alto, quanto da IA ainda resta hoje. */
  function mostrarResto() {
    const el = folha.corpo.querySelector('.as-resta'), c = iaLigada() && quantoResta();
    if (el) el.textContent = c ? (c.resta ? `IA de hoje: restam ${c.resta}%${c.geral <= 10 ? '. A geral está no fim' : ''}` : `IA volta às ${voltaDaIA()}`) : '';
  }
  /** O campo e o microfone: de novo a cada vez que a conversa volta para a tela. */
  function ligar() {
    const pe = folha.corpo.querySelector('.as-pe');
    mostrarResto();
    campo = pe.querySelector('textarea');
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
      semCota: () => (voltaDaIA() ? motivoDaCota() : ''),
    });
    campo.addEventListener('input', ajustar);
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); campo.form.requestSubmit(); } });
  }
  function falarAqui() {
    if (!iaLigada()) { avisar('Falar por aqui usa a IA, que está desligada em Ajustes. Use o microfone do teclado.'); campo.focus(); return; }
    if (semInternet()) { avisar('Sem internet não dá para falar por aqui. Use o microfone do teclado.'); campo.focus(); return; }
    voz.comecar();
  }
  folha.corpo.addEventListener('submit', (e) => {
    e.preventDefault();
    if (ocupado) return; // a resposta ainda vem: o texto fica no campo
    const texto = campo.value;
    campo.value = '';
    ajustar();
    enviar(texto);
  });
  folha.corpo.addEventListener('change', (e) => {
    const { campo: qual, i } = e.target.dataset;
    const fala = conversa.falas[Number(i)];
    if (!fala) return;
    if (qual) mudarNoCartao(fala, qual, e.target.value);
    else fala.proposta = { ...fala.proposta, escopo: e.target.value };
    fala.resumo = resumoDaFala(dados, fala);
    desenhar({ rolar: false });
  });
  ligar();
  desenhar();
  aoMudarCota(folha.el, mostrarResto);
  if (iaLigada() && !semInternet()) verCota().catch(() => { /* fica sem o número */ });
}
