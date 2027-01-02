// Cartões: o desenho de cada cartão (como num app de banco, só com os 4 últimos
// números), a tela com todos, a folha com fatura e limite e o cadastro. Os
// mesmos cartões aparecem dentro de cada conta, no Painel. Regras em
// motor/cartoes.js; gravação só por dados/gravacao.js.
import { contar } from '../dados/uso.js';
import { html, montar, avisar, seguro } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { logoDoLancamento } from '../ui/logo-marca.js';
import { listaDeCategorias, iconeDaCategoria } from '../dados/categorias.js';
import { porCategoria } from '../motor/analise.js';
import { abrirFolha } from '../ui/folha.js';
import { ligarPaginas } from '../ui/paginar.js';
import { topoFolha, folhaForm, campoTexto, campoMoeda, campoNumero, campoLista, campoSegmento, interruptor, mascara } from '../ui/campos.js';
import { bancoValido, selo } from '../ui/selo.js';
import { escolherBanco, ligarEscolhaDeBanco } from '../ui/escolher-banco.js';
import { cartaoVisual, bandeiraPadrao, bandeiraDoEstilo, estilosDoBanco, nomeDoModelo, preCarregarCartoes, legendaDoCartao, soDebito, semCartao } from '../ui/cartao-visual.js';
import { BANCOS, BANCOS_ORDEM } from '../dados/bancos.js';
import { salvarCartao, faturaDoMes, faturaAtual, quebraDoUsado, contaDoCartao, pagarFatura, corDoBanco, BANDEIRAS } from '../motor/cartoes.js';
import { paraNumero, formatarMoeda } from '../motor/dinheiro.js';
import { nomeMes, dataBR } from '../motor/datas.js';
import { ehCofrinho, salvarConta } from '../motor/contas.js';
import { CONTA_PADRAO } from '../motor/saldos.js';
import { semAcento } from '../motor/busca.js';
import { gravarRaiz, gravarMudancas, gravarContas } from '../dados/gravacao.js';
import { abrirQualCartao } from './qualcartao.js';
import { ligarLeque } from '../ui/leque.js';

/** "Nubank Ultravioleta", o nome do cartão. */
export const nomeDoCartao = (dados, c) => [nomeDoBanco(contaDe(dados, c)), nomeDoModelo(bancoDe(dados, c), c.estilo, c.tipo)].filter(Boolean).join(' ');

const SITUACAO = { vazia: 'Sem compras', aberta: 'Aberta', fechada: 'Fechada', atrasada: 'Atrasada', paga: 'Paga' };

// cartão é só de banco: cofrinho, carteira física e "outra conta" (dinheiro com
// alguém, por exemplo) não têm cartão
const ehDeBanco = (conta) => !!conta && !ehCofrinho(conta) && bancoValido(conta) !== 'carteira';
const contaDe = (dados, c) => contaDoCartao(dados, c)
  || (String(c.contaId).startsWith('novo:') ? { id: c.contaId, banco: c.contaId.slice(5), nome: BANCOS[c.contaId.slice(5)]?.nome } : undefined);
/**
 * Todos os bancos, os da pessoa primeiro. Com conta, a conta por trás é a do
 * cartão (`atual`), senão a que leva o nome do banco, senão a primeira. Sem
 * conta o valor é "novo:banco": o cartão se cadastra do mesmo jeito, e ligar a
 * uma conta é opcional. Banco que não tem cartão no Brasil só aparece a quem já cadastrou.
 */
function opcoesDeBanco(dados, atual) {
  const todas = [...BANCOS_ORDEM.filter((b) => !BANCOS[b].icone), 'outros'].filter((b) => !semCartao(b) || b === atual?.slice?.(5) || dados.contas.some((c) => c.id === atual && bancoValido(c) === b)).map((b) => {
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
const temCarteiraEm = (dados) => dados.contas.some((c) => c.id === CONTA_PADRAO);
const finalNoCartao = (v) => String(v).padStart(4, '•').slice(-4);
const nomeDoBanco = (conta) => (conta ? (bancoValido(conta) !== 'outros' && BANCOS[bancoValido(conta)]?.nome) || conta.nome : 'Conta');

/** Cartões das contas dadas, para a folha do banco no Painel. */
export function cartoesDasContas(dados, ids) {
  ids = ids.filter((id) => ehDeBanco(dados.contas.find((c) => c.id === id)));
  if (!ids.length) return '';
  // o cartão de outro banco que só é pago por esta conta não é desta conta
  const meus = (dados.cartoes || []).filter((c) => ids.includes(c.contaId) && !c.banco);
  return html`<section class="cc-da-conta"><header class="ini-secao__topo"><h3>Cartões</h3>
      <button type="button" class="ini-mais" data-novo-cartao="${ids[0]}">${icone('mais', 14)}<span class="rot">Cartão</span></button></header>
    ${meus.length ? html`<div class="cc-fila">${meus.map((c, i) => html`<button type="button" class="cc-botao" data-cartao="${c.id}" aria-label="Cartão final ${c.final}">${cartaoVisual(c, contaDe(dados, c), { atraso: i * 90, dono: donoDe(dados) })}<small class="cc-legenda">${legendaDoCartao(c)}</small></button>`)}</div>`
    : html`<p class="suave pequeno">Nenhum cartão nesta conta ainda.</p>`}</section>`;
}

// ---------- Cadastro ----------

export function abrirFormCartao(dados, { cartao = null, contaId, aoMudar, sobre = false } = {}) {
  preCarregarCartoes();
  // cartão sem conta no banco dele: se a conta já existe agora, é ela; senão, segue "novo:banco"
  const semLigacao = cartao?.banco ? `novo:${cartao.banco}` : '';
  const bancos = opcoesDeBanco(dados, semLigacao || cartao?.contaId || contaId);
  // começa pelo banco: só vem escolhido se veio de dentro de um, ou se há um só
  const meus = bancos.filter(([id]) => !semConta(id));
  const inicial = meus.find(([id]) => id === contaId)?.[0] || (meus.length === 1 ? meus[0][0] : '');
  const c = cartao ? { ...cartao, banco: undefined, contaId: semLigacao ? bancos.find(([, b]) => b === cartao.banco)?.[0] || semLigacao : cartao.contaId } : { tipo: 'credito', final: '', nome: '', bandeira: '', fechamento: '', vencimento: '', limite: 0, contaId: inicial };
  if (!c.bandeira) c.bandeira = bandeiraPadrao(bancoDe(dados, c), c.tipo);
  const dias = [['', 'Escolha'], ...Array.from({ length: 31 }, (_, i) => [i + 1, `Dia ${i + 1}`])];
  // "+ Cartão" de dentro de uma conta: o banco é o dela, vai direto aos cartões dele
  const fixo = !cartao && !!contaId && inicial === contaId;
  const titulo = cartao ? 'Editar cartão' : fixo && bancoDe(dados, c) !== 'outros' ? `Novo cartão ${BANCOS[bancoDe(dados, c)].nome}` : 'Novo cartão';
  const folha = abrirFolha(folhaForm('cartao', titulo, html`
    ${escolherBanco({ nome: 'contaId', opcoes: bancos.map(([id, b]) => [id, b, semConta(id) ? '' : 'meu']), atual: c.contaId, classe: 'cc-bancos', fixo, rotulos: { outros: 'Outro banco' } })}
    <div class="cc-resto" data-resto ${c.contaId ? '' : 'hidden'}>
    <div class="cc-escolha">
      <p class="cc-escolha__titulo"><b data-modelos-titulo></b><span data-modelos-conta></span></p>
      <div class="cc-modelos" data-modelos role="group" aria-label="Modelos deste banco"></div>
      <div class="cc-carrossel" data-carrossel></div>
      <div class="cc-escolha__dica">
        <button type="button" data-passo="-1" aria-label="Aparência anterior">${icone('voltar', 18)}</button>
        <p aria-live="polite"><b data-nome-estilo></b></p>
        <button type="button" data-passo="1" aria-label="Próxima aparência">${icone('seta', 18)}</button>
      </div>
      <p class="cc-legenda" data-legenda></p>
      <input type="hidden" name="estilo" value="${c.estilo || ''}">
    </div>
    <div class="cc-dados" data-dados>
    <div data-tipo>${campoSegmento('Tipo', 'tipo', [['credito', 'Crédito'], ['debito', 'Débito']], c.tipo)}</div>
    <p class="suave pequeno" data-so-debito hidden>Este banco só tem cartão de débito.</p>
    ${campoNumero('final', '4 últimos números', '', '', { exemplo: '1234' })}
    ${campoTexto('apelido', 'Apelido (opcional)', c.apelido, 'Ex.: cartão da Ana, viagens')}
    ${campoLista('bandeira', 'Bandeira', Object.entries(BANDEIRAS), c.bandeira)}
    <div data-sem-conta hidden><label class="campo"><span data-paga-rotulo>Conta que paga (opcional)</span><select name="paga"></select></label>
      <p class="suave pequeno" data-paga-dica></p></div>
    <div data-so-credito>
      <div class="duas">
        ${campoLista('fechamento', 'Fatura fecha', dias, c.fechamento)}
        ${campoLista('vencimento', 'Fatura vence', dias, c.vencimento)}
      </div>
      ${campoMoeda('limite', 'Limite', c.limite)}
      ${interruptor('debitoAutomatico', 'Débito automático', c.debitoAutomatico, 'No vencimento, a fatura sai da conta sozinha')}
    </div>
    </div>
    </div>`), { rotulo: 'Cartão', sobre, antesDeSair: (sair) => segurar(sair) });
  const form = folha.corpo.querySelector('form');
  ligarEscolhaDeBanco(form, 'Nenhum banco com esse nome.');
  const final = form.elements.final;
  final.value = c.final;
  final.maxLength = 4;
  final.inputMode = 'numeric';
  form.elements.apelido.maxLength = 24;
  const temCarteira = () => temCarteiraEm(dados);
  const ler = () => ({
    ...Object.fromEntries(new FormData(form)), id: cartao?.id, nome: cartao?.nome || '',
    limite: paraNumero(form.elements.limite.value || '0'), debitoAutomatico: form.elements.debitoAutomatico.checked,
  });
  const trilho = form.querySelector('[data-carrossel]');
  const botaoSalvar = form.querySelector('[type=submit]');
  /** O que está no formulário, para saber se há mudança a perder. */
  const retrato = () => JSON.stringify(Object.entries(ler()).filter(([k]) => k !== 'id'));
  let deInicio = '';
  /** Editando e com mudança: pergunta antes de jogar fora. */
  function segurar(sair) {
    if (!cartao || retrato() === deInicio) return true;
    if (form.querySelector('[data-descartar]')) return false;
    const aviso = document.createElement('div');
    aviso.className = 'cc-descartar'; aviso.dataset.descartar = ''; aviso.setAttribute('role', 'alertdialog'); aviso.setAttribute('aria-label', 'Descartar as alterações?');
    montar(aviso, html`<p><b>Descartar as alterações?</b><span class="suave pequeno">O que você mudou neste cartão ainda não foi salvo.</span></p>
      <div class="acoes-linha"><button type="button" class="botao botao--vidro" data-seguir>Continuar</button><button type="button" class="botao botao--vidro botao--perigo" data-jogar>Descartar</button></div>`);
    aviso.addEventListener('click', (e) => {
      if (e.target.closest('[data-seguir]')) aviso.remove();
      else if (e.target.closest('[data-jogar]')) sair();
    });
    form.append(aviso);
    aviso.querySelector('[data-seguir]').focus();
    return false;
  }
  const estilos = () => estilosDoBanco(bancoDe(dados, ler()));
  const indice = () => Math.max(0, estilos().findIndex(([id]) => id === form.elements.estilo.value));
  /** Marca a aparência `i` como a escolhida (sem rolar). */
  const marcar = (i) => {
    const [id, nome] = estilos()[i];
    form.elements.estilo.value = id;
    // cada aparência é um cartão de verdade: a bandeira vem junto, até a pessoa escolher outra
    if (!bandeiraMexida) form.elements.bandeira.value = bandeiraDoEstilo(bancoDe(dados, ler()), ler().tipo, id);
    [...trilho.children].forEach((el, k) => el.classList.toggle('ativo', k === i));
    form.querySelectorAll('[data-modelo]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.modelo) === i)));
    form.querySelector('[data-nome-estilo]').textContent = `${nome} · ${i + 1} de ${estilos().length}`;
    form.querySelectorAll('[data-passo]').forEach((b) => { b.disabled = !estilos()[i + Number(b.dataset.passo)]; });
  };
  // no cartão que já existe, a bandeira só fica presa se for diferente da que o modelo traz
  let bandeiraMexida = !!cartao && cartao.bandeira !== bandeiraDoEstilo(bancoDe(dados, c), c.tipo, c.estilo || '');
  const centro = (el) => el.offsetLeft - (trilho.clientWidth - el.offsetWidth) / 2;
  /** Tamanho de cada cartão conforme a distância até o meio, a cada quadro da rolagem. */
  const inflar = () => {
    const meio = trilho.scrollLeft + trilho.clientWidth / 2;
    for (const el of trilho.children) el.style.setProperty('--longe', Math.min(1, Math.abs(el.offsetLeft + el.offsetWidth / 2 - meio) / (el.offsetWidth || 1)).toFixed(3));
  };
  /** Os modelos do banco pelo nome, antes do formulário: escolher um leva o cartão para o meio. */
  const mostrarModelos = (banco) => {
    const lista = estilosDoBanco(banco), varios = lista.length > 1;
    form.querySelector('.cc-escolha__dica').hidden = !varios;
    form.querySelector('[data-modelos-titulo]').textContent = varios ? 'Qual é o seu?' : lista[0][2]?.arte ? 'Seu cartão' : 'Cartão na cor do banco';
    form.querySelector('[data-modelos-conta]').textContent = varios ? `${lista.length} modelos` : lista[0][2]?.arte ? 'Um modelo deste banco' : 'Ainda sem o desenho real';
    const caixa = form.querySelector('[data-modelos]');
    caixa.hidden = !varios;
    montar(caixa, varios ? html`${lista.map(([, nome], k) => html`<button type="button" data-modelo="${k}" aria-pressed="false">${nome}</button>`)}` : '');
  };
  const previa = () => {
    const f = ler();
    form.querySelector('[data-resto]').hidden = !f.contaId;
    form.querySelector('[type=submit]').hidden = !f.contaId;
    if (!f.contaId) return;
    const banco = bancoDe(dados, f);
    if (soDebito(banco) && f.tipo !== 'debito') { form.querySelector('[name=tipo][value=debito]').checked = true; f.tipo = 'debito'; if (!bandeiraMexida) form.elements.bandeira.value = f.bandeira = bandeiraPadrao(banco, 'debito'); }
    form.querySelector('[data-tipo]').hidden = soDebito(banco);
    form.querySelector('[data-so-debito]').hidden = !soDebito(banco);
    form.querySelector('[data-so-credito]').hidden = f.tipo === 'debito';
    // sem conta nesse banco: dá para salvar assim mesmo; ligar a uma conta é escolha da pessoa
    const avulso = semConta(f.contaId);
    form.querySelector('[data-sem-conta]').hidden = !avulso;
    if (avulso) {
      const paga = form.elements.paga, antes = paga.dataset.banco === banco ? paga.value : cartao?.banco === banco && cartao.contaId !== CONTA_PADRAO ? cartao.contaId : '';
      if (paga.dataset.banco !== banco) {
        montar(paga, html`<option value="">Escolher depois</option><option value="criar">Criar a conta ${banco === 'outros' ? 'deste banco' : BANCOS[banco].nome} agora</option>${dados.contas.filter((x) => !ehCofrinho(x)).map((x) => html`<option value="${x.id}">${x.nome}</option>`)}`);
        paga.value = antes; paga.dataset.banco = banco;
      }
      form.querySelector('[data-paga-rotulo]').textContent = f.tipo === 'debito' ? 'Conta de onde sai (opcional)' : 'Conta que paga a fatura (opcional)';
      form.querySelector('[data-paga-dica]').textContent = temCarteira() ? 'Sem escolher, o que sai deste cartão conta na Carteira até você ligar a uma conta.' : 'Sem escolher, a conta deste banco nasce junto, com saldo zero.';
    }
    form.querySelector('[data-legenda]').textContent = legendaDoCartao({ ...f, final: finalNoCartao(f.final) });
    if (!estilosDoBanco(banco).some(([id]) => id === f.estilo)) form.elements.estilo.value = '';
    const cor = cartao?.contaId === f.contaId ? cartao.cor : corDoBanco(banco);
    mostrarModelos(banco);
    montar(trilho, html`${estilosDoBanco(banco).map(([estilo]) => html`<div class="cc-slide">${cartaoVisual(
      { ...f, cor, estilo, bandeira: bandeiraMexida ? f.bandeira : bandeiraDoEstilo(banco, f.tipo, estilo), final: finalNoCartao(f.final) }, contaDe(dados, f), { classe: 'cc--parado', dono: donoDe(dados) })}</div>`)}`);
    trilho.classList.toggle('cc-carrossel--um', estilosDoBanco(banco).length < 2);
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
    const b = e.target.closest('[data-passo], [data-modelo]');
    if (!b) return;
    const el = trilho.children[b.dataset.modelo ? Number(b.dataset.modelo) : indice() + Number(b.dataset.passo)];
    if (el) trilho.scrollTo({ left: centro(el), behavior: 'smooth' });
  });
  form.addEventListener('input', (e) => {
    if (e.target === final) final.value = final.value.replace(/\D/g, '').slice(0, 4);
    if (e.target.matches('[data-moeda]')) mascara(e.target);
    if (e.target === final) form.querySelector('[data-legenda]').textContent = legendaDoCartao({ ...ler(), final: finalNoCartao(final.value) });
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'bandeira') bandeiraMexida = true;
    // outro banco começa pelo primeiro cartão dele, não pelo de nome parecido (há Platinum em vários)
    if (e.target.name === 'contaId') bandeiraMexida = false; // outro banco, outro cartão: a bandeira volta a ser a dele
    if (e.target.name === 'contaId') form.elements.estilo.value = cartao?.contaId === e.target.value ? cartao.estilo || '' : '';
    // a bandeira acompanha o banco e o tipo, até a pessoa escolher outra
    if (['contaId', 'tipo'].includes(e.target.name) && !bandeiraMexida) form.elements.bandeira.value = bandeiraDoEstilo(bancoDe(dados, ler()), ler().tipo, ler().estilo);
    if (['contaId', 'tipo', 'bandeira'].includes(e.target.name)) previa();
    // a lista de bancos é alta: ao escolher, o cartão sobe para a vista
    if (e.target.name === 'contaId') form.querySelector('[data-resto]').scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = ler(), banco = bancoDe(dados, f);
    let nova = null;
    if (semConta(f.contaId)) {
      if (f.paga === 'criar' || (!f.paga && !temCarteira())) {
        nova = salvarConta({ banco, nome: banco === 'outros' ? f.apelido || 'Outro banco' : '', tipo: 'corrente', saldoInicial: 0 }, dados.brutos.contas.length ? dados.brutos.contas : dados.contas).doc;
        f.contaId = nova.id;
      } else { f.banco = banco; f.contaId = f.paga || CONTA_PADRAO; }
    }
    const r = salvarCartao({ ...f, cor: cartao?.contaId === f.contaId ? cartao.cor : corDoBanco(banco) }, dados.cartoes);
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    const botao = form.querySelector('[type=submit]');
    botao.disabled = true;
    try {
      const novo = r.lista.length > (dados.cartoes || []).length;
      if (nova) await gravarContas(dados, { docs: [nova] });
      await gravarRaiz(dados, { cartoes: r.lista });
      if (novo) contar('criar.cartao');
      avisar(nova ? `Cartão salvo. A conta ${nova.nome} foi criada com saldo zero.` : 'Cartão salvo.', 'sucesso');
      folha.fechar();
      aoMudar?.();
    } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      botao.disabled = false;
    }
  });
  previa();
  deInicio = retrato();
}

// ---------- Um cartão: limite, fatura e pagamento ----------

/** O dedo para os lados passa a fatura, como as setas. */
const passarFaturas = (raiz) => ligarPaginas(raiz, {
  area: '.cc-faturas',
  partes: (el) => [...el.children],
  ir: (d) => raiz.querySelector(`[data-fatura="${d}"]`)?.click(),
});

/** A fatura que pede atenção: a anterior, se ainda não foi paga; senão, a de agora. */
function faturaDaVez(dados, c) {
  const ref = faturaAtual(c), ant = new Date(ref.ano, ref.mes - 1, 1);
  return faturaDoMes(dados.lancamentos, c, ant.getFullYear(), ant.getMonth()).aberto > 0 ? { ano: ant.getFullYear(), mes: ant.getMonth() } : ref;
}

/** De onde vem o usado do limite: a conta fecha na tela (fatura + o que já está comprometido = usado). */
function contaDoLimite(dados, c, ref) {
  const q = quebraDoUsado(dados.lancamentos, c, ref);
  const partes = [[`Fatura de ${nomeMes(ref.mes)} em aberto`, q.fatura], ['Parcelas e próximas faturas', q.depois], ['Faturas anteriores em aberto', q.antes]].filter(([, v], i) => i < 2 || v > 0.005);
  return html`<details class="cc-conta"><summary>De onde vem o limite usado${icone('baixo', 16)}</summary>
    <dl class="cc-usado">${partes.map(([nome, v]) => html`<div><dt>${nome}</dt><dd>${valor(v)}</dd></div>`)}<div class="cc-usado__total"><dt>Usado de ${valor(c.limite)}</dt><dd>${valor(q.usado)}</dd></div></dl></details>`;
}

/** A barra do limite, na lista de cartões. */
function barraDoLimite(dados, c, ref) {
  const { usado } = quebraDoUsado(dados.lancamentos, c, ref);
  const passou = usado > c.limite + 0.005;
  return html`<div class="cc-limite ${passou ? 'cc-limite--estourado' : ''}">
    <span class="ini-meta__barra" aria-hidden="true">${passou ? html`<i style="width:${((c.limite / usado) * 100).toFixed(1)}%"></i><i class="cc-limite__excesso"></i>` : html`<i style="width:${Math.min(100, (usado / c.limite) * 100).toFixed(1)}%"></i>`}</span>
    ${passou ? html`<p class="cc-limite__alerta"><b>${valor(usado - c.limite)}</b> acima do limite de ${valor(c.limite)}</p>` : ''}</div>`;
}

/** O anel: quanto do limite está usado. Já nasce no lugar certo, sem animação. */
function anelDoLimite(parte) {
  const volta = 2 * Math.PI * 41, tam = Math.min(1, parte) * volta;
  return seguro(`<svg class="painel__anel ${parte > 1 ? 'painel__anel--passou' : ''}" viewBox="0 0 92 92" role="img" aria-label="${Math.round(parte * 100)}% do limite usado"><circle cx="46" cy="46" r="41"/><circle class="painel__arco" cx="46" cy="46" r="41" stroke-dasharray="${tam.toFixed(1)} ${(volta - tam).toFixed(1)}" transform="rotate(-90 46 46)"/><text x="46" y="48" text-anchor="middle" font-size="21" font-weight="500">${Math.round(parte * 100)}%</text><text x="46" y="62" text-anchor="middle" font-size="10.5">do limite</text></svg>`);
}

/** O painel cinza: a fatura, o anel do limite, o livre e onde ela mais pesou. */
function painelDaFatura(dados, c, f) {
  const categorias = listaDeCategorias(dados);
  const usado = c.limite > 0 ? quebraDoUsado(dados.lancamentos, c, faturaDaVez(dados, c)).usado : 0;
  const livre = Math.round((c.limite - usado) * 100) / 100;
  const maiores = porCategoria(f.itens.filter((l) => l._valor > 0)).slice(0, 4);
  return html`<div class="painel">
    <div class="painel__alto ${c.limite > 0 ? '' : 'painel__alto--so'}" style="--letras:${Math.max(formatarMoeda(f.total).length, formatarMoeda(Math.abs(livre)).length)}">
      <div><strong class="cc-total">${valor(f.total)}</strong><small>Fatura</small></div>
      ${c.limite > 0 ? html`${anelDoLimite(usado / c.limite)}<div><strong class="${livre < -0.005 ? 'sai' : ''}">${valor(Math.abs(livre))}</strong><small>${livre < -0.005 ? 'Acima do limite' : 'Limite livre'}</small></div>` : ''}
    </div>
    ${maiores.length > 1 ? html`<ul class="painel__cats">${maiores.map((g) => html`<li>${icone(iconeDaCategoria(categorias.find((x) => x.nome === g.nome) || g.nome), 26)}<b>${inteiro(g.valor)}</b><small>${g.nome}</small></li>`)}</ul>` : ''}
  </div>`;
}
/** Sem centavos: nas quatro categorias o que importa é o tamanho. */
const inteiro = (n) => html`<span class="valor num">${Math.round(n).toLocaleString('pt-BR')}</span>`;

/** Uma compra da fatura, com a linha na base mostrando quanto dela é esta compra. */
function compraDaFatura(l, f, dados, categorias) {
  const parte = f.total > 0 ? Math.max(0, Math.min(1, l._valor / f.total)) : 0;
  return html`<li class="compra"><span class="capa">${logoDoLancamento(l, dados, categorias)}</span>
    <span class="compra__nome"><b>${l.descricao || 'Sem descrição'}</b><small>${[l._compra ? dataBR(l._compra).slice(0, 5) : '', l.totalParcelas ? `parcela ${l.parcelaAtual} de ${l.totalParcelas}` : l.isRecorrente ? 'todo mês' : ''].filter(Boolean).join(' · ')}</small></span>
    <span class="compra__fim"><b>${valor(l._valor)}</b><small>${parte < 0.01 ? 'menos de 1' : Math.round(parte * 100)}% da fatura</small></span>
    <i style="width:${(parte * 100).toFixed(1)}%" aria-hidden="true"></i></li>`;
}

function comprasDaFatura(f, dados) {
  if (!f.itens.length) return html`<p class="suave pequeno cc-vazia">Nenhuma compra nesta fatura.</p>`;
  const categorias = listaDeCategorias(dados);
  const maior = f.itens.length > 2 ? f.itens.reduce((a, b) => (b._valor > a._valor ? b : a)) : null;
  const lista = (itens) => html`<ul class="ana-itens compras">${itens.map((l) => compraDaFatura(l, f, dados, categorias))}</ul>`;
  return html`${maior ? html`<h3 class="cc-titulo">Maior gasto</h3>${lista([maior])}` : ''}
    <h3 class="cc-titulo">${maior ? 'Os outros gastos' : 'Gastos'}</h3>${lista(f.itens.filter((l) => l !== maior))}`;
}

function mioloCartao(dados, c, ref, confirmando) {
  const credito = c.tipo === 'credito';
  let miolo;
  if (credito) {
    const f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes);
    miolo = html`
      <div class="cc-faturas" data-pagina>
      <div class="ext-mes" role="group" aria-label="Fatura">
        <button type="button" class="ext-mes__seta" data-fatura="-1" aria-label="Fatura anterior">${icone('voltar', 20)}</button>
        <span class="ext-mes__nome" aria-live="polite">Fatura de ${nomeMes(f.mes)} <span class="suave">${f.ano}</span></span>
        <button type="button" class="ext-mes__seta" data-fatura="1" aria-label="Próxima fatura">${icone('seta', 20)}</button></div>
      ${painelDaFatura(dados, c, f)}
      <p class="cc-situacao"><span class="etiqueta etiqueta--${f.situacao === 'paga' ? 'ok' : f.situacao === 'atrasada' ? 'perigo' : f.situacao === 'fechada' ? 'atencao' : 'neutro'}">${SITUACAO[f.situacao]}</span>
        <span>Fecha em ${dataBR(f.fechamento).slice(0, 5)} · vence em ${dataBR(f.vencimento).slice(0, 5)}${c.debitoAutomatico ? ' · débito automático' : ''}</span></p>
      ${f.aberto > 0 ? (confirmando ? html`<div class="cc-pagar">
          <label class="campo"><span>Pagar ${valor(f.aberto)} com a conta</span><select name="contaPagar">${dados.contas.filter((x) => !ehCofrinho(x)).map((x) => html`<option value="${x.id}" ${x.id === c.contaId ? 'selected' : ''}>${x.nome}</option>`)}</select></label>
          <button type="button" class="botao botao--branco" data-confirmar-fatura>Confirmar pagamento</button></div>`
      : html`<button type="button" class="botao botao--branco" data-pagar-fatura>${icone('pagar', 18)}<span class="rot">Pagar fatura</span></button>`) : ''}
      ${comprasDaFatura(f, dados)}
      </div>
      ${c.limite > 0 ? contaDoLimite(dados, c, faturaDaVez(dados, c)) : ''}`;
  } else {
    const meus = dados.lancamentos.filter((l) => l.cartaoId === c.id && l.forma === 'debito')
      .sort((a, b) => (b._vencimento || 0) - (a._vencimento || 0)).slice(0, 30);
    miolo = html`<p class="suave pequeno cc-vazia">O débito sai ${deOndeSai(dados, c)} na hora. ${meus.length ? 'Últimas compras:' : 'Nenhuma compra ainda.'}</p>
      <ul class="ana-itens">${meus.map((l) => html`<li><span><b>${l.descricao}</b><small>${l.dataLancamento || ''}</small></span>${valor(paraNumero(l.valor))}</li>`)}</ul>`;
  }
  return html`${miolo}
    <div class="folha__acoes"><button type="button" class="botao botao--vidro" data-editar-cartao>${icone('editar', 18)}<span class="rot">Editar cartão</span></button></div>
    <div class="cc-perigo"><p class="suave pequeno">Apagar tira o cartão do Vard. As compras continuam no Extrato.</p>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar-cartao>${icone('lixeira', 18)}<span class="rot">Apagar cartão</span></button></div>`;
}

/**
 * O que se faz com um cartão (trocar de fatura, pagar, editar, apagar), igual na
 * janela e na tela Cartões. `refazer()` redesenha o miolo; `sair()` tira de vista.
 */
function controlarCartao(dados, id, { refazer, sair, aoMudar, sobre = false }) {
  const achar = () => (dados.cartoes || []).find((c) => c.id === id);
  const cartao = achar();
  if (!cartao) return null;
  let ref = cartao.tipo === 'credito' ? faturaDaVez(dados, cartao) : null;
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
    <div class="cc-topo">${cartaoVisual(cartao, contaDe(dados, cartao), { dono: donoDe(dados), classe: 'cc--parado' })}<div><span class="cc-tag">${cartao.tipo === 'credito' ? 'Crédito' : 'Débito'}</span><p class="cc-legenda">${legendaDoCartao(cartao).split(' · ')[0]}</p></div></div>
    <div class="cc-aberto">${controle.miolo()}</div>`;
  folha = abrirFolha(corpo(), { rotulo: `Cartão final ${cartao.final}`, sobre, aoClicar: (e, fl) => controle.clicar(e, fl.corpo) });
  passarFaturas(folha.corpo);
  return folha;
}

// ---------- A tela com todos ----------

/** O que importa de um cartão sem precisar abrir: a fatura, quando vence e quanto ainda cabe no limite. */
function fatosDoCartao(dados, c) {
  if (c.tipo !== 'credito') return html`<p class="cc-fatos__debito">A compra sai ${deOndeSai(dados, c)} na hora.</p>`;
  const ref = faturaDaVez(dados, c), f = faturaDoMes(dados.lancamentos, c, ref.ano, ref.mes);
  const livre = c.limite > 0 ? Math.round((c.limite - quebraDoUsado(dados.lancamentos, c, ref).usado) * 100) / 100 : 0;
  return html`<dl class="cc-fatos">
      <div><dt>Fatura de ${nomeMes(f.mes)}</dt><dd>${valor(f.total)}</dd></div>
      <div><dt>${f.situacao === 'paga' ? 'Paga, vencia' : f.situacao === 'atrasada' ? 'Atrasada, venceu' : 'Vence'}</dt><dd class="${f.situacao === 'atrasada' ? 'cc-limite--passou' : ''}">${dataBR(f.vencimento).slice(0, 5)}</dd></div>
      <div><dt>Limite livre</dt><dd class="${livre < 0 ? 'cc-limite--passou' : ''}">${c.limite > 0 ? valor(Math.max(0, livre)) : 'Não informado'}</dd></div></dl>
    ${c.limite > 0 ? barraDoLimite(dados, c, ref) : ''}`;
}

/** A conta que paga de verdade: num cartão sem conta no banco dele, é outra. */
const deOndeSai = (dados, c) => { const nome = dados.contas.find((x) => x.id === c.contaId)?.nome; return nome ? `da conta ${nome}` : 'da conta'; };
/** Um cartão em pé, com os números ao lado. */
function fichaDoCartao(dados, c, { solto = false } = {}) {
  const nome = nomeDoCartao(dados, c);
  const corpo = html`<span class="cc-ficha__arte">${cartaoVisual(c, contaDe(dados, c), { classe: 'cc--parado', dono: donoDe(dados) })}</span>
    <span class="cc-item__nome"><b>${c.apelido || nome}</b><small>${c.apelido ? `${nome} ` : ''}${legendaDoCartao(c)}</small></span>`;
  const forma = 'cc-ficha--pe';
  if (solto) return html`<div class="cc-ficha ${forma}">${corpo}</div>`;
  return html`<li><div class="cc-ficha ${forma} cc-item" role="button" tabindex="0" data-cartao="${c.id}" aria-label="${`Abrir o cartão ${c.apelido || nome}, final ${c.final}`}">${corpo}<div class="cc-ficha__fatos">${fatosDoCartao(dados, c)}</div></div></li>`;
}

/** Arrumar a ordem: a mesma vale na tela e na escolha do lançamento. */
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

/** Os cartões abertos na mão, em leque: entram fechados e se abrem. Tocar num deles abre o cartão. */
function leque(dados, cartoes) {
  const mao = cartoes.slice(0, 5), meio = (mao.length - 1) / 2;
  // o primeiro da ordem fica na frente, à direita, como o de cima de um baralho aberto
  return html`<div class="cc-leque" style="--abre:${mao.length > 3 ? 13 : 16}deg" aria-hidden="true">${[...mao].reverse().map((c, i) => html`<button type="button" tabindex="-1" class="cc-leque__um" data-cartao="${c.id}" style="--p:${i - meio};--i:${i}">${cartaoVisual(c, contaDe(dados, c), { classe: 'cc--parado', dono: donoDe(dados) })}</button>`)}</div>`;
}

export function telaCartoes(dados) {
  const cartoes = dados.cartoes || [];
  return html`<section class="extrato cartoes">
    <header class="extrato__topo"><h1 class="extrato__titulo">Cartões</h1>
      <span class="cc-ordem__acoes">${cartoes.length > 1 ? html`<button type="button" class="ini-mais" data-ordem="iniciar">${icone('ordenar', 16)}<span class="rot">Ordenar</span></button>` : ''}
      <button type="button" class="ini-mais" data-novo-cartao="">${icone('mais', 16)}<span class="rot">Cartão</span></button></span></header>
    ${cartoes.length ? html`${cartoes.length > 1 ? leque(dados, cartoes) : ''}
      <button type="button" class="botao botao--vidro qc__abrir" data-qual>${icone('cartao', 18)}<span class="rot">Qual cartão usar?</span></button>
      ${cartoes.length === 1 ? html`<div class="cc-um">${fichaDoCartao(dados, cartoes[0], { solto: true })}<div data-abaixo></div></div>`
      : html`<ul class="cc-mesa">${cartoes.map((c) => fichaDoCartao(dados, c))}</ul>`}`
    : html`<div class="sal-comece"><h2>Seus cartões aqui</h2>
      <p class="suave">Cadastre os de débito e crédito. No crédito, cada compra entra na fatura certa e só sai da conta no vencimento.</p>
      <button type="button" class="botao botao--branco" data-novo-cartao=""><span class="rot">Cadastrar um cartão</span></button></div>`}
  </section>`;
}

export function montarCartoes(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let controle = null, ordem = null;
  const lista = () => dados.cartoes || [];

  function renderizar() {
    montar(raiz, ordem ? telaOrdem(dados, ordem) : telaCartoes(dados));
    const palco = raiz.querySelector('.cc-leque');
    if (palco) {
      const mao = ligarLeque(palco, { aoAbrir: (id) => {
        abrirCartao(dados, id, { aoMudar: renderizar });
        // fechou a janela: o cartão volta para o monte
        const vigia = new MutationObserver(() => { if (!document.documentElement.classList.contains('com-folha')) { vigia.disconnect(); mao.fechar(); } });
        vigia.observe(document.documentElement, { attributeFilter: ['class'] });
      } });
    }
    const abaixo = raiz.querySelector('[data-abaixo]');
    controle = null;
    if (!abaixo) return;
    // um cartão só: as informações dele já ficam à vista
    const mostrar = () => montar(abaixo, html`<div class="cc-aberto">${controle.miolo()}</div>`);
    controle = controlarCartao(dados, lista()[0].id, { refazer: mostrar, sair: () => {}, aoMudar: renderizar });
    mostrar();
  }
  raiz.addEventListener('click', async (e) => {
    if (e.target.closest('[data-qual]')) { abrirQualCartao(dados, (c) => c.apelido || nomeDoCartao(dados, c)); return; }
    const o = e.target.closest('[data-ordem],[data-mover-cartao]');
    if (o) {
      const acao = o.dataset.ordem;
      if (o.dataset.moverCartao) {
        const i = ordem.indexOf(o.dataset.moverCartao), j = i + Number(o.dataset.dir);
        [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
      } else if (acao === 'iniciar') { ordem = lista().map((c) => c.id); } else if (acao === 'cancelar') ordem = null;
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
    if (b?.dataset.cartao) abrirCartao(dados, b.dataset.cartao, { aoMudar: renderizar });
    else if (b) abrirFormCartao(dados, { aoMudar: renderizar });
    else if (controle && e.target.closest('.cc-aberto')) controle.clicar(e, raiz.querySelector('.cc-aberto'));
  });
  raiz.addEventListener('keydown', (e) => {
    const b = (e.key === 'Enter' || e.key === ' ') && e.target.closest('.cc-ficha[data-cartao]');
    if (b) { e.preventDefault(); b.click(); }
  });
  passarFaturas(raiz);
  renderizar();
}
