// Cartões: o desenho de cada cartão (como num app de banco, só com os 4 últimos
// números), a tela com todos, a folha com fatura e limite e o cadastro. Os
// mesmos cartões aparecem dentro de cada conta, no Painel. Regras em
// motor/cartoes.js; gravação só por dados/gravacao.js.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha, folhaForm, campoMoeda, campoNumero, campoLista, campoSegmento, interruptor, mascara } from '../ui/campos.js';
import { bancoValido, selo } from '../ui/selo.js';
import { pedidoDeConta } from '../ui/estado.js';
import { cartaoVisual, formatoDe, bandeiraPadrao, bandeiraDoEstilo, estilosDoBanco, nomeDoModelo } from '../ui/cartao-visual.js';
import { BANCOS, BANCOS_ORDEM } from '../dados/bancos.js';
import { salvarCartao, faturaDoMes, faturaAtual, limiteUsado, pagarFatura, corDoBanco, BANDEIRAS } from '../motor/cartoes.js';
import { paraNumero } from '../motor/dinheiro.js';
import { nomeMes, dataBR } from '../motor/datas.js';
import { ehCofrinho } from '../motor/contas.js';
import { semAcento } from '../motor/busca.js';
import { gravarRaiz, gravarMudancas } from '../dados/gravacao.js';

const SITUACAO = { vazia: 'Sem compras', aberta: 'Aberta', fechada: 'Fechada', atrasada: 'Atrasada', paga: 'Paga' };

// cartão é só de banco: cofrinho, carteira física e "outra conta" (dinheiro com
// alguém, por exemplo) não têm cartão
const ehDeBanco = (conta) => !!conta && !ehCofrinho(conta) && !['carteira', 'outros'].includes(bancoValido(conta));
const contaDe = (dados, c) => dados.contas.find((x) => x.id === c.contaId)
  || (String(c.contaId).startsWith('novo:') ? { id: c.contaId, banco: c.contaId.slice(5), nome: BANCOS[c.contaId.slice(5)]?.nome } : undefined);
/**
 * Todos os bancos, os da pessoa primeiro. Com conta, a conta por trás é a do
 * cartão (`atual`), senão a que leva o nome do banco, senão a primeira. Sem
 * conta o valor é "novo:banco": dá para ver os cartões e criar a conta.
 */
function opcoesDeBanco(dados, atual) {
  const todas = BANCOS_ORDEM.filter((b) => !BANCOS[b].icone).map((b) => {
    const contas = dados.contas.filter((c) => ehDeBanco(c) && bancoValido(c) === b);
    const conta = contas.find((c) => c.id === atual) || contas.find((c) => semAcento(c.nome).includes(semAcento(BANCOS[b].nome))) || contas[0];
    return [conta ? conta.id : `novo:${b}`, b];
  });
  return todas.sort(([a], [b]) => semConta(a) - semConta(b));
}
const semConta = (id) => String(id).startsWith('novo:');
const bancoDe = (dados, c) => bancoValido(contaDe(dados, c) || {});
const donoDe = (dados) => dados.perfil?.nome || dados.conta?.nome || '';
const nomeDoBanco = (conta) => (conta ? BANCOS[bancoValido(conta)]?.nome || conta.nome : 'Conta');

/** Cartões das contas dadas, para a folha do banco no Painel. */
export function cartoesDasContas(dados, ids) {
  ids = ids.filter((id) => ehDeBanco(dados.contas.find((c) => c.id === id)));
  if (!ids.length) return '';
  const meus = (dados.cartoes || []).filter((c) => ids.includes(c.contaId));
  return html`<section class="cc-da-conta"><header class="ini-secao__topo"><h3>Cartões</h3>
      <button type="button" class="ini-mais" data-novo-cartao="${ids[0]}">${icone('mais', 14)}<span class="rot">Cartão</span></button></header>
    ${meus.length ? html`<div class="cc-fila">${meus.map((c, i) => html`<button type="button" class="cc-botao ${formatoDe(bancoDe(dados, c), c.estilo) === 'em-pe' ? 'cc-botao--em-pe' : ''}" data-cartao="${c.id}" aria-label="Cartão final ${c.final}">${cartaoVisual(c, contaDe(dados, c), { atraso: i * 90, dono: donoDe(dados) })}</button>`)}</div>`
    : html`<p class="suave pequeno">Nenhum cartão nesta conta ainda.</p>`}</section>`;
}

// ---------- Cadastro ----------

export function abrirFormCartao(dados, { cartao = null, contaId, aoMudar, sobre = false } = {}) {
  const bancos = opcoesDeBanco(dados, cartao?.contaId || contaId);
  // começa pelo banco: só vem escolhido se veio de dentro de um, ou se há um só
  const meus = bancos.filter(([id]) => !semConta(id));
  const inicial = meus.find(([id]) => id === contaId)?.[0] || (meus.length === 1 ? meus[0][0] : '');
  const c = cartao || { tipo: 'credito', contaId: inicial, final: '', nome: '', bandeira: '', fechamento: '', vencimento: '', limite: 0 };
  if (!c.bandeira) c.bandeira = bandeiraPadrao(bancoDe(dados, c), c.tipo);
  const dias = [['', 'Escolha'], ...Array.from({ length: 31 }, (_, i) => [i + 1, `Dia ${i + 1}`])];
  const folha = abrirFolha(folhaForm('cartao', cartao ? 'Editar cartão' : 'Novo cartão', html`
    <div class="campo"><span>Banco</span>
      <div class="cc-bancos" role="radiogroup" aria-label="Banco">${bancos.map(([id, b]) => html`
        <label class="ini-banco-op"><input type="radio" name="contaId" value="${id}" ${id === c.contaId ? 'checked' : ''}>${selo(b)}<small>${BANCOS[b].nome}</small>${semConta(id) ? html`<em>criar conta</em>` : ''}</label>`)}
      </div>
    </div>
    <div class="cc-resto" data-resto ${c.contaId ? '' : 'hidden'}>
    <div class="cc-escolha">
      <div class="cc-carrossel" data-carrossel></div>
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
  const final = form.elements.final;
  final.value = c.final;
  final.maxLength = 4;
  final.inputMode = 'numeric';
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
    form.querySelector('[data-nome-estilo]').textContent = `${nome} · ${i + 1} de ${estilos().length}`;
    form.querySelectorAll('[data-passo]').forEach((b) => { b.disabled = !estilos()[i + Number(b.dataset.passo)]; });
  };
  let bandeiraMexida = !!cartao;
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
    form.querySelector('[type=submit] .rot, [type=submit]').textContent = falta ? `Criar conta ${BANCOS[banco].nome}` : textoSalvar;
    form.querySelector('[data-so-credito]').hidden = f.tipo === 'debito';
    if (!estilosDoBanco(banco).some(([id]) => id === f.estilo)) form.elements.estilo.value = '';
    const cor = cartao?.contaId === f.contaId ? cartao.cor : corDoBanco(banco);
    form.querySelector('.cc-escolha__dica').hidden = estilosDoBanco(banco).length < 2;
    montar(trilho, html`${estilosDoBanco(banco).map(([estilo]) => html`<div class="cc-slide ${formatoDe(banco, estilo) === 'em-pe' ? 'cc-slide--em-pe' : ''}">${cartaoVisual(
      { ...f, cor, estilo, bandeira: bandeiraMexida ? f.bandeira : bandeiraDoEstilo(banco, f.tipo, estilo), final: String(f.final).padStart(4, '•').slice(-4) }, contaDe(dados, f), { classe: 'cc--parado', dono: donoDe(dados) })}</div>`)}`);
    const i = indice();
    marcar(i);
    trilho.scrollLeft = centro(trilho.children[i]);
    inflar();
  };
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
    if (e.target.name === 'final') previa();
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'bandeira') bandeiraMexida = true;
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
      folha.fechar();
      if (location.hash === '#/contas') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/contas';
      return;
    }
    const r = salvarCartao({ ...ler(), cor: cartao?.contaId === ler().contaId ? cartao.cor : corDoBanco(bancoDe(dados, ler())) }, dados.cartoes);
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    const botao = form.querySelector('[type=submit]');
    botao.disabled = true;
    try {
      await gravarRaiz(dados, { cartoes: r.lista });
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

function corpoCartao(dados, c, ref, confirmando) {
  const conta = contaDe(dados, c);
  const credito = c.tipo === 'credito';
  let miolo;
  if (credito) {
    const f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes);
    const usado = limiteUsado(dados.lancamentos, c);
    const disponivel = Math.max(0, c.limite - usado);
    miolo = html`
      ${c.limite > 0 ? html`<div class="cc-limite">
        <div class="cc-limite__linha"><span>Disponível <b>${valor(disponivel)}</b></span><span>Usado <b>${valor(usado)}</b></span></div>
        <span class="ini-meta__barra" aria-hidden="true"><i style="width:${Math.min(100, (usado / c.limite) * 100).toFixed(1)}%"></i></span>
        <small class="suave">Limite de ${valor(c.limite)}</small></div>` : ''}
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
      : html`<p class="suave pequeno cc-vazia">Nenhuma compra nesta fatura.</p>`}`;
  } else {
    const meus = dados.lancamentos.filter((l) => l.cartaoId === c.id && l.forma === 'debito')
      .sort((a, b) => (b._vencimento || 0) - (a._vencimento || 0)).slice(0, 30);
    miolo = html`<p class="suave pequeno cc-vazia">O débito sai da conta ${conta?.nome || ''} na hora. ${meus.length ? 'Últimas compras:' : 'Nenhuma compra ainda.'}</p>
      <ul class="ana-itens">${meus.map((l) => html`<li><span><b>${l.descricao}</b><small>${l.dataLancamento || ''}</small></span>${valor(paraNumero(l.valor))}</li>`)}</ul>`;
  }
  return html`${topoFolha([nomeDoBanco(conta), nomeDoModelo(bancoDe(dados, c), c.estilo)].filter(Boolean).join(' '))}
    <div class="cc-previa">${cartaoVisual(c, conta, { dono: donoDe(dados) })}</div>
    ${miolo}
    <div class="folha__acoes"><div class="acoes-linha">
      <button type="button" class="botao botao--vidro" data-editar-cartao>${icone('editar', 18)}<span class="rot">Editar</span></button>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar-cartao>${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    </div></div>`;
}

export function abrirCartao(dados, id, { aoMudar, sobre = false } = {}) {
  const acharCartao = () => (dados.cartoes || []).find((c) => c.id === id);
  let cartao = acharCartao();
  if (!cartao) return;
  let ref = cartao.tipo === 'credito' ? faturaAtual(cartao) : null;
  // abre na fatura que pede atenção: a anterior, se ainda não foi paga
  if (ref) {
    const ant = new Date(ref.ano, ref.mes - 1, 1);
    if (faturaDoMes(dados.lancamentos, cartao, ant.getFullYear(), ant.getMonth()).aberto > 0) ref = { ano: ant.getFullYear(), mes: ant.getMonth() };
  }
  let confirmando = false, apagando = false, gravando = false;
  const folha = abrirFolha(corpoCartao(dados, cartao, ref, false), {
    rotulo: `Cartão final ${cartao.final}`,
    sobre,
    aoClicar: async (e, fl) => {
      const b = e.target.closest('button');
      if (!b || gravando) return;
      const redesenhar = () => {
        fl.corpo.classList.add('cc-parada'); // trocar de fatura não repete a entrada do cartão
        fl.trocar(corpoCartao(dados, cartao, ref, confirmando), { manterRolagem: true });
      };
      if (b.dataset.fatura) {
        const d = new Date(ref.ano, ref.mes + Number(b.dataset.fatura), 1);
        ref = { ano: d.getFullYear(), mes: d.getMonth() }; confirmando = false; redesenhar();
      } else if (b.hasAttribute('data-pagar-fatura')) { confirmando = true; redesenhar(); } else if (b.hasAttribute('data-confirmar-fatura')) {
        const docs = pagarFatura(dados.lancamentos, dados.brutos.despesas, cartao, ref.ano, ref.mes, fl.corpo.querySelector('[name=contaPagar]').value);
        gravando = true; b.disabled = true;
        try {
          await gravarMudancas(dados, { docs });
          avisar(`Fatura de ${nomeMes(ref.mes)} paga.`, 'sucesso');
          confirmando = false; redesenhar(); aoMudar?.();
        } catch (erro) {
          console.error('Norte: falha ao gravar', erro);
          avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
          b.disabled = false;
        } finally { gravando = false; }
      } else if (b.hasAttribute('data-editar-cartao')) {
        abrirFormCartao(dados, { cartao, aoMudar, sobre: true });
      } else if (b.hasAttribute('data-apagar-cartao')) {
        if (!apagando) { apagando = true; b.querySelector('.rot').textContent = 'Tocar de novo para apagar'; return; }
        gravando = true;
        try {
          await gravarRaiz(dados, { cartoes: dados.cartoes.filter((c) => c.id !== id) });
          avisar('Cartão apagado. Os lançamentos continuam no extrato.', 'sucesso');
          fl.fechar(); aoMudar?.();
        } catch (erro) {
          console.error('Norte: falha ao gravar', erro);
          avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
        } finally { gravando = false; }
      }
    },
  });
  return folha;
}

// ---------- A tela com todos ----------

function resumoDoCartao(dados, c) {
  if (c.tipo !== 'credito') return html`<span class="cc-item__linha"><span>Débito</span><span>${contaDe(dados, c)?.nome || ''}</span></span>`;
  const ref = faturaAtual(c);
  const f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes);
  return html`<span class="cc-item__linha"><span>Fatura de ${nomeMes(f.mes)}</span><b>${valor(f.total)}</b></span>
    <span class="cc-item__linha cc-item__linha--2"><span>vence ${dataBR(f.vencimento).slice(0, 5)}</span>${c.limite > 0 ? html`<span>disponível ${valor(Math.max(0, c.limite - limiteUsado(dados.lancamentos, c)))}</span>` : ''}</span>`;
}

export function telaCartoes(dados) {
  const cartoes = dados.cartoes || [];
  return html`<section class="extrato cartoes">
    <header class="extrato__topo"><h1 class="extrato__titulo">Cartões</h1>
      <button type="button" class="ini-mais" data-novo-cartao="">${icone('mais', 16)}<span class="rot">Cartão</span></button></header>
    ${cartoes.length ? html`<ul class="cc-lista">${cartoes.map((c, i) => html`<li><button type="button" class="cc-item" data-cartao="${c.id}" aria-label="Cartão final ${c.final}">
        ${cartaoVisual(c, contaDe(dados, c), { atraso: i * 110, dono: donoDe(dados) })}${resumoDoCartao(dados, c)}</button></li>`)}</ul>`
    : html`<div class="sal-comece"><h2>Seus cartões aqui</h2>
      <p class="suave">Cadastre os de débito e crédito. No crédito, cada compra entra na fatura certa e só sai da conta no vencimento.</p>
      <button type="button" class="botao botao--branco" data-novo-cartao=""><span class="rot">Cadastrar um cartão</span></button></div>`}
  </section>`;
}

export function montarCartoes(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const renderizar = () => montar(raiz, telaCartoes(dados));
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cartao],[data-novo-cartao]');
    if (!b) return;
    if (b.dataset.cartao) abrirCartao(dados, b.dataset.cartao, { aoMudar: renderizar });
    else abrirFormCartao(dados, { aoMudar: renderizar });
  });
  renderizar();
}
