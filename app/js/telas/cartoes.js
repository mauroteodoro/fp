// Cartões: o desenho de cada cartão (como num app de banco, só com os 4 últimos
// números), a tela com todos, a folha com fatura e limite e o cadastro. Os
// mesmos cartões aparecem dentro de cada conta, no Painel. Regras em
// motor/cartoes.js; gravação só por dados/gravacao.js.
import { contar } from '../dados/uso.js';
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { ligarPaginas } from '../ui/paginar.js';
import { topoFolha, folhaForm, campoTexto, campoMoeda, campoNumero, campoLista, campoSegmento, interruptor, mascara } from '../ui/campos.js';
import { bancoValido, selo } from '../ui/selo.js';
import { escolherBanco, ligarEscolhaDeBanco } from '../ui/escolher-banco.js';
import { pedidoDeConta } from '../ui/estado.js';
import { cartaoVisual, bandeiraPadrao, bandeiraDoEstilo, estilosDoBanco, nomeDoModelo, preCarregarCartoes } from '../ui/cartao-visual.js';
import { ligarLeque } from '../ui/leque.js';
import { BANCOS, BANCOS_ORDEM } from '../dados/bancos.js';
import { salvarCartao, faturaDoMes, faturaAtual, limiteUsado, pagarFatura, corDoBanco, BANDEIRAS } from '../motor/cartoes.js';
import { paraNumero } from '../motor/dinheiro.js';
import { nomeMes, dataBR } from '../motor/datas.js';
import { ehCofrinho } from '../motor/contas.js';
import { semAcento } from '../motor/busca.js';
import { gravarRaiz, gravarMudancas } from '../dados/gravacao.js';
import { abrirQualCartao } from './qualcartao.js';

/** "Nubank Ultravioleta", o nome do cartão. */
export const nomeDoCartao = (dados, c) => [nomeDoBanco(contaDe(dados, c)), nomeDoModelo(bancoDe(dados, c), c.estilo, c.tipo)].filter(Boolean).join(' ');

const SITUACAO = { vazia: 'Sem compras', aberta: 'Aberta', fechada: 'Fechada', atrasada: 'Atrasada', paga: 'Paga' };

// cartão é só de banco: cofrinho, carteira física e "outra conta" (dinheiro com
// alguém, por exemplo) não têm cartão
const ehDeBanco = (conta) => !!conta && !ehCofrinho(conta) && bancoValido(conta) !== 'carteira';
const contaDe = (dados, c) => dados.contas.find((x) => x.id === c.contaId)
  || (String(c.contaId).startsWith('novo:') ? { id: c.contaId, banco: c.contaId.slice(5), nome: BANCOS[c.contaId.slice(5)]?.nome } : undefined);
/**
 * Todos os bancos, os da pessoa primeiro. Com conta, a conta por trás é a do
 * cartão (`atual`), senão a que leva o nome do banco, senão a primeira. Sem
 * conta o valor é "novo:banco": dá para ver os cartões e criar a conta.
 */
function opcoesDeBanco(dados, atual) {
  const todas = [...BANCOS_ORDEM.filter((b) => !BANCOS[b].icone), 'outros'].map((b) => {
    const contas = dados.contas.filter((c) => ehDeBanco(c) && bancoValido(c) === b);
    const conta = contas.find((c) => c.id === atual) || contas.find((c) => semAcento(c.nome).includes(semAcento(BANCOS[b].nome))) || contas[0];
    return [conta ? conta.id : `novo:${b}`, b];
  });
  // "Outro banco" (o que não está na lista) fica sempre no fim
  return todas.sort(([a, x], [b, y]) => (x === 'outros') - (y === 'outros') || semConta(a) - semConta(b));
}
const semConta = (id) => String(id).startsWith('novo:');
const bancoDe = (dados, c) => bancoValido(contaDe(dados, c) || {});
const donoDe = (dados) => dados.perfil?.nome || dados.conta?.nome || '';
const finalNoCartao = (v) => String(v).padStart(4, '•').slice(-4);
const nomeDoBanco = (conta) => (conta ? (bancoValido(conta) !== 'outros' && BANCOS[bancoValido(conta)]?.nome) || conta.nome : 'Conta');

/** Cartões das contas dadas, para a folha do banco no Painel. */
export function cartoesDasContas(dados, ids) {
  ids = ids.filter((id) => ehDeBanco(dados.contas.find((c) => c.id === id)));
  if (!ids.length) return '';
  const meus = (dados.cartoes || []).filter((c) => ids.includes(c.contaId));
  return html`<section class="cc-da-conta"><header class="ini-secao__topo"><h3>Cartões</h3>
      <button type="button" class="ini-mais" data-novo-cartao="${ids[0]}">${icone('mais', 14)}<span class="rot">Cartão</span></button></header>
    ${meus.length ? html`<div class="cc-fila">${meus.map((c, i) => html`<button type="button" class="cc-botao" data-cartao="${c.id}" aria-label="Cartão final ${c.final}">${cartaoVisual(c, contaDe(dados, c), { atraso: i * 90, dono: donoDe(dados) })}</button>`)}</div>`
    : html`<p class="suave pequeno">Nenhum cartão nesta conta ainda.</p>`}</section>`;
}

// ---------- Cadastro ----------

export function abrirFormCartao(dados, { cartao = null, contaId, aoMudar, sobre = false, rascunho = null } = {}) {
  preCarregarCartoes();
  const bancos = opcoesDeBanco(dados, cartao?.contaId || contaId);
  // começa pelo banco: só vem escolhido se veio de dentro de um, ou se há um só
  const meus = bancos.filter(([id]) => !semConta(id));
  const inicial = meus.find(([id]) => id === contaId)?.[0] || (meus.length === 1 ? meus[0][0] : '');
  // `rascunho`: o que já estava escolhido antes de sair para criar a conta
  const c = cartao || { tipo: 'credito', final: '', nome: '', bandeira: '', fechamento: '', vencimento: '', limite: 0, ...rascunho, contaId: inicial };
  if (!c.bandeira) c.bandeira = bandeiraPadrao(bancoDe(dados, c), c.tipo);
  const dias = [['', 'Escolha'], ...Array.from({ length: 31 }, (_, i) => [i + 1, `Dia ${i + 1}`])];
  // "+ Cartão" de dentro de uma conta: o banco é o dela, vai direto aos cartões dele
  const fixo = !cartao && !!contaId && inicial === contaId;
  const titulo = cartao ? 'Editar cartão' : fixo && bancoDe(dados, c) !== 'outros' ? `Novo cartão ${BANCOS[bancoDe(dados, c)].nome}` : 'Novo cartão';
  const folha = abrirFolha(folhaForm('cartao', titulo, html`
    ${escolherBanco({ nome: 'contaId', opcoes: bancos.map(([id, b]) => [id, b, semConta(id) ? 'criar conta' : 'meu']), atual: c.contaId, classe: 'cc-bancos', fixo, rotulos: { outros: 'Outro banco' } })}
    <div class="cc-resto" data-resto ${c.contaId ? '' : 'hidden'}>
    <div class="cc-escolha">
      <div class="cc-carrossel" data-carrossel></div>
      <div class="cc-pontos" data-pontos aria-hidden="true"></div>
      <div class="cc-escolha__dica">
        <button type="button" data-passo="-1" aria-label="Aparência anterior">${icone('voltar', 18)}</button>
        <p aria-live="polite"><b data-nome-estilo></b>Arraste o cartão para os lados</p>
        <button type="button" data-passo="1" aria-label="Próxima aparência">${icone('seta', 18)}</button>
      </div>
      <input type="hidden" name="estilo" value="${c.estilo || ''}">
    </div>
    <div class="cc-sem-conta" data-sem-conta hidden><p class="suave pequeno">Para salvar um cartão deste banco, crie a conta primeiro.</p></div>
    <div class="cc-dados" data-dados>
    ${campoSegmento('Tipo', 'tipo', [['credito', 'Crédito'], ['debito', 'Débito']], c.tipo)}
    ${campoNumero('final', '4 últimos números', '', '', { exemplo: '1234' })}
    ${campoTexto('apelido', 'Apelido (opcional)', c.apelido, 'Ex.: cartão da Ana, viagens')}
    ${campoLista('bandeira', 'Bandeira', Object.entries(BANDEIRAS), c.bandeira)}
    <div data-so-credito>
      <div class="duas">
        ${campoLista('fechamento', 'Fatura fecha', dias, c.fechamento)}
        ${campoLista('vencimento', 'Fatura vence', dias, c.vencimento)}
      </div>
      ${campoMoeda('limite', 'Limite', c.limite)}
      ${interruptor('debitoAutomatico', 'Débito automático', c.debitoAutomatico, 'No vencimento, a fatura sai da conta sozinha')}
    </div>
    </div>
    </div>`), { rotulo: 'Cartão', sobre });
  const form = folha.corpo.querySelector('form');
  ligarEscolhaDeBanco(form, 'Nenhum banco com esse nome.');
  const final = form.elements.final;
  final.value = c.final;
  final.maxLength = 4;
  final.inputMode = 'numeric';
  form.elements.apelido.maxLength = 24;
  const ler = () => ({
    ...Object.fromEntries(new FormData(form)), id: cartao?.id,
    limite: paraNumero(form.elements.limite.value || '0'), debitoAutomatico: form.elements.debitoAutomatico.checked,
  });
  const trilho = form.querySelector('[data-carrossel]');
  const botaoSalvar = form.querySelector('[type=submit]');
  const textoSalvar = botaoSalvar.textContent.trim();
  const estilos = () => estilosDoBanco(bancoDe(dados, ler()));
  const indice = () => Math.max(0, estilos().findIndex(([id]) => id === form.elements.estilo.value));
  /** Marca a aparência `i` como a escolhida (sem rolar). */
  const marcar = (i) => {
    const [id, nome] = estilos()[i];
    form.elements.estilo.value = id;
    // cada aparência é um cartão de verdade: a bandeira vem junto, até a pessoa escolher outra
    if (!bandeiraMexida) form.elements.bandeira.value = bandeiraDoEstilo(bancoDe(dados, ler()), ler().tipo, id);
    [...trilho.children].forEach((el, k) => el.classList.toggle('ativo', k === i));
    const pontos = form.querySelector('[data-pontos]');
    pontos.hidden = estilos().length < 2;
    if (pontos.children.length !== estilos().length) pontos.replaceChildren(...estilos().map(() => document.createElement('i')));
    [...pontos.children].forEach((el, k) => el.classList.toggle('ativo', k === i));
    form.querySelector('[data-nome-estilo]').textContent = `${nome} · ${i + 1} de ${estilos().length}`;
    form.querySelectorAll('[data-passo]').forEach((b) => { b.disabled = !estilos()[i + Number(b.dataset.passo)]; });
  };
  let bandeiraMexida = !!cartao || !!rascunho?.bandeira;
  const centro = (el) => el.offsetLeft - (trilho.clientWidth - el.offsetWidth) / 2;
  /** Tamanho de cada cartão conforme a distância até o meio, a cada quadro da rolagem. */
  const inflar = () => {
    const meio = trilho.scrollLeft + trilho.clientWidth / 2;
    for (const el of trilho.children) el.style.setProperty('--longe', Math.min(1, Math.abs(el.offsetLeft + el.offsetWidth / 2 - meio) / (el.offsetWidth || 1)).toFixed(3));
  };
  const previa = () => {
    const f = ler();
    form.querySelector('[data-resto]').hidden = !f.contaId;
    form.querySelector('[type=submit]').hidden = !f.contaId;
    if (!f.contaId) return;
    const banco = bancoDe(dados, f);
    const falta = semConta(f.contaId);
    form.querySelector('[data-dados]').hidden = falta;
    form.querySelector('[data-sem-conta]').hidden = !falta;
    form.querySelector('[type=submit] .rot, [type=submit]').textContent = falta ? (banco === 'outros' ? 'Criar a conta' : `Criar conta ${BANCOS[banco].nome}`) : textoSalvar;
    form.querySelector('[data-so-credito]').hidden = f.tipo === 'debito';
    if (!estilosDoBanco(banco).some(([id]) => id === f.estilo)) form.elements.estilo.value = '';
    const cor = cartao?.contaId === f.contaId ? cartao.cor : corDoBanco(banco);
    form.querySelector('.cc-escolha__dica').hidden = estilosDoBanco(banco).length < 2;
    montar(trilho, html`${estilosDoBanco(banco).map(([estilo]) => html`<div class="cc-slide">${cartaoVisual(
      { ...f, cor, estilo, bandeira: bandeiraMexida ? f.bandeira : bandeiraDoEstilo(banco, f.tipo, estilo), final: finalNoCartao(f.final) }, contaDe(dados, f), { classe: 'cc--parado', dono: donoDe(dados) })}</div>`)}`);
    const i = indice();
    marcar(i);
    trilho.scrollLeft = centro(trilho.children[i]);
    inflar();
  };
  // girou o aparelho ou a janela mudou de tamanho: o escolhido volta para o meio
  new ResizeObserver(() => { const el = trilho.children[indice()]; if (el) { trilho.scrollLeft = centro(el); inflar(); } }).observe(trilho);
  let quadro = 0;
  trilho.addEventListener('scroll', () => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => {
      inflar();
      const meio = trilho.scrollLeft + trilho.clientWidth / 2;
      const longe = [...trilho.children].map((el) => Math.abs(el.offsetLeft + el.offsetWidth / 2 - meio));
      marcar(longe.indexOf(Math.min(...longe)));
    });
  }, { passive: true });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-passo]');
    if (!b) return;
    const el = trilho.children[indice() + Number(b.dataset.passo)];
    if (el) trilho.scrollTo({ left: centro(el), behavior: 'smooth' });
  });
  form.addEventListener('input', (e) => {
    if (e.target === final) final.value = final.value.replace(/\D/g, '').slice(0, 4);
    if (e.target.matches('[data-moeda]')) mascara(e.target);
    // só os números mudam: refazer os cartões a cada tecla fazia a imagem piscar
    if (e.target === final) trilho.querySelectorAll('.cc-final').forEach((x) => { x.textContent = `•••• ${finalNoCartao(final.value)}`; });
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'bandeira') bandeiraMexida = true;
    // outro banco começa pelo primeiro cartão dele, não pelo de nome parecido (há Platinum em vários)
    if (e.target.name === 'contaId') form.elements.estilo.value = cartao?.contaId === e.target.value ? cartao.estilo || '' : '';
    // a bandeira acompanha o banco e o tipo, até a pessoa escolher outra
    if (['contaId', 'tipo'].includes(e.target.name) && !bandeiraMexida) form.elements.bandeira.value = bandeiraDoEstilo(bancoDe(dados, ler()), ler().tipo, ler().estilo);
    if (['contaId', 'tipo', 'bandeira'].includes(e.target.name)) previa();
    // a lista de bancos é alta: ao escolher, o cartão sobe para a vista
    if (e.target.name === 'contaId') form.querySelector('[data-resto]').scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (semConta(ler().contaId)) {
      pedidoDeConta.banco = ler().contaId.slice(5);
      pedidoDeConta.cartao = ler();
      folha.fechar();
      if (location.hash === '#/contas') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/contas';
      return;
    }
    const r = salvarCartao({ ...ler(), cor: cartao?.contaId === ler().contaId ? cartao.cor : corDoBanco(bancoDe(dados, ler())) }, dados.cartoes);
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    const botao = form.querySelector('[type=submit]');
    botao.disabled = true;
    try {
      const novo = r.lista.length > (dados.cartoes || []).length;
      await gravarRaiz(dados, { cartoes: r.lista });
      if (novo) contar('criar.cartao');
      avisar('Cartão salvo.', 'sucesso');
      folha.fechar();
      aoMudar?.();
    } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      botao.disabled = false;
    }
  });
  previa();
}

// ---------- Um cartão: limite, fatura e pagamento ----------

/** O dedo para os lados passa a fatura, como as setas. */
const passarFaturas = (raiz) => ligarPaginas(raiz, {
  area: '.cc-faturas',
  partes: (el) => [...el.children],
  ir: (d) => raiz.querySelector(`[data-fatura="${d}"]`)?.click(),
});

function mioloCartao(dados, c, ref, confirmando) {
  const conta = contaDe(dados, c);
  const credito = c.tipo === 'credito';
  let miolo;
  if (credito) {
    const f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes);
    const usado = limiteUsado(dados.lancamentos, c);
    const disponivel = Math.round((c.limite - usado) * 100) / 100; // negativo aparece: a fatura passou do limite
    miolo = html`
      ${c.limite > 0 ? html`<div class="cc-limite">
        <div class="cc-limite__linha"><span>Disponível <b class="${disponivel < 0 ? 'cc-limite--passou' : ''}">${valor(disponivel)}</b></span><span>Usado <b>${valor(usado)}</b></span></div>
        <span class="ini-meta__barra" aria-hidden="true"><i style="width:${Math.min(100, (usado / c.limite) * 100).toFixed(1)}%"></i></span>
        <small class="suave">Limite de ${valor(c.limite)}</small></div>` : ''}
      <div class="cc-faturas" data-pagina>
      <div class="ext-mes" role="group" aria-label="Fatura">
        <button type="button" class="ext-mes__seta" data-fatura="-1" aria-label="Fatura anterior">${icone('voltar', 20)}</button>
        <span class="ext-mes__nome" aria-live="polite">Fatura de ${nomeMes(f.mes)} <span class="suave">${f.ano}</span></span>
        <button type="button" class="ext-mes__seta" data-fatura="1" aria-label="Próxima fatura">${icone('seta', 20)}</button></div>
      <div class="cc-fatura">
        <span class="etiqueta etiqueta--${f.situacao === 'paga' ? 'ok' : f.situacao === 'atrasada' ? 'perigo' : f.situacao === 'fechada' ? 'atencao' : 'neutro'}">${SITUACAO[f.situacao]}</span>
        <div class="folha__valor">${valorGrande(f.total)}</div>
        <p class="suave pequeno">Fecha em ${dataBR(f.fechamento)} · vence em ${dataBR(f.vencimento)}${c.debitoAutomatico ? ' · débito automático' : ''}</p>
      </div>
      ${f.aberto > 0 ? (confirmando ? html`<div class="cc-pagar">
          <label class="campo"><span>Pagar ${valor(f.aberto)} com a conta</span><select name="contaPagar">${dados.contas.filter((x) => !ehCofrinho(x)).map((x) => html`<option value="${x.id}" ${x.id === c.contaId ? 'selected' : ''}>${x.nome}</option>`)}</select></label>
          <button type="button" class="botao botao--branco" data-confirmar-fatura>Confirmar pagamento</button></div>`
      : html`<button type="button" class="botao botao--branco" data-pagar-fatura>${icone('pagar', 18)}<span class="rot">Pagar fatura</span></button>`) : ''}
      ${f.itens.length ? html`<ul class="ana-itens">${f.itens.map((l) => html`<li><span><b>${l.descricao || 'Sem descrição'}</b><small>${l._compra ? dataBR(l._compra).slice(0, 5) : ''}${l.totalParcelas ? ` · parcela ${l.parcelaAtual} de ${l.totalParcelas}` : l.isRecorrente ? ' · todo mês' : ''}</small></span>${valor(l._valor)}</li>`)}</ul>`
      : html`<p class="suave pequeno cc-vazia">Nenhuma compra nesta fatura.</p>`}
      </div>`;
  } else {
    const meus = dados.lancamentos.filter((l) => l.cartaoId === c.id && l.forma === 'debito')
      .sort((a, b) => (b._vencimento || 0) - (a._vencimento || 0)).slice(0, 30);
    miolo = html`<p class="suave pequeno cc-vazia">O débito sai da conta ${conta?.nome || ''} na hora. ${meus.length ? 'Últimas compras:' : 'Nenhuma compra ainda.'}</p>
      <ul class="ana-itens">${meus.map((l) => html`<li><span><b>${l.descricao}</b><small>${l.dataLancamento || ''}</small></span>${valor(paraNumero(l.valor))}</li>`)}</ul>`;
  }
  return html`${miolo}
    <div class="folha__acoes"><div class="acoes-linha">
      <button type="button" class="botao botao--vidro" data-editar-cartao>${icone('editar', 18)}<span class="rot">Editar</span></button>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar-cartao>${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    </div></div>`;
}

/**
 * O que se faz com um cartão (trocar de fatura, pagar, editar, apagar), igual na
 * janela e na tela Cartões. `refazer()` redesenha o miolo; `sair()` tira de vista.
 */
function controlarCartao(dados, id, { refazer, sair, aoMudar, sobre = false }) {
  const achar = () => (dados.cartoes || []).find((c) => c.id === id);
  const cartao = achar();
  if (!cartao) return null;
  let ref = cartao.tipo === 'credito' ? faturaAtual(cartao) : null;
  // abre na fatura que pede atenção: a anterior, se ainda não foi paga
  if (ref) {
    const ant = new Date(ref.ano, ref.mes - 1, 1);
    if (faturaDoMes(dados.lancamentos, cartao, ant.getFullYear(), ant.getMonth()).aberto > 0) ref = { ano: ant.getFullYear(), mes: ant.getMonth() };
  }
  let confirmando = false, apagando = false, gravando = false;
  const falhou = (erro) => { console.error('Norte: falha ao gravar', erro); avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro'); };
  return {
    miolo: () => mioloCartao(dados, achar() || cartao, ref, confirmando),
    async clicar(e, corpo) {
      const b = e.target.closest('button');
      if (!b || gravando) return;
      if (b.dataset.fatura) {
        const d = new Date(ref.ano, ref.mes + Number(b.dataset.fatura), 1);
        ref = { ano: d.getFullYear(), mes: d.getMonth() }; confirmando = false; refazer();
      } else if (b.hasAttribute('data-pagar-fatura')) { confirmando = true; refazer(); } else if (b.hasAttribute('data-confirmar-fatura')) {
        const docs = pagarFatura(dados.lancamentos, dados.brutos.despesas, cartao, ref.ano, ref.mes, corpo.querySelector('[name=contaPagar]').value);
        gravando = true; b.disabled = true;
        try {
          await gravarMudancas(dados, { docs });
          avisar(`Fatura de ${nomeMes(ref.mes)} paga.`, 'sucesso');
          confirmando = false; refazer(); aoMudar?.();
        } catch (erro) { falhou(erro); b.disabled = false; } finally { gravando = false; }
      } else if (b.hasAttribute('data-editar-cartao')) {
        abrirFormCartao(dados, { cartao: achar(), aoMudar, sobre });
      } else if (b.hasAttribute('data-apagar-cartao')) {
        if (!apagando) { apagando = true; b.querySelector('.rot').textContent = 'Tocar de novo para apagar'; return; }
        gravando = true;
        try {
          await gravarRaiz(dados, { cartoes: dados.cartoes.filter((c) => c.id !== id) });
          avisar('Cartão apagado. Os lançamentos continuam no extrato.', 'sucesso');
          sair(); aoMudar?.();
        } catch (erro) { falhou(erro); } finally { gravando = false; }
      }
    },
  };
}

export function abrirCartao(dados, id, { aoMudar, sobre = false } = {}) {
  const cartao = (dados.cartoes || []).find((c) => c.id === id);
  if (!cartao) return;
  let folha = null;
  const controle = controlarCartao(dados, id, {
    aoMudar, sobre: true,
    refazer: () => {
      folha.corpo.classList.add('cc-parada'); // trocar de fatura não repete a entrada do cartão
      folha.trocar(corpo(), { manterRolagem: true });
    },
    sair: () => folha.fechar(),
  });
  const corpo = () => html`${topoFolha(cartao.apelido || nomeDoCartao(dados, cartao))}
    <div class="cc-previa">${cartaoVisual(cartao, contaDe(dados, cartao), { dono: donoDe(dados) })}</div>
    ${controle.miolo()}`;
  folha = abrirFolha(corpo(), { rotulo: `Cartão final ${cartao.final}`, sobre, aoClicar: (e, fl) => controle.clicar(e, fl.corpo) });
  passarFaturas(folha.corpo);
  return folha;
}

// ---------- A tela com todos: o leque ----------

/** A fatura de agora em uma linha, para a lista embaixo do leque. */
function linhaDoCartao(dados, c) {
  const nome = nomeDoCartao(dados, c);
  let direita = html`<small>Débito</small>`;
  if (c.tipo === 'credito') {
    const ref = faturaAtual(c);
    const f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes);
    direita = html`<b>${valor(f.total)}</b><small>vence ${dataBR(f.vencimento).slice(0, 5)}</small>`;
  }
  return html`<li><button type="button" class="cc-item" data-cartao="${c.id}">${selo(bancoDe(dados, c))}
    <span class="cc-item__nome"><b>${c.apelido || nome}</b><small>${c.apelido ? `${nome} ` : ''}•••• ${c.final}</small></span>
    <span class="cc-item__valor">${direita}</span></button></li>`;
}

/** Arrumar a ordem: a mesma vale no leque, na lista e na escolha do lançamento. */
function telaOrdem(dados, ordem) {
  const lista = ordem.map((id) => dados.cartoes.find((c) => c.id === id)).filter(Boolean);
  return html`<section class="extrato cartoes">
    <header class="extrato__topo"><h1 class="extrato__titulo">Ordem dos cartões</h1>
      <span class="cc-ordem__acoes"><button type="button" class="botao botao--vidro botao--p" data-ordem="cancelar">Cancelar</button><button type="button" class="botao botao--branco botao--p" data-ordem="salvar">Salvar</button></span></header>
    <ul class="cc-lista cc-ordem">${lista.map((c, i) => { const nome = c.apelido || nomeDoCartao(dados, c); return html`<li><span class="cc-item">${selo(bancoDe(dados, c))}<span class="cc-item__nome"><b>${nome}</b><small>•••• ${c.final}</small></span></span>
      <span class="conta__setas"><button type="button" class="botao-ic botao-ic--p" data-mover-cartao="${c.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${nome}">${icone('cima', 16)}</button>
      <button type="button" class="botao-ic botao-ic--p" data-mover-cartao="${c.id}" data-dir="1" ${i === lista.length - 1 ? 'disabled' : ''} aria-label="Descer ${nome}">${icone('baixo', 16)}</button></span></li>`; })}</ul>
  </section>`;
}

export function telaCartoes(dados) {
  const cartoes = dados.cartoes || [];
  return html`<section class="extrato cartoes">
    <header class="extrato__topo"><h1 class="extrato__titulo">Cartões</h1>
      <span class="cc-ordem__acoes">${cartoes.length > 1 ? html`<button type="button" class="ini-mais" data-ordem="iniciar">${icone('ordenar', 16)}<span class="rot">Ordenar</span></button>` : ''}
      <button type="button" class="ini-mais" data-novo-cartao="">${icone('mais', 16)}<span class="rot">Cartão</span></button></span></header>
    ${cartoes.length ? html`
      <button type="button" class="botao botao--vidro qc__abrir" data-qual>${icone('cartao', 18)}<span class="rot">Qual cartão usar?</span></button>
      <div class="col"><div class="lq" data-leque>${cartoes.map((c) => html`<div class="lq-c" role="button" tabindex="0" aria-expanded="false" aria-label="${`Cartão ${c.apelido || nomeDoCartao(dados, c)}, final ${c.final}`}">${cartaoVisual(c, contaDe(dados, c), { classe: 'cc--parado', dono: donoDe(dados) })}</div>`)}</div>
      <p class="lq-legenda" data-legenda aria-live="polite"></p></div>
      <div class="col col--b"><div data-abaixo></div></div>`
    : html`<div class="sal-comece"><h2>Seus cartões aqui</h2>
      <p class="suave">Cadastre os de débito e crédito. No crédito, cada compra entra na fatura certa e só sai da conta no vencimento.</p>
      <button type="button" class="botao botao--branco" data-novo-cartao=""><span class="rot">Cadastrar um cartão</span></button></div>`}
  </section>`;
}

export function montarCartoes(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let leque = null, controle = null, abertoId = null, ordem = null;
  const lista = () => dados.cartoes || [];

  /** Embaixo do leque: a lista ou, com um cartão deitado, as informações dele. */
  function abaixo(entrando = true) {
    const caixa = raiz.querySelector('[data-abaixo]');
    if (!caixa) return;
    montar(caixa, controle ? html`<div class="cc-aberto ${entrando ? 'cc-entrando' : ''}">${controle.miolo()}</div>`
      : html`<ul class="cc-lista ${entrando ? 'cc-entrando' : ''}">${lista().map((c) => linhaDoCartao(dados, c))}</ul>`);
  }
  function legenda(i) {
    const c = abertoId ? lista().find((x) => x.id === abertoId) : lista()[i];
    const nome = c && nomeDoCartao(dados, c);
    montar(raiz.querySelector('[data-legenda]'), c ? html`<b>${c.apelido || nome}</b><span>${c.apelido ? `${nome} ` : ''}•••• ${c.final}</span>`
      : html`<span>${matchMedia('(hover: hover)').matches ? 'Passe o mouse sobre os cartões e clique em um' : 'Passe o dedo sobre os cartões e toque em um'}</span>`);
  }
  function escolher(i) {
    const c = i === null ? null : lista()[i];
    abertoId = c?.id || null;
    controle = c ? controlarCartao(dados, c.id, { refazer: () => abaixo(false), sair: () => { abertoId = null; }, aoMudar: () => renderizar(false) }) : null;
    abaixo();
    legenda(null);
  }
  function renderizar(entrada = true) {
    leque?.parar();
    montar(raiz, ordem ? telaOrdem(dados, ordem) : telaCartoes(dados));
    const palco = raiz.querySelector('[data-leque]');
    if (!palco) return;
    // um cartão só já abre deitado: não há o que passar com o dedo
    const i = lista().findIndex((c) => c.id === abertoId);
    const inicial = i >= 0 ? i : lista().length === 1 ? 0 : null;
    leque = ligarLeque(palco, { aberto: inicial, entrada, aoFocar: legenda, aoAbrir: escolher });
    if (inicial === null) { abertoId = null; controle = null; abaixo(entrada); legenda(null); } else if (entrada || !controle) escolher(inicial);
    else { abaixo(false); legenda(null); }
  }
  raiz.addEventListener('click', async (e) => {
    if (e.target.closest('[data-qual]')) { abrirQualCartao(dados, (c) => c.apelido || nomeDoCartao(dados, c)); return; }
    const o = e.target.closest('[data-ordem],[data-mover-cartao]');
    if (o) {
      const acao = o.dataset.ordem;
      if (o.dataset.moverCartao) {
        const i = ordem.indexOf(o.dataset.moverCartao), j = i + Number(o.dataset.dir);
        [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
      } else if (acao === 'iniciar') { ordem = lista().map((c) => c.id); controle = null; abertoId = null; } else if (acao === 'cancelar') ordem = null;
      else {
        o.disabled = true;
        const nova = [...ordem.map((id) => lista().find((c) => c.id === id)).filter(Boolean), ...lista().filter((c) => !ordem.includes(c.id))];
        try {
          await gravarRaiz(dados, { cartoes: nova });
          ordem = null;
          avisar('Ordem dos cartões salva.', 'sucesso');
        } catch (erro) {
          console.error('Norte: falha ao gravar', erro);
          avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
          o.disabled = false;
          return;
        }
      }
      renderizar();
      return;
    }
    const b = e.target.closest('[data-cartao],[data-novo-cartao]');
    if (b?.dataset.cartao) { leque.abrir(lista().findIndex((c) => c.id === b.dataset.cartao)); scrollTo({ top: 0, behavior: 'smooth' }); } else if (b) {
      abrirFormCartao(dados, { aoMudar: () => { abertoId = null; renderizar(); } });
    } else if (controle && e.target.closest('.cc-aberto')) controle.clicar(e, raiz.querySelector('.cc-aberto'));
  });
  passarFaturas(raiz);
  renderizar();
}
