// Formulário de lançamento (Fase 3): novo gasto, nova entrada, transferência
// e edição. Monta os documentos com motor/lancamentos.js (mesmo formato do app
// atual) e grava por dados/gravacao.js (backup antes).
import { usuarioAtual } from '../firebase.js';
import { contar } from '../dados/uso.js';
import { abrirFormCartao } from './cartoes.js';
import { bancoValido } from '../ui/selo.js';
import { nomeDoModelo } from '../ui/cartao-visual.js';
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { estado } from '../ui/estado.js';
import { lerDataBR, dataBR, dataISO, diasNoMes, nomeMes } from '../motor/datas.js';
import { formatarNumero, formatarMoeda, paraNumero } from '../motor/dinheiro.js';
import { grupo as grupoDe, criarLancamento, editarLancamento, converterLancamento, criarTransferencia, dataDaParcela, TIPOS, PERIODICIDADES, TERCEIRO, ultimoMes } from '../motor/lancamentos.js';
import { dataDoPagamento } from '../motor/acoes.js';
import { gravarMudancas } from '../dados/gravacao.js';
import { faturaDaCompra, limiteUsado, FORMAS, contaDoCartao } from '../motor/cartoes.js';
import { deduzirPagamento, cartoesDaConta, contasPorUso } from '../motor/pagamento.js';
import { origensDoMes, SALDOS } from '../motor/recebimentos.js';
import { recebeVariado } from '../motor/trabalho.js';
import { perfilEm } from '../motor/fases.js';
import { listaDeCategorias, subcategoriaDeHoje } from '../dados/categorias.js';
import { sugerirCategoria } from '../motor/categorizar.js';
import { marcaDoLancamento } from '../motor/marcas-lancamento.js';
import { marcasSugeridas } from '../motor/marcas-sugeridas.js';
import { logoDoLancamento, logoDaEmpresa } from '../ui/logo-marca.js';
import { COM_LOGO } from '../dados/logos.js';
import { entenderFala, lojaNaObservacao } from '../motor/assistente.js';
import { lerDuvida, perguntaDaDuvida, responderDuvida } from '../motor/duvida.js';
import { entenderTransferencia, pareceTransferencia } from '../motor/transferir.js';
import { semPausas, comPonto } from '../motor/observacao.js';
import { precisaLapidar, juntarLapidado } from '../motor/lapidar.js';
import { ouvir, EXEMPLO } from '../ui/voz.js';
import { ligarFala } from '../ui/falar.js';
import { semInternet } from '../ui/rede.js';
import { transcrever, lapidar, iaLigada, voltaDaIA, motivoDaCota, quantoResta, aoMudarCota, verCota } from '../dados/ia.js';
import { jaUsadas, quintoPerto } from '../motor/repetir.js';
import { mesQueQuebra } from '../motor/caixa.js';
import { avisoAntesDeGastar } from '../motor/cabe.js';
import { ligarAoEvento, dataDoEvento } from '../motor/eventos.js';
import { galeria, ligarGaleria } from '../ui/comprovantes.js';
import { anexosDoDoc } from '../dados/anexos.js';
import { legendaDoDocumento } from '../motor/documentos.js';
import { botaoNota, blocoDeItens, lerNotaNaFolha, corrigirItens } from './nota.js';
import { lerDivisaoFalada } from '../motor/divisao-falada.js';
import { rascunhoDaNota } from '../motor/nota.js';
import { ligarDivisao, parteNova } from './divisao.js';
import { criarDividido, editarDividido, docsDaDivisao, partesDe, inteiro, erroDasPartes } from '../motor/dividir.js';

const isoParaBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const brParaISO = (br) => { const d = lerDataBR(br); return d ? dataISO(d) : ''; };

/** O lançamento novo nasce hoje: não herda o mês que está sendo visto. Quem escolhe um dia no Calendário passa `dia`. */
const diaPadrao = () => new Date();

/** Campo de texto corrido: corretor em português e maiúscula no começo. */
const ORTOGRAFIA = html`lang="pt-BR" spellcheck="true" autocorrect="on" autocapitalize="sentences"`;

const campoValor = (valor) => html`
  <label class="valor-campo">
    <span>R$</span>
    <input name="valor" inputmode="numeric" autocomplete="off" value="${valor ? formatarNumero(valor) : ''}" placeholder="0,00" aria-label="Valor" data-moeda data-calculadora>
    <i class="valor-campo__calc" aria-hidden="true">${icone('calculadora', 18)}</i>
  </label>`;

const segmento = (nome, opcoes, atual, fora = []) => html`
  <div class="segmento" role="radiogroup">
    ${opcoes.map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="${nome}" value="${v}" ${v === atual ? 'checked' : ''} ${fora.includes(v) ? 'disabled' : ''}><span>${t}</span></label>`)}
  </div>`;

const interruptor = (nome, texto, ligado, ajuda = '') => html`
  <label class="interruptor">
    <span><b>${texto}</b>${ajuda ? html`<small>${ajuda}</small>` : ''}</span>
    <input type="checkbox" name="${nome}" ${ligado ? 'checked' : ''}><i></i>
  </label>`;

const campo = (rotulo, conteudo, classe = '') => html`<label class="campo ${classe}"><span>${rotulo}</span>${conteudo}</label>`;

function opcoesConta(dados, atual, comTerceiro = false) {
  return html`${atual ? '' : html`<option value="" selected disabled>Escolha a conta</option>`}${dados.contas.map((c) => html`<option value="${c.id}" ${c.id === atual ? 'selected' : ''}>${c.nome}</option>`)}
    ${comTerceiro ? html`<option value="${TERCEIRO}" ${atual === TERCEIRO ? 'selected' : ''}>Outra pessoa</option>` : ''}`;
}

/** Enquanto a conta não foi dita, as mais usadas a um toque. */
const contasAUmToque = (dados, natureza) => html`<div class="para-nomes" data-contas-uso>${contasPorUso(dados, natureza).slice(0, 6).map((c) => html`<button type="button" data-conta-uso="${c.id}">${c.nome}</button>`)}</div>`;

function opcoesCategoria(dados, atual) {
  const cats = listaDeCategorias(dados);
  const existe = cats.some((c) => c.nome === atual);
  return html`<option value="" ${atual ? '' : 'selected'} disabled>Escolha</option>
    ${!existe && atual ? html`<option selected>${atual}</option>` : ''}
    ${cats.map((c) => html`<option ${c.nome === atual ? 'selected' : ''}>${c.nome}</option>`)}`;
}

function opcoesSub(dados, categoria, atual) {
  atual = subcategoriaDeHoje(dados, categoria, atual);
  const subs = listaDeCategorias(dados).find((c) => c.nome === categoria)?.subcategorias || [];
  const lista = atual && !subs.includes(atual) ? [atual, ...subs] : subs;
  return html`<option value="">Nenhuma</option>${lista.map((s) => html`<option ${s === atual ? 'selected' : ''}>${s}</option>`)}`;
}

/** De qual dinheiro sai: os que existem no mês do vencimento (salário, vale, férias, 13º, bônus). */
function blocoOrigem(dados, atual, data) {
  const d = lerDataBR(data) || new Date(estado.ano, estado.mes, 1);
  const origens = origensDoMes(dados, d.getFullYear(), d.getMonth());
  if (atual && atual !== 'Auto' && ORIGENS.has(atual) && !origens.includes(atual)) origens.push(atual);
  if (origens.length < 2) return html`<div data-origem></div>`;
  const marcada = origens.includes(atual) ? atual : 'Auto';
  const opcoes = [['Auto', 'Automático'], ...origens.map((o) => [o, o])];
  return html`<div data-origem>${opcoes.length <= 3 ? campo('Sai de', segmento('origemManual', opcoes, marcada))
    : campo('Sai de', html`<select name="origemManual">${opcoes.map(([v, t]) => html`<option value="${v}" ${v === marcada ? 'selected' : ''}>${v === 'Auto' ? 'Automático (pela data)' : t}</option>`)}</select>`)}</div>`;
}
const ORIGENS = new Set(Object.values(SALDOS));

// ---------- Como foi pago ----------

const modelo = (dados, c) => {
  const nome = nomeDoModelo(bancoValido(contaDoCartao(dados, c) || {}), c.estilo, c.tipo);
  return nome ? ` ${nome}` : '';
};
// o final vem logo depois do nome: no celular, o que se corta é o modelo, nunca o número
const rotuloCartao = (dados, c) => `${c.apelido || contaDoCartao(dados, c)?.nome || 'Conta'} •••• ${c.final}${c.apelido ? ` · ${contaDoCartao(dados, c)?.nome || 'Conta'}` : ''}${modelo(dados, c)}`;

/**
 * Pix, débito, crédito ou dinheiro. Débito e crédito só valem com um cartão cadastrado (`manter`: a forma que o
 * lançamento em edição já tem). Com a conta escolhida, só valem os cartões dela; se é um só, não há o que perguntar.
 */
function blocoForma(dados, forma, cartaoId, contaId = '', manter = '') {
  const fora = ['debito', 'credito'].filter((t) => t !== manter && !(dados.cartoes || []).some((c) => c.tipo === t));
  if (fora.includes(forma)) forma = '';
  const todos = (dados.cartoes || []).filter((c) => c.tipo === forma), daConta = cartoesDaConta(dados, forma, contaId);
  const atual = todos.find((c) => c.id === cartaoId);
  let cartoes = daConta.length ? daConta : todos;
  if (atual && !cartoes.includes(atual)) cartoes = [atual, ...cartoes];
  const unico = cartoes.length === 1 && (daConta.length === 1 || !contaId);
  const marcado = atual?.id || (unico ? cartoes[0].id : '');
  const semNaConta = contaId && todos.length && !daConta.length && !atual;
  const falta = fora.length === 2 ? 'Débito e crédito' : fora[0] === 'debito' ? 'Débito' : 'Crédito';
  return html`<div data-forma ${manter ? html`data-manter="${manter}"` : ''}>
    ${campo('Paguei com', segmento('forma', Object.entries(FORMAS), forma, fora))}
    ${(forma === 'debito' || forma === 'credito') && cartoes.length
      ? campo('Cartão', html`${marcado && cartoes.length === 1 ? html`<b class="cartao-unico">${rotuloCartao(dados, cartoes[0])}</b>` : ''}<select name="cartaoId" ${marcado && cartoes.length === 1 ? 'hidden' : ''}>${marcado ? '' : html`<option value="" selected disabled>Escolha o cartão</option>`}${cartoes.map((c) => html`<option value="${c.id}" ${c.id === marcado ? 'selected' : ''}>${rotuloCartao(dados, c)}</option>`)}</select>`) : ''}
    ${semNaConta ? html`<p class="dica suave pequeno">Nenhum cartão de ${forma === 'debito' ? 'débito' : 'crédito'} cadastrado em ${dados.contas.find((c) => c.id === contaId)?.nome || 'sua conta'}. Escolha outro ou <button type="button" class="dica__link" data-novo-cartao-forma="${forma}">cadastre o cartão</button></p>` : ''}
    ${fora.length ? html`<p class="dica suave pequeno">Para pagar no ${falta.replace(' e ', ' ou ')}, falta cadastrar o cartão ${fora.length === 2 ? 'de débito ou de crédito' : `de ${fora[0] === 'debito' ? 'débito' : 'crédito'}`} no Vard. ${fora.map((t) => html`<button type="button" class="dica__link" data-novo-cartao-forma="${t}">Cadastrar cartão de ${t === 'debito' ? 'débito' : 'crédito'}</button> `)}</p>` : ''}
  </div>`;
}

/** Quanto ainda cabe no limite do cartão; null se ele não tem limite informado. */
const disponivelDe = (dados, cartao) => (cartao?.limite > 0 ? Math.round((cartao.limite - limiteUsado(dados.lancamentos, cartao)) * 100) / 100 : null);

/** Quanto esta compra ocupa do limite: o que ainda não foi pago. */
function valorNoLimite(form) {
  const f = lerForm(form);
  if (f.tipo !== TIPOS.parcelado) return f.valor;
  const qtd = parseInt(f.parcelas, 10) || 1, ini = parseInt(f.parcelaAtual, 10) || 1;
  const cada = f.tipoValor === 'parcela' ? f.valor : f.valor / qtd;
  const pagas = [...(form._pagas || [])].filter((p) => p >= ini && p <= qtd).length;
  return Math.round(cada * Math.max(0, qtd - ini + 1 - pagas) * 100) / 100;
}

/** O cartão escolhido define a conta; no crédito, também o vencimento (o da fatura). */
function aplicarForma(form, dados, editando) {
  const forma = form.querySelector('[name=forma]:checked')?.value;
  if (!forma) return;
  const cartao = (dados.cartoes || []).find((c) => c.id === form.elements.cartaoId?.value && c.tipo === forma);
  const campoDe = (nome) => form.elements[nome]?.closest?.('.campo, .interruptor');
  if (cartao) form.elements.contaId.value = cartao.contaId;
  // a data da 1ª parcela foi dita: vale ela, e não a fatura da data da compra
  const marcada = !!form.dataset.primeira && form.querySelector('[name=tipo]:checked')?.value === TIPOS.parcelado;
  const credito = forma === 'credito' && !!cartao && !editando;
  let aviso = form.querySelector('[data-fatura]');
  const venc = campoDe('vencimento');
  if (venc) venc.hidden = credito && !marcada;
  if (!credito) {
    aviso?.remove();
    // saiu do crédito: o vencimento da fatura não fica para trás
    if (form.dataset.eraCredito) { delete form.dataset.eraCredito; delete form.dataset.vencManual; }
    return;
  }
  form.dataset.eraCredito = '1';
  if (form.elements.pago) form.elements.pago.checked = false;
  const compra = lerDataBR(isoParaBR(form.elements.dataLancamento.value));
  if (!compra) return;
  const f = marcada ? { vencimento: lerDataBR(isoParaBR(form.elements.vencimento.value)) || compra } : faturaDaCompra(cartao, compra);
  form.elements.vencimento.value = dataISO(f.vencimento);
  // "Sai de" mostra os dinheiros do mês em que a fatura vence
  const origem = form.querySelector('[data-origem]');
  const mesFatura = dataISO(f.vencimento).slice(0, 7);
  if (origem && form.dataset.mesFatura !== mesFatura) {
    form.dataset.mesFatura = mesFatura;
    const atual = form.querySelector('[name=origemManual]:checked')?.value ?? form.elements.origemManual?.value;
    origem.outerHTML = blocoOrigem(dados, atual, dataBR(f.vencimento)).__html;
  }
  if (!aviso) { aviso = document.createElement('p'); aviso.className = 'sal-previa'; aviso.dataset.fatura = ''; form.querySelector('[data-forma]').append(aviso); }
  const texto = marcada ? `1ª parcela em ${dataBR(f.vencimento)}. As outras seguem nos meses seguintes.` : `Entra na fatura de ${nomeMes(f.vencimento.getMonth())}: vence em ${dataBR(f.vencimento)} e só então sai da conta.`;
  const livre = disponivelDe(dados, cartao), custa = valorNoLimite(form);
  const passa = livre !== null && custa > livre;
  aviso.textContent = livre === null ? texto : `${texto} ${passa ? 'Passa do limite. ' : ''}Disponível no cartão: ${formatarMoeda(livre)}.`;
  aviso.classList.toggle('sal-previa--passa', passa);
}

/**
 * Conta, forma e cartão que a pessoa não escolheu à mão (`form._dito`), tirados do uso dela. Roda a cada
 * mudança no que o gasto é. Na edição, só o cartão acompanha a conta e a forma.
 */
function completarPagamento(form, dados, refazer = false) {
  const el = form.elements, editando = !!form.dataset.editando, dito = (form._dito ||= {});
  if (form.dataset.form !== 'lancamento' || form._divisao || (editando && !dito.forma)) return;
  const tipo = form.querySelector('[name=tipo]:checked')?.value, avista = tipo !== TIPOS.parcelado;
  // o que ainda vai ser pago não tem forma
  const semForma = el.dataLancamento.value > dataISO(new Date()) || (avista && ((!!form.dataset.vencManual && el.vencimento.value !== el.dataLancamento.value) || (!!form.dataset.pagoManual && !el.pago.checked)));
  const r = deduzirPagamento(dados, { ...dito, natureza: form.dataset.natureza, tipo, descricao: el.descricao.value, loja: el.loja?.value || '', categoria: el.categoria.value, subcategoria: el.subcategoria.value, semForma });
  const antes = { forma: form.querySelector('[name=forma]:checked')?.value || '', cartaoId: el.cartaoId?.value || '', contaId: el.contaId.value };
  if (r.contaId !== antes.contaId) el.contaId.value = r.contaId;
  const caixa = form.querySelector('[data-forma]');
  if (caixa && (refazer || ['forma', 'cartaoId', 'contaId'].some((k) => r[k] !== antes[k]))) {
    const foco = document.activeElement?.name === 'forma' && caixa.contains(document.activeElement);
    caixa.outerHTML = blocoForma(dados, r.forma, r.cartaoId, r.contaId, caixa.dataset.manter).__html;
    if (foco) form.querySelector('[name=forma]:checked')?.focus({ preventScroll: true });
  }
  const linha = form.querySelector('[data-sug-pag]');
  if (!linha) return;
  const conta = r.porUso.includes('contaId'), pagamento = r.porUso.includes('forma') || r.porUso.includes('cartaoId');
  linha.hidden = !(conta || pagamento);
  linha.textContent = conta && pagamento ? 'Conta e pagamento sugeridos pelo seu uso.' : conta ? 'Conta sugerida pelo seu uso.' : pagamento ? 'Pagamento sugerido pelo seu uso.' : '';
}

// ---------- Formulário de lançamento (novo ou edição) ----------

const rotuloDoVencimento = (tipo, receita) => (tipo === TIPOS.fixa ? (receita ? 'Cai todo dia' : 'Vence todo dia')
  : tipo === TIPOS.parcelado ? (receita ? '1º recebimento' : '1º vencimento') : receita ? 'Cai em' : 'Vencimento');

/** Ligar o gasto a um evento do Calendário. Só aparece se há evento aberto; nunca vem escolhido, a não ser ao abrir pelo próprio evento. */
function blocoEvento(dados, atual = '') {
  const quais = (dados.eventos || []).filter((e) => !e.fechado || e.id === atual).sort((a, b) => (a.data < b.data ? -1 : 1));
  if (!quais.length) return '';
  const dia = (e) => { const d = dataDoEvento(e); return d ? `, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : ''; };
  return campo('É de algum evento? (opcional)', html`<select name="eventoId"><option value="">Nenhum</option>${quais.map((e) => html`<option value="${e.id}" ${e.id === atual ? 'selected' : ''}>${e.titulo}${dia(e)}</option>`)}</select>`);
}

function formLancamento(dados, { natureza, item, anexos = [], itens = [], dia: pedido, eventoId = '', mes = estado }) {
  const editando = !!item;
  const receita = natureza === 'Receita';
  const dia = pedido || diaPadrao();
  const tipo = item ? (item.isRecorrente ? TIPOS.fixa : item.totalParcelas > 1 ? TIPOS.parcelado : TIPOS.avista) : TIPOS.avista;
  const venc = item ? (item.vencimento || item.vencimentoOriginal) : dataBR(dia);
  const quando = lerDataBR(venc) || dia;
  const trabalho = perfilEm(dados.perfil, quando.getFullYear(), quando.getMonth()); // o regime do mês do lançamento
  // no novo, conta e pagamento saem do uso da pessoa (completarPagamento)
  const contaId = item ? item.contaId || 'c_padrao' : '';
  const pagamento = { forma: item?.forma || '', cartaoId: item?.cartaoId || '' };
  const chave = `${mes.ano}${String(mes.mes + 1).padStart(2, '0')}`;
  // novo com a data de hoje já nasce como pago; a pessoa pode desligar
  const pago = item ? (item.isRecorrente ? !!item.pagamentos?.[chave] : !!item.pago) : venc === dataBR(new Date()) && pagamento.forma !== 'credito';
  // o vencimento acompanha a data da compra enquanto ninguém o muda de propósito
  const manual = item && (tipo !== TIPOS.avista || venc !== item.dataLancamento);
  return html`
  <form class="form-lanc" data-form="lancamento" data-natureza="${natureza}" ${editando ? html`data-editando="1" data-tipo="${tipo}"` : ''} ${manual ? html`data-venc-manual="1"` : ''} novalidate>
    ${topoFolha(editando ? 'Editar lançamento' : receita ? 'Nova entrada' : 'Novo gasto')}
    ${editando ? '' : html`${abasNovo(receita ? 'entrada' : 'saida')}
    ${botaoFalar(receita ? '“Recebi 200 reais de freela”' : '“Mercado 40 reais no Pix”')}${receita ? '' : botaoNota()}`}
    ${editando && item.totalParcelas > 1 ? html`<div data-escopo>${campo(`O que mudar (parcela ${item.parcelaAtual} de ${item.totalParcelas})`, html`<div class="segmento segmento--coluna" role="radiogroup">
      ${[['unica', 'Só esta parcela'], ...(item.parcelaAtual > 1 && item.parcelaAtual < item.totalParcelas ? [['seguintes', 'Esta e as próximas']] : []), ['todas', 'Todas as parcelas']]
        .map(([v, t]) => html`<label class="segmento__op"><input type="radio" name="escopo" value="${v}" ${v === 'unica' ? 'checked' : ''}><span>${t}</span></label>`)}
    </div>`)}</div>` : ''}
    ${editando && item.isRecorrente ? html`<p class="dica suave pequeno" data-escopo>Esta conta é fixa: o que mudar vale para todos os meses.</p>` : ''}
    ${campo('Descrição', html`<span class="desc-marca"><input name="descricao" value="${item?.descricaoOriginal || item?.descricao || ''}" placeholder="${receita ? 'Ex.: Freela, venda' : 'Ex.: Mercado, conta de luz'}" autocomplete="off" required ${ORTOGRAFIA}><span class="desc-marca__logo" data-logo-desc></span></span>`)}
    ${editando ? '' : html`<div class="desc-sug" data-sug hidden></div>`}
    ${campoValor(item ? paraNumero(item.valor) : 0)}
    ${receita ? '' : html`<div data-itens-nota>${itens.length ? blocoDeItens(itens, { editar: true }) : ''}</div>`}
    ${receita ? '' : campo('Loja (opcional)', html`<input name="loja" value="${item?.loja || ''}" placeholder="Ex.: Amazon, Magazine Luiza" autocomplete="off" maxlength="60">`)}
    <div class="duas">
      ${campo('Categoria', html`<select name="categoria" required>${opcoesCategoria(dados, item?.categoria)}</select>`)}
      ${campo('Subcategoria', html`<select name="subcategoria">${opcoesSub(dados, item?.categoria, item?.subcategoria)}</select>`)}
    </div>
    <p class="sug-cat suave pequeno" data-sug-cat hidden></p>
    <div class="marcas-sug" data-marcas hidden></div>
    ${receita ? '' : blocoPara(dados, item?.para)}
    ${receita ? '' : blocoEvento(dados, item ? item.eventoId : eventoId)}
    ${campo(receita ? 'Entra na conta' : 'Sai da conta', html`<select name="contaId">${opcoesConta(dados, contaId)}</select>`, 'so-inteiro')}
    ${editando ? '' : contasAUmToque(dados, natureza)}
    ${receita ? '' : blocoForma(dados, pagamento.forma, pagamento.cartaoId, contaId, item?.forma || '')}
    ${editando ? '' : html`<p class="sug-cat suave pequeno" data-sug-pag hidden></p>`}
    <button type="button" class="dica__link dividir so-inteiro" data-dividir>${receita ? 'Recebi de mais de uma forma' : 'Paguei de mais de uma forma'}</button>
    <div data-divisao></div>
    ${campo('Como é', segmento('tipo', [[TIPOS.avista, 'Única'], [TIPOS.parcelado, 'Parcelada'], [TIPOS.fixa, 'Fixa mensal']], tipo), 'so-inteiro')}
    <div class="parcelas" data-parcelas ${tipo === TIPOS.parcelado && !editando ? '' : 'hidden'}>
      <div class="duas">
        ${campo('Parcelas', html`<input name="parcelas" type="number" inputmode="numeric" min="1" max="360" value="${item?.totalParcelas > 1 ? item.totalParcelas : 2}">`)}
        ${campo('Começa na', html`<input name="parcelaAtual" type="number" inputmode="numeric" min="1" value="1">`)}
      </div>
      <div class="duas">
        ${campo('O valor é', html`<select name="tipoValor"><option value="total">Total da compra</option><option value="parcela">De cada parcela</option></select>`)}
        ${campo('A cada', html`<select name="periodicidade">${PERIODICIDADES.map((p) => html`<option>${p}</option>`)}</select>`)}
      </div>
      <p class="dica suave pequeno" data-dica-parcela></p>
      <div class="pagas" data-pagas></div>
    </div>
    <div class="duas">
      <div>${campo(receita ? 'Data' : 'Data da compra', html`<input name="dataLancamento" type="date" value="${brParaISO(item?.dataLancamento || dataBR(dia))}" required>`)}
        <button type="button" class="quinto" data-quinto="dataLancamento">5º dia útil</button></div>
      <div>${campo(rotuloDoVencimento(tipo, receita), html`<input name="vencimento" type="date" value="${brParaISO(venc)}">`)}
        <button type="button" class="quinto" data-quinto="vencimento">5º dia útil</button></div>
    </div>
    ${!editando || item.isRecorrente || tipo !== TIPOS.fixa ? html`<div data-ate ${tipo === TIPOS.fixa ? '' : 'hidden'}>${campo('Repete até (opcional)', html`<input name="ate" type="date" value="${brParaISO(item ? ultimoMes(item) : '')}">`)}</div>` : ''}
    <div data-pago ${editando ? 'hidden' : ''}>${interruptor('pago', receita ? 'Já recebi' : 'Já paguei', pago)}
      <p class="dica suave pequeno" data-dica-pago></p></div>
    ${pago && editando ? html`<div data-quando>${campo(receita ? 'Data do recebimento' : 'Data do pagamento', html`<input name="dataEfetivacao" type="date" value="${brParaISO(dataDoPagamento(item, chave))}">`)}</div>` : ''}
    ${receita && recebeVariado(trabalho) ? html`<input type="checkbox" name="compoeResumo" checked hidden>` : receita ? interruptor('compoeResumo', 'Conta no resumo do mês', item ? !!item.compoeResumo : true, trabalho?.regime === 'PJ' ? 'Soma no faturamento do mês' : 'Soma no Salário/Vale do mês') : blocoOrigem(dados, item?.origem, venc)}
    ${campo('Observação', html`<textarea name="observacao" rows="2" placeholder="Opcional" ${ORTOGRAFIA}>${item?.observacao || ''}</textarea>`)}
    <div class="campo"><span>Comprovantes</span><div data-galeria>${galeria(anexos)}</div></div>
    ${editando && tipo !== TIPOS.avista ? html`<p class="dica suave pequeno" data-mes-fixo>${icone('calendario', 14)} O vencimento fica em ${nomeMes(mes.mes)} de ${mes.ano}${mes === estado ? ', o mês que você está vendo' : ''}.</p>` : ''}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${editando ? 'Salvar alterações' : 'Salvar'}</button></div>
  </form>`;
}

/** "Para quem": pessoa, pet ou a casa. Os nomes já usados viram atalhos. */
function blocoPara(dados, atual = '') {
  const nomes = [...new Set([...(dados.lancamentos || [])].reverse().map((l) => l.para).filter(Boolean))].slice(0, 6);
  return html`${campo('Para quem (opcional)', html`<input name="para" value="${atual}" placeholder="Ex.: Ana, Rex, a casa" autocomplete="off" maxlength="30">`)}
    ${nomes.length ? html`<div class="para-nomes">${nomes.map((n) => html`<button type="button" data-para="${n}">${n}</button>`)}</div>` : ''}`;
}

/** Os meses de uma fixa que já venceram até hoje (AAAAMM), do primeiro em diante. */
function mesesVencidos(venc, ate, hoje = new Date()) {
  const v = lerDataBR(venc), fim = lerDataBR(ate);
  const meses = [];
  for (let i = 0; v && i < 240; i++) {
    const d = lerDataBR(dataDaParcela(v.getDate(), v.getMonth(), v.getFullYear(), i, 'Mensal'));
    if (d > hoje || (fim && d > fim)) break;
    meses.push(`${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return meses;
}

/** As datas das parcelas que o formulário vai lançar: [número, vencimento]. */
function parcelasDoForm(f) {
  const qtd = Math.min(parseInt(f.parcelas, 10) || 1, 360), ini = parseInt(f.parcelaAtual, 10) || 1;
  const v = lerDataBR(f.vencimento);
  return Array.from({ length: Math.max(0, qtd - ini + 1) }, (_, i) => [ini + i, v ? dataDaParcela(v.getDate(), v.getMonth(), v.getFullYear(), i, f.periodicidade || 'Mensal') : '']);
}

/** Um botão por parcela, para dizer quais já foram pagas. */
function mostrarPagas(form) {
  const caixa = form.querySelector('[data-pagas]');
  if (!caixa) return;
  const lista = parcelasDoForm(lerForm(form));
  const pagas = (form._pagas ||= new Set());
  const marcadas = lista.filter(([p]) => pagas.has(p)).length;
  const chave = `${lista[0]?.[0]}-${lista.length}-${lista.map(([p]) => (pagas.has(p) ? p : '')).join('.')}-${form.dataset.natureza}`;
  if (caixa.dataset.chave === chave) return;
  caixa.dataset.chave = chave;
  const foco = document.activeElement?.dataset?.paga;
  const rolou = caixa.querySelector('.pagas__lista')?.scrollTop || 0;
  const recebidas = form.dataset.natureza === 'Receita' ? 'recebidas' : 'pagas';
  montar(caixa, html`<div class="pagas__topo"><span>Parcelas já ${recebidas}${marcadas ? `: ${marcadas}` : ''}</span>
      <button type="button" class="sal-link" data-pagas-vencidas>Marcar as vencidas</button></div>
    <div class="pagas__lista">${lista.map(([p, venc]) => html`<button type="button" data-paga="${p}" aria-pressed="${pagas.has(p)}" aria-label="Parcela ${p}${venc ? `, vence ${venc}` : ''}">${p}</button>`)}</div>
    ${marcadas ? html`<p class="dica suave pequeno">As marcadas entram como ${recebidas}, na data de cada vencimento, e já contam no saldo da conta.</p>` : ''}`);
  caixa.querySelector('.pagas__lista').scrollTop = rolou;
  if (foco) caixa.querySelector(`[data-paga="${foco}"]`)?.focus({ preventScroll: true });
}

/** Lançar falando: o mesmo botão em Gasto, Entrada e Transferência. */
const botaoFalar = (exemplo) => html`<button type="button" class="lanc-voz" data-voz><span class="lanc-voz__mic">${icone('microfone', 24)}</span>
      <span class="lanc-voz__txt"><b>Lançar falando</b><small>${exemplo}</small><em class="lanc-voz__resta" data-resta></em></span></button>
    <div data-voz-caixa></div>`;

/** O artigo combina com a primeira palavra do nome: "da Carteira", "do Itaú". */
const feminina = (nome) => /^(carteira|conta|poupan[çc]a|caixa|caixinha|reserva)(?![\p{L}])/iu.test(nome);
const da = (nome) => `${feminina(nome) ? 'da' : 'do'} ${nome}`;
const a_ = (nome) => `${feminina(nome) ? 'a' : 'o'} ${nome}`;

/** Com as contas da própria pessoa; quem só tem uma manda para alguém. */
function exemploTransferencia(dados, origemId, destinoId) {
  const porId = (id) => dados.contas.find((c) => c.id === id);
  const escolhidas = [porId(origemId), porId(destinoId)];
  if (escolhidas[0] && escolhidas[1] && origemId !== destinoId) return `“200 reais ${da(escolhidas[0].nome)} para ${a_(escolhidas[1].nome)}”`;
  if (escolhidas[0] && destinoId === TERCEIRO) return `“200 reais ${da(escolhidas[0].nome)} para a Ana”`;
  const [a, b] = dados.contas.filter((c) => c.id !== 'c_padrao' && c.banco !== 'carteira');
  return b ? `“200 reais ${da(a.nome)} para ${a_(b.nome)}”` : `“200 reais ${a ? `${da(a.nome)} ` : ''}para a Ana”`;
}

function abasNovo(ativa) {
  return html`<div class="abas-lanc" role="tablist">
    ${[['saida', 'Gasto', 'saida'], ['entrada', 'Entrada', 'entrada'], ['transferencia', 'Transferência', 'transferir']].map(([id, t, ic]) => html`
      <button type="button" role="tab" class="${id === ativa ? 'ativo' : ''}" aria-selected="${id === ativa}" data-aba="${id}">${icone(ic, 16)}<span class="rot">${t}</span></button>`)}
  </div>`;
}

function formTransferencia(dados, pedido) {
  const dia = pedido || diaPadrao();
  const origem = '', destino = ''; // quem diz de onde sai e para onde vai é a pessoa
  return html`
  <form class="form-lanc" data-form="transferencia" novalidate>
    ${topoFolha('Transferência')}
    ${abasNovo('transferencia')}
    ${botaoFalar(exemploTransferencia(dados))}
    ${campoValor(0)}
    <div class="duas">
      ${campo('De', html`<select name="origemId">${opcoesConta(dados, origem, true)}</select>`)}
      ${campo('Para', html`<select name="destinoId">${opcoesConta(dados, destino, true)}</select>`)}
    </div>
    ${campo('Nome da outra pessoa', html`<input name="terceiroNome" placeholder="Ex.: João" autocomplete="off">`, 'campo-terceiro')}
    ${campo('Data', html`<input name="data" type="date" value="${dataISO(dia)}">`)}
    ${interruptor('pago', 'Já foi feita', true)}
    ${blocoOrigem(dados, 'Auto', dataBR(dia))}
    ${campo('Observação', html`<textarea name="observacao" rows="2" placeholder="Opcional" ${ORTOGRAFIA}></textarea>`)}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Transferir</button></div>
  </form>`;
}

// ---------- Comportamento ----------

function lerForm(form) {
  const v = Object.fromEntries(new FormData(form).entries());
  const cb = (n) => !!form.querySelector(`[name="${n}"]`)?.checked;
  return {
    ...v,
    valor: paraNumero(v.valor || '0'),
    dataLancamento: isoParaBR(v.dataLancamento),
    vencimento: isoParaBR(v.vencimento),
    data: isoParaBR(v.data),
    dataEfetivacao: v.dataEfetivacao !== undefined ? isoParaBR(v.dataEfetivacao) : undefined,
    ate: v.ate !== undefined ? isoParaBR(v.ate) : undefined,
    pago: cb('pago'),
    compoeResumo: cb('compoeResumo'),
  };
}

/** O logo da empresa escrita na descrição e, se a categoria foi escolhida antes de escrever, atalhos com as mais comuns dela. */
function mostrarMarca(form, dados) {
  const lugar = form.querySelector('[data-logo-desc]');
  if (!lugar || form.dataset.natureza === 'Receita') return;
  const { descricao, observacao, categoria, subcategoria } = form.elements;
  const escrito = descricao.value.trim();
  const l = { descricao: escrito, observacao: observacao.value, categoria: categoria.value, loja: form.elements.loja?.value || '' };
  const chave = escrito && (categoria.value || marcaDoLancamento(l)) ? `${marcaDoLancamento(l)?.id || ''}|${categoria.value}` : '';
  if (lugar.dataset.chave !== chave) {
    lugar.dataset.chave = chave;
    montar(lugar, chave ? logoDoLancamento(l, dados, listaDeCategorias(dados)) : '');
    lugar.parentElement.classList.toggle('desc-marca--com', !!chave);
  }
  const caixa = form.querySelector('[data-marcas]');
  const lista = escrito ? [] : marcasSugeridas(categoria.value, subcategoria.value, COM_LOGO);
  const quais = lista.map((m) => m.id).join(' ');
  if (caixa.dataset.quais === quais) return;
  caixa.dataset.quais = quais;
  caixa.hidden = !lista.length;
  montar(caixa, html`${lista.map((m) => html`<button type="button" data-marca="${m.nome}">${logoDaEmpresa(m.id)}<span>${m.nome}</span></button>`)}`);
}

function atualizarVisiveis(form, dados) {
  const tipo = form.querySelector('[name="tipo"]:checked')?.value;
  const editando = !!form.dataset.editando;
  const mudou = editando && tipo !== form.dataset.tipo; // editando e trocando o "Como é"
  const parcelas = form.querySelector('[data-parcelas]');
  if (parcelas && tipo) parcelas.hidden = tipo !== TIPOS.parcelado || (editando && !mudou);
  for (const el of form.querySelectorAll('[data-escopo]')) el.hidden = mudou;
  const mesFixo = form.querySelector('[data-mes-fixo]');
  if (mesFixo) mesFixo.hidden = mudou;
  const quando = form.querySelector('[data-quando]');
  if (quando) { quando.hidden = mudou; quando.querySelector('input').disabled = mudou; }
  const ate = form.querySelector('[data-ate]');
  if (ate && tipo) ate.hidden = tipo !== TIPOS.fixa;
  const rotuloVenc = form.querySelector('[name="vencimento"]')?.closest('.campo')?.querySelector('span');
  if (rotuloVenc && tipo) rotuloVenc.textContent = rotuloDoVencimento(tipo, form.dataset.natureza === 'Receita');
  const dica = form.querySelector('[data-dica-parcela]');
  if (dica && tipo === TIPOS.parcelado) {
    const f = lerForm(form);
    const qtd = parseInt(f.parcelas, 10) || 1;
    const ini = parseInt(f.parcelaAtual, 10) || 1;
    const cada = f.tipoValor === 'parcela' ? f.valor : f.valor / qtd;
    dica.textContent = f.valor > 0 ? `${qtd - ini + 1} lançamento(s) de R$ ${formatarNumero(cada)}${f.tipoValor === 'parcela' ? `, total R$ ${formatarNumero(f.valor * qtd)}` : ''}.` : '';
  }
  const dividir = form.querySelector('[data-dividir]');
  if (dividir) dividir.hidden = tipo === TIPOS.fixa || (editando && tipo === TIPOS.parcelado);
  const venc = form.elements.vencimento, compra = form.elements.dataLancamento;
  if (venc && compra && !form.dataset.vencManual && compra.value) venc.value = compra.value;
  aplicarForma(form, dados, editando);
  const partes = form._divisao?.partes, naoCredito = partes?.some((p) => p.forma !== 'credito' || form.dataset.natureza === 'Receita');
  // dividido: a data e o "já paguei" são do que não é no crédito; cada cartão segue a sua fatura
  if (partes) venc.closest('.campo').hidden = !naoCredito;
  const blocoPago = form.querySelector('[data-pago]');
  if (blocoPago) {
    const credito = partes ? !naoCredito : form.querySelector('[name=forma]:checked')?.value === 'credito';
    // "Já paguei" acompanha a data (hoje: ligado) até a pessoa mexer nele
    const marca = form.elements.pago;
    if (marca && !editando && !form.dataset.pagoManual && venc) marca.checked = !credito && tipo !== TIPOS.parcelado && (venc.value === dataISO(new Date()) || (!!form.dataset.jaFoi && venc.value < dataISO(new Date())));
    blocoPago.hidden = (editando && !mudou) || tipo === TIPOS.parcelado || (credito && !editando);
    const f = lerForm(form);
    const meses = tipo === TIPOS.fixa && f.pago ? mesesVencidos(f.vencimento, f.ate).length : 0;
    blocoPago.querySelector('[data-dica-pago]').textContent = meses > 1 ? `Marca como ${form.dataset.natureza === 'Receita' ? 'recebidos' : 'pagos'} os ${meses} meses que já venceram.` : naoCredito && form.dataset.natureza !== 'Receita' && partes.some((p) => p.forma === 'credito') ? 'Vale para o que não é no crédito.' : '';
  }
  if (tipo === TIPOS.parcelado && parcelas && !parcelas.hidden) mostrarPagas(form);
  if (form.dataset.form === 'transferencia') {
    const exemplo = form.querySelector('[data-voz] small');
    if (exemplo) exemplo.textContent = exemploTransferencia(dados, form.origemId.value, form.destinoId.value);
  }
  const terceiro = form.querySelector('.campo-terceiro');
  if (terceiro) {
    const t = form.origemId.value === TERCEIRO || form.destinoId.value === TERCEIRO;
    terceiro.hidden = !t;
  }
  const sub = form.querySelector('[name="subcategoria"]');
  if (sub && form.categoria && sub.dataset.cat !== form.categoria.value) {
    sub.dataset.cat = form.categoria.value;
    if (sub.dataset.iniciado) sub.innerHTML = opcoesSub(dados, form.categoria.value, '').__html;
    sub.dataset.iniciado = '1';
  }
  for (const b of form.querySelectorAll('[data-quinto]')) b.hidden = !!b.previousElementSibling?.hidden;
  const usoContas = form.querySelector('[data-contas-uso]');
  if (usoContas) usoContas.hidden = !!form.elements.contaId.value || !!form.elements.contaId.closest('.campo').hidden;
  mostrarMarca(form, dados);
}

/** O lançamento novo que foi fechado sem salvar: fica só na memória, enquanto o app está aberto. */
let rascunhoNovo = null;

const guardarRascunho = (dados, form) => ({
  uid: dados.uid, modo: form.dataset.form === 'transferencia' ? 'transferencia' : form.dataset.natureza === 'Receita' ? 'entrada' : 'saida',
  vencManual: form.dataset.vencManual || '', pagoManual: form.dataset.pagoManual || '', pagas: [...(form._pagas || [])], dito: { ...form._dito },
  divisao: form._divisao?.partes.map((p) => ({ ...p })) || null,
  campos: [...form.elements].filter((e) => e.name).map((e) => ({ nome: e.name, valor: e.value, tipo: e.type, marcado: e.checked })),
});

/** Devolve ao formulário o que estava escrito; `preenchendo` já está ligado. */
function restaurarRascunho(dados, form, r) {
  const por = (c) => {
    if (c.tipo === 'radio') { const el = form.querySelector(`[name="${c.nome}"][value="${c.valor}"]`); if (c.marcado && el && !el.disabled) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); } return; }
    const el = form.elements[c.nome];
    if (!el) return;
    if (c.tipo === 'checkbox') el.checked = c.marcado; else el.value = c.valor;
  };
  const primeiro = ['tipo', 'contaId', 'forma', 'cartaoId', 'categoria'];
  for (const nome of primeiro) {
    for (const c of r.campos.filter((x) => x.nome === nome)) por(c);
    if (nome === 'contaId' || nome === 'cartaoId') form.elements[nome]?.dispatchEvent?.(new Event('change', { bubbles: true }));
    if (nome === 'categoria' && form.elements.subcategoria) {
      const sub = r.campos.find((x) => x.nome === 'subcategoria');
      form.elements.subcategoria.innerHTML = opcoesSub(dados, form.elements.categoria.value, sub?.valor).__html;
      form.elements.subcategoria.dataset.cat = form.elements.categoria.value;
    }
  }
  for (const c of r.campos) if (!primeiro.includes(c.nome) && c.nome !== 'subcategoria') por(c);
  form.dataset.vencManual = r.vencManual;
  form.dataset.pagoManual = r.pagoManual || '';
  form._pagas = new Set(r.pagas);
  form._dito = { ...r.dito };
  completarPagamento(form, dados);
}

/**
 * Abre o formulário. `modo`: 'saida' | 'entrada' | 'transferencia' | 'editar'.
 * `sobre`: abre por cima da folha atual, com seta para voltar a ela.
 * `aoSalvar()` é chamado depois de gravar, para a tela se redesenhar.
 */
export function abrirLancamento(dados, { modo = 'saida', item = null, aoSalvar, escolherArquivo = false, dia = null, sobre = false, inicial = null, lerNota = '', eventoId = '', mes = estado } = {}) {
  // paga de mais de um jeito: edita-se a compra inteira, e não uma parte dela
  const antigos = item?.divisaoId ? docsDaDivisao(item, [...dados.brutos.despesas.values()]) : null;
  if (antigos) item = inteiro(antigos);
  let anexos = item ? anexosDoDoc(item) : [];
  let itens = item?.itens || [], nota = item?.nota || null, itensMudaram = false; // o que veio da foto da nota
  let anexosMudaram = false;
  const montarForm = (m) => (m === 'transferencia' ? formTransferencia(dados, dia)
    : formLancamento(dados, { dia, eventoId, mes, natureza: m === 'entrada' || (m === 'editar' && (item.tipo === 'Receita' || item.natureza === 'Receita')) ? 'Receita' : 'Despesa', item: m === 'editar' ? item : null, anexos, itens }));
  let salvando = false, falado = false, lido = false, salvou = false, mexeu = false;
  let corrigiu = false; // mexeu à mão no que a fala preencheu
  const aberto = Date.now();
  const novo = modo !== 'editar';
  // voltou a abrir o que tinha fechado sem salvar
  const rascunho = novo && !inicial && !dia && !eventoId && !escolherArquivo && !lerNota && rascunhoNovo?.uid === dados.uid ? rascunhoNovo : null;
  if (rascunho) { modo = rascunho.modo; ({ anexos = [], itens = [], nota = null } = rascunho); lido = itens.length > 0; }

  /** Quanto da IA ainda resta hoje, discreto, no botão de falar. */
  const mostrarResto = (form) => {
    const el = form.querySelector('[data-resta]'), c = iaLigada() && quantoResta();
    if (el) el.textContent = c ? (c.resta ? `IA de hoje: restam ${c.resta}%` : `IA volta às ${voltaDaIA()}`) : '';
  };

  const preparar = (folha) => {
    const form = folha.corpo.querySelector('form');
    mexeu = false;
    form._dito = form.dataset.editando ? { contaId: item.contaId || 'c_padrao', forma: item.forma || '', cartaoId: item.cartaoId || '' } : {};
    completarPagamento(form, dados);
    form.addEventListener('input', (e) => { if (!preenchendo) mexeu = true; if (falado && e.isTrusted) corrigiu = true; });
    form.addEventListener('change', () => { if (!preenchendo) mexeu = true; });
    // na captura: a marca precisa existir antes de o formulário se redesenhar
    form.addEventListener('input', (e) => { if (e.target.name === 'pago') form.dataset.pagoManual = '1'; }, true);
    // a categoria acompanha a descrição até a pessoa escolher uma à mão
    let escolheu = !!form.dataset.editando;
    let sugerida = false;
    form.addEventListener('change', (e) => { if (e.target.name === 'categoria' || e.target.name === 'subcategoria') { escolheu = true; if (e.target.name === 'categoria') sub_ = ''; avisarSugestao(); } });
    /** Categoria deduzida é sugestão, dita como tal; a subcategoria só entra se a pessoa tocar. */
    let sub_ = '';
    const avisarSugestao = () => {
      const linha = form.querySelector('[data-sug-cat]');
      if (!linha) return;
      const sub = form.elements.subcategoria.value ? '' : sub_;
      const deduzida = sugerida && !escolheu;
      linha.hidden = !(deduzida || sub);
      montar(linha, html`${deduzida ? 'Categoria sugerida pelo nome. ' : ''}${sub ? html`<button type="button" data-usar-sub="${sub}">Usar a subcategoria ${sub}</button>` : ''}`);
    };
    form.addEventListener('sugestao', (e) => { sugerida = !!e.detail.sugestao; escolheu = !sugerida; sub_ = e.detail.sub || ''; avisarSugestao(); });
    const sugerir = () => {
      if (escolheu || !form.elements.categoria) return;
      const s = sugerirCategoria(form.elements.descricao.value, { categorias: listaDeCategorias(dados), lancamentos: dados.lancamentos, receita: form.dataset.natureza === 'Receita' });
      if (!s && !sugerida) return;
      sugerida = !!s;
      form.elements.categoria.value = s?.categoria || '';
      const sub = form.elements.subcategoria;
      sub.innerHTML = opcoesSub(dados, s?.categoria, '').__html;
      sub.dataset.cat = s?.categoria || '';
      sub_ = s?.subcategoria || '';
      avisarSugestao();
    };
    /** O que já foi lançado com um nome parecido: um toque preenche tudo, menos as datas. */
    const sug = form.querySelector('[data-sug]');
    let achadas = [];
    const mostrarJaUsadas = () => {
      if (!sug) return;
      achadas = jaUsadas(dados.lancamentos, form.elements.descricao.value, { receita: form.dataset.natureza === 'Receita' });
      sug.hidden = !achadas.length;
      montar(sug, html`${achadas.map((a, i) => html`<button type="button" data-repetir="${i}"><b>${a.nome}</b><small>${formatarMoeda(paraNumero(a.item.valor))} · ${a.item.categoria}</small></button>`)}`);
    };
    const repetir = ({ nome, item }) => {
      const el = form.elements;
      const avisarCampo = (campoDoForm) => campoDoForm.dispatchEvent(new Event('change', { bubbles: true }));
      const marcar = (grupo, v) => { const r = form.querySelector(`[name="${grupo}"][value="${v}"]`); if (r && !r.disabled) { r.checked = true; avisarCampo(r); } };
      sug.hidden = true;
      el.descricao.value = nome;
      el.valor.value = formatarNumero(paraNumero(item.valor));
      if (el.loja) el.loja.value = item.loja || '';
      if ([...el.categoria.options].some((o) => o.value === item.categoria)) {
        escolheu = true;
        el.categoria.value = item.categoria;
        el.subcategoria.innerHTML = opcoesSub(dados, item.categoria, item.subcategoria).__html;
        el.subcategoria.dataset.cat = item.categoria;
      }
      marcar('tipo', item.isRecorrente ? TIPOS.fixa : item.totalParcelas > 1 ? TIPOS.parcelado : TIPOS.avista);
      if (item.totalParcelas > 1) { el.parcelas.value = item.totalParcelas; el.tipoValor.value = 'parcela'; }
      const conta = item.contaId || 'c_padrao';
      if (dados.contas.some((c) => c.id === conta)) { el.contaId.value = conta; avisarCampo(el.contaId); }
      if (item.forma) marcar('forma', item.forma);
      if (item.cartaoId && [...(el.cartaoId?.options || [])].some((o) => o.value === item.cartaoId)) { el.cartaoId.value = item.cartaoId; avisarCampo(el.cartaoId); }
      el.valor.dispatchEvent(new Event('input', { bubbles: true }));
      sug.hidden = true;
    };
    form.addEventListener('focusin', (e) => { if (sug && e.target.name !== 'descricao' && !e.target.closest('[data-sug]')) sug.hidden = true; });
    form.addEventListener('click', (e) => {
      const r = e.target.closest('[data-repetir]');
      if (r) { repetir(achadas[Number(r.dataset.repetir)]); return; }
      const q = e.target.closest('[data-quinto]');
      if (!q) return;
      const el = form.elements[q.dataset.quinto];
      const compra = lerDataBR(isoParaBR(form.elements.dataLancamento.value));
      const base = lerDataBR(isoParaBR(el.value)) || compra || diaPadrao();
      el.value = dataISO(quintoPerto(base, q.dataset.quinto === 'vencimento' ? compra : null, dados.perfil?.cidade));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    form.addEventListener('input', (e) => {
      if (['contaId', 'forma', 'cartaoId'].includes(e.target.name)) return; // ficam para o change, que sabe o que a pessoa escolheu
      if (e.target.name === 'descricao' && !preenchendo && e.isTrusted) mostrarJaUsadas();
      const loja = form.elements.loja;
      if (e.target.name === 'observacao' && loja && !loja.value.trim()) loja.value = lojaNaObservacao(e.target.value);
      if (e.target.name === 'descricao' || e.target.name === 'loja') sugerir();
      marcarVencimento(e);
      if (!preenchendo && ['descricao', 'loja'].includes(e.target.name)) completarPagamento(form, dados); // os outros, no change
      atualizarVisiveis(form, dados);
    });
    form.addEventListener('click', (e) => {
      // o cadastro abre por cima: o que já foi digitado continua aqui
      const novo = e.target.closest('[data-novo-cartao-forma]')?.dataset.novoCartaoForma;
      if (novo) {
        const conta = form.elements.contaId.value;
        abrirFormCartao(dados, { contaId: conta, sobre: true, rascunho: { tipo: novo }, aoMudar: () => {
          form._dito = { ...form._dito, forma: novo, cartaoId: '' };
          completarPagamento(form, dados, true);
          atualizarVisiveis(form, dados);
        } });
        return;
      }
      const contaUso = e.target.closest('[data-conta-uso]')?.dataset.contaUso;
      if (contaUso) { form.elements.contaId.value = contaUso; form.elements.contaId.dispatchEvent(new Event('change', { bubbles: true })); return; }
      const usarSub = e.target.closest('[data-usar-sub]')?.dataset.usarSub;
      if (usarSub) { form.elements.subcategoria.value = usarSub; form.elements.subcategoria.dispatchEvent(new Event('change', { bubbles: true })); return; }
      const para = e.target.closest('[data-para]')?.dataset.para;
      if (para) form.elements.para.value = para;
      const marca = e.target.closest('[data-marca]')?.dataset.marca;
      if (marca) { form.elements.descricao.value = marca; atualizarVisiveis(form, dados); }
      const paga = e.target.closest('[data-paga]');
      if (paga) { const p = Number(paga.dataset.paga); if (!form._pagas.delete(p)) form._pagas.add(p); atualizarVisiveis(form, dados); }
      if (e.target.closest('[data-pagas-vencidas]')) {
        const hoje = new Date();
        form._pagas = new Set(parcelasDoForm(lerForm(form)).filter(([, v]) => v && lerDataBR(v) <= hoje).map(([n]) => n));
        atualizarVisiveis(form, dados);
      }
    });
    /** Mexeu no vencimento: ele deixa de acompanhar a data da compra. */
    function marcarVencimento(e) {
      if (!preenchendo && e.target.name === 'vencimento') form.dataset.vencManual = '1';
    }
    form.addEventListener('change', (e) => {
      marcarVencimento(e);
      const tipo = form.querySelector('[name=tipo]:checked')?.value;
      // pagou antes de vencer: a compra não fica com vencimento lá na frente
      if (!preenchendo && e.target.name === 'pago' && e.target.checked && tipo === TIPOS.avista) {
        const v = form.elements.vencimento.value, c = form.elements.dataLancamento.value, hoje = dataISO(new Date());
        if (v > hoje && c <= hoje) delete form.dataset.vencManual;
      }
      // trocou a forma de um lançamento único: o vencimento volta à data da compra
      if (!preenchendo && e.target.name === 'forma' && form.dataset.editando && tipo === TIPOS.avista) delete form.dataset.vencManual;
      // Parcelada virando única: o valor passa a ser o da compra toda
      if (e.target.name === 'tipo' && form.dataset.tipo === TIPOS.parcelado) {
        const total = paraNumero(item.valorCompraOriginal || '') || paraNumero(item.valor) * item.totalParcelas;
        const atual = paraNumero(form.elements.valor.value || '0');
        const de = tipo === TIPOS.avista ? paraNumero(item.valor) : total, para = tipo === TIPOS.avista ? total : paraNumero(item.valor);
        if (Math.abs(atual - de) < 0.005) form.elements.valor.value = formatarNumero(para);
        if (tipo === TIPOS.parcelado) form.elements.tipoValor.value = 'parcela';
      }
      // mudou à mão o cartão ou a data da compra: volta a valer a fatura
      if (!preenchendo && ['forma', 'cartaoId', 'dataLancamento'].includes(e.target.name)) delete form.dataset.primeira;
      if (preenchendo) {
        if (e.target.name === 'forma') { const caixa = form.querySelector('[data-forma]'); caixa.outerHTML = blocoForma(dados, e.target.value, '', form.elements.contaId.value, caixa.dataset.manter).__html; }
      } else if (e.target.name) {
        // o que a pessoa escolhe à mão não muda mais sozinho; o resto se ajusta a isso
        const { name, value } = e.target, dito = form._dito;
        if (name === 'contaId') Object.assign(dito, { contaId: value, cartaoId: '' });
        if (name === 'forma') Object.assign(dito, { forma: value, cartaoId: '' });
        if (name === 'cartaoId') Object.assign(dito, { cartaoId: value, contaId: dados.cartoes.find((c) => c.id === value)?.contaId || dito.contaId });
        completarPagamento(form, dados, name === 'forma');
      }
      if (['vencimento', 'data'].includes(e.target.name)) {
        // Mudou o mês: as opções de "Sai de" são as do mês novo.
        const caixa = form.querySelector('[data-origem]');
        const atual = form.querySelector('[name=origemManual]:checked')?.value ?? form.elements.origemManual?.value;
        if (caixa) caixa.outerHTML = blocoOrigem(dados, atual, isoParaBR(e.target.value)).__html;
      }
      atualizarVisiveis(form, dados);
    });
    form.querySelector('[data-dividir]')?.addEventListener('click', () => {
      const el = form.elements, parcelada = form.querySelector('[name=tipo]:checked')?.value === TIPOS.parcelado, vezes = parcelada ? Number(el.parcelas.value) || 1 : 1;
      if (parcelada && el.tipoValor.value === 'parcela') el.valor.value = formatarNumero(paraNumero(el.valor.value || '0') * vezes);
      const forma = form.querySelector('[name=forma]:checked')?.value || '';
      // o vencimento da fatura é do cartão; a data das outras partes é a da compra
      form._vencAntes = [el.vencimento.value, form.dataset.vencManual || ''];
      if (item && forma === 'credito') { el.vencimento.value = el.dataLancamento.value; delete form.dataset.vencManual; }
      const jaFoi = item && grupoDe(item); // na edição, a 1ª parte é o que já estava lançado
      dividir(form, [parteNova({ forma, contaId: el.contaId.value, cartaoId: el.cartaoId?.value || '', vezes: forma === 'credito' ? vezes : 1, valor: paraNumero(el.valor.value || '0'), ...(jaFoi ? { id: jaFoi } : {}) }), parteNova()]);
      mexeu = true;
      const campoValor_ = form.querySelector('[data-parte="0"] [data-p=valor]');
      form.querySelector('[data-divisao]').scrollIntoView({ block: 'nearest' });
      campoValor_?.focus({ preventScroll: true }); campoValor_?.select();
    });
    // o total ou a data mudaram: as partes acompanham
    form.addEventListener('input', (e) => { if (e.target.name === 'valor') delete form.dataset.totalAuto; if (form._divisao && ['valor', 'dataLancamento'].includes(e.target.name)) form._divisao.acompanhar(e.target.name === 'valor'); });
    form.addEventListener('change', (e) => { if (form._divisao && ['valor', 'dataLancamento'].includes(e.target.name)) form._divisao.acompanhar(e.target.name === 'valor'); });
    if (antigos) dividir(form, partesDe(antigos).map(({ docs: _, pagas: _p, ...p }) => parteNova({ ...p, contaDita: true })));
    form.addEventListener('submit', (e) => { e.preventDefault(); salvar(form, folha); });
    // no celular, a tecla de ir do teclado só fecha o teclado: quem lança é o botão
    form.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.defaultPrevented || !e.target.matches('input') || !(falado || matchMedia('(pointer: coarse)').matches)) return;
      e.preventDefault(); e.target.blur();
    });
    atualizarVisiveis(form, dados);
    // no celular o foco sozinho não ajuda (o valor abre no toque) e atrapalha os outros campos
    if (modo !== 'editar' && !escolherArquivo && !lerNota && matchMedia('(pointer: fine)').matches) setTimeout(() => { if (!form.querySelector('.voz')) (form.elements.descricao || form.querySelector('[data-moeda]'))?.focus({ preventScroll: true }); }, 320);
    mostrarResto(form);
  };

  /** Troca conta, forma e "Como é" pelas partes. */
  function dividir(form, partes) {
    const el = form.elements;
    const unica = form.querySelector(`[name=tipo][value="${TIPOS.avista}"]`);
    unica.checked = true;
    const caixa = form.querySelector('[data-forma]');
    if (caixa) caixa.outerHTML = blocoForma(dados, '', '', '', caixa.dataset.manter).__html;
    delete form.dataset.eraCredito; delete form.dataset.primeira;
    form.classList.add('form-lanc--dividido');
    if (!(paraNumero(el.valor.value || '0') > 0)) form.dataset.totalAuto = '1';
    form._divisao = ligarDivisao(form.querySelector('[data-divisao]'), dados, partes, {
      minimo: antigos ? 1 : 2,
      contexto: () => ({ receita: form.dataset.natureza === 'Receita', total: form.dataset.totalAuto ? 0 : paraNumero(el.valor.value || '0'), compra: lerDataBR(isoParaBR(el.dataLancamento.value)), descricao: el.descricao.value, loja: el.loja?.value || '', categoria: el.categoria.value, subcategoria: el.subcategoria.value }),
      rotuloCartao: (c) => rotuloCartao(dados, c),
      aoMudar: () => { somarPartes(form); mexeu = true; if (falado) corrigiu = true; atualizarVisiveis(form, dados); },
      aoFechar: (p) => juntar(form, p),
      cadastrar: (tipo, depois) => abrirFormCartao(dados, { contaId: '', sobre: true, rascunho: { tipo }, aoMudar: depois }),
    });
    atualizarVisiveis(form, dados);
  }

  /** Sem o valor total escrito, ele é a soma das partes. */
  function somarPartes(form) {
    if (!form.dataset.totalAuto || !form._divisao) return;
    const total = form._divisao.partes.reduce((s, p) => s + Math.round(p.valor * 100), 0) / 100;
    form.elements.valor.value = total ? formatarNumero(total) : '';
  }

  /** Sobrou uma forma só: volta ao formulário comum, com ela. */
  function juntar(form, p) {
    form._divisao.desligar(); delete form.dataset.totalAuto;
    form._divisao = null;
    form.classList.remove('form-lanc--dividido');
    form.elements.vencimento.closest('.campo').hidden = false;
    if (item && form._vencAntes) [form.elements.vencimento.value, form.dataset.vencManual] = form._vencAntes;
    form._dito = { contaId: p.contaId, forma: p.forma, cartaoId: p.cartaoId };
    if (p.contaId) form.elements.contaId.value = p.contaId;
    if (form.dataset.editando) {
      const caixa = form.querySelector('[data-forma]');
      if (caixa) caixa.outerHTML = blocoForma(dados, p.forma, p.cartaoId, p.contaId, caixa.dataset.manter).__html;
    } else completarPagamento(form, dados, true);
    atualizarVisiveis(form, dados);
    form.querySelector('[data-dividir]').focus({ preventScroll: true });
  }

  /** A compra passa do limite do cartão: salvar assim mesmo ou voltar e corrigir. */
  function avisarLimite(form, folha, { livre, depois }) {
    folha.avancar(html`${topoFolha('Passa do limite')}
      <p class="suave">Este cartão tem ${formatarMoeda(livre)} disponíveis. Com esta compra o disponível fica em <b>${formatarMoeda(depois)}</b>.</p>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-lancar>Salvar assim mesmo</button>
        <button type="button" class="botao botao--vidro" data-corrigir>Corrigir</button></div>`);
    folha.corpo.querySelector('[data-corrigir]').addEventListener('click', () => folha.voltar());
    folha.corpo.querySelector('[data-lancar]').addEventListener('click', (e) => salvar(form, folha, e.currentTarget, true));
  }

  /** A compra deixa um mês no vermelho: a pessoa vê antes de salvar. */
  function avisarMes(form, folha, q) {
    folha.avancar(html`${topoFolha('Aperta um mês')}
      <p class="suave">Com este lançamento, <b>${nomeMes(q.mes)}${q.ano === new Date().getFullYear() ? '' : ` de ${q.ano}`}</b> passa a faltar ${formatarMoeda(q.falta)}. Sem ele, sobrariam ${formatarMoeda(Math.max(0, q.sobrava))}.</p>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-lancar>Salvar assim mesmo</button>
        <button type="button" class="botao botao--vidro" data-corrigir>Corrigir</button></div>`);
    folha.corpo.querySelector('[data-corrigir]').addEventListener('click', () => folha.voltar());
    folha.corpo.querySelector('[data-lancar]').addEventListener('click', (e) => salvar(form, folha, e.currentTarget, true));
  }

  /** O gasto tira dinheiro de um evento marcado: a pessoa vê antes de salvar. */
  function avisarEvento(form, folha, { evento, falta, podia }) {
    const d = evento.data;
    folha.avancar(html`${topoFolha('Aperta um evento')}
      <p class="suave">Você podia gastar até ${formatarMoeda(podia)}. Com este gasto, faltam <b>${formatarMoeda(falta)}</b> para ${evento.titulo}, em ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}. Se o gasto for do próprio evento, volte e escolha em “É de algum evento?”.</p>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-lancar>Salvar assim mesmo</button>
        <button type="button" class="botao botao--vidro" data-corrigir>Corrigir</button></div>`);
    folha.corpo.querySelector('[data-corrigir]').addEventListener('click', () => folha.voltar());
    folha.corpo.querySelector('[data-lancar]').addEventListener('click', (e) => salvar(form, folha, e.currentTarget, true));
  }

  /** O que foi falado só é gravado depois deste passo, com tudo o que vai entrar à vista. */
  function conferir(form, folha, docs, passa, quebra, doEvento) {
    const el = form.elements, escolhido = (nome) => el[nome]?.selectedOptions?.[0]?.textContent.trim() || '';
    const transferencia = form.dataset.form === 'transferencia', n = docs.length;
    const lado = (nome) => (el[nome].value === TERCEIRO && el.terceiroNome.value.trim()) || escolhido(nome);
    const forma = form.querySelector('[name=forma]:checked')?.value, partes = form._divisao?.partes;
    const linhas = transferencia ? [['De', lado('origemId')], ['Para', lado('destinoId')], ['Data', isoParaBR(el.data.value)]] : [
      ['Descrição', el.descricao.value.trim()],
      ...(el.loja?.value.trim() ? [['Loja', el.loja.value.trim()]] : []),
      ...(el.para?.value.trim() ? [['Para quem', el.para.value.trim()]] : []),
      ['Categoria', [el.categoria.value, el.subcategoria.value].filter(Boolean).join(' · ')],
      ...(forma ? [['Forma', FORMAS[forma]]] : []),
      ...(partes ? partes.map((p) => [FORMAS[p.forma], `${formatarMoeda(p.valor)}${p.vezes > 1 ? ` em ${p.vezes}x` : ''}, ${p.cartaoId ? rotuloCartao(dados, dados.cartoes.find((c) => c.id === p.cartaoId)) : dados.contas.find((c) => c.id === p.contaId)?.nome}`])
        : [['Conta', el.cartaoId?.value ? escolhido('cartaoId') : escolhido('contaId')]]),
      ...(partes ? [] : n > 1 ? [['Parcelas', `${n} de ${formatarMoeda(paraNumero(docs[0].valor))}`]] : []),
      [partes ? 'Data' : n > 1 ? '1ª parcela' : docs[0].isRecorrente ? 'Todo mês, desde' : 'Vencimento', partes ? docs[0].dataLancamento : docs[0].vencimento || docs[0].vencimentoOriginal],
      ...(docs[0].encerradoEm ? [['Até', ultimoMes(docs[0])]] : []),
      ...(!partes && docs.some((d) => d.pago) ? [['Já pagas', docs.filter((d) => d.pago).map((d) => d.parcelaAtual || 1).join(', ')]] : []),
      ...(passa ? [['Atenção', `Passa do limite do cartão: o disponível fica em ${formatarMoeda(passa.depois)}`]] : []),
      ...(doEvento ? [['Atenção', `Tira ${formatarMoeda(doEvento.falta)} do que está separado para ${doEvento.evento.titulo}`]] : quebra ? [['Atenção', `Em ${nomeMes(quebra.mes)} passam a faltar ${formatarMoeda(quebra.falta)}`]] : []),
    ];
    if (el.observacao.value.trim()) linhas.push(['Observação', el.observacao.value.trim()]);
    folha.avancar(html`${topoFolha('Confirmar?')}
      <p class="conf-valor">${formatarMoeda(n > 1 && !transferencia ? docs.reduce((s, d) => s + paraNumero(d.valor), 0) : paraNumero(el.valor.value))}</p>
      <div class="as-conf"><dl>${linhas.filter(([, v]) => v).map(([k, v]) => html`<div><dt>${k}</dt><dd class="${v.includes('\n') ? 'topicos' : ''}">${v}</dd></div>`)}</dl></div>
      <div class="folha__acoes"><button type="button" class="botao botao--branco" data-lancar>${transferencia ? 'Confirmar transferência' : 'Confirmar lançamento'}</button>
        <button type="button" class="botao botao--vidro" data-corrigir>Corrigir</button></div>`);
    folha.corpo.querySelector('[data-corrigir]').addEventListener('click', () => folha.voltar());
    folha.corpo.querySelector('[data-lancar]').addEventListener('click', (e) => salvar(form, folha, e.currentTarget));
  }

  async function salvar(form, folha, confirmado = null, semLimite = false) {
    if (salvando) return;
    const partes = form._divisao?.partes;
    if (!partes && form.elements.contaId && !form.elements.contaId.value) { form.elements.contaId.scrollIntoView({ block: 'center' }); avisar('Escolha a conta.', 'erro'); return; }
    const f = lerForm(form);
    if (form.dataset.form === 'transferencia' && !(f.origemId && f.destinoId)) { avisar('Escolha de onde sai e para onde vai.', 'erro'); return; }
    if (partes) {
      const erro = erroDasPartes(partes, f.valor, form.dataset.natureza === 'Receita');
      if (erro) { form.querySelector('[data-divisao]').scrollIntoView({ block: 'center' }); avisar(erro, 'erro'); return; }
    } else if (!item && f.pago && !f.forma && form.querySelector('[data-forma]') && f.tipo !== TIPOS.parcelado) { 
      // sem cartão cadastrado, débito e crédito ficam apagados: pode ser que a resposta certa não esteja na lista
      const faltaOpcao = !!form.querySelector('[data-forma] [name=forma]:disabled');
      if (!faltaOpcao || !form.dataset.semForma) {
        if (faltaOpcao) form.dataset.semForma = '1';
        form.querySelector('[data-forma]').scrollIntoView({ block: 'center' });
        avisar(faltaOpcao ? 'Diga como pagou. Se não estiver na lista, toque em Salvar de novo.' : 'Diga como pagou.', 'erro'); return;
      }
    }
    if (!partes && (f.forma === 'debito' || f.forma === 'credito') && !f.cartaoId && !(item?.forma === f.forma && !item.cartaoId)) { avisar('Escolha um cartão ou troque a forma de pagamento.', 'erro'); return; }
    // o que já foi pago, uma a uma: as parcelas marcadas, ou os meses vencidos da fixa
    if (f.tipo === TIPOS.parcelado) f.pagas = parcelasDoForm(f).map(([p]) => p).filter((p) => form._pagas?.has(p));
    else if (f.tipo === TIPOS.fixa && f.pago) { const meses = mesesVencidos(f.vencimento, f.ate); if (meses.length > 1) f.pagas = meses; }
    let r;
    if (form.dataset.form === 'transferencia') {
      r = criarTransferencia(f, { contas: dados.contas, perfil: dados.perfil });
    } else if (item && modo === 'editar' && partes) {
      const era = antigos || [dados.brutos.despesas.get(String(item.id))];
      // estava tudo no crédito: a parte nova, com a data de hoje ou de antes, já foi paga
      const jaPago = era.every((d) => d.forma === 'credito' && form.dataset.natureza !== 'Receita') ? lerDataBR(f.vencimento) <= new Date() : !!item.pago;
      r = editarDividido(era, { ...f, pago: jaPago, ...(anexosMudaram ? { anexos } : {}), ...(itensMudaram ? { itens, nota } : {}) }, partes, { cartoes: dados.cartoes, perfil: dados.perfil });
    } else if (item && modo === 'editar') {
      const bruto = dados.brutos.despesas.get(String(item.id)), todos = [...dados.brutos.despesas.values()];
      const onde = { ano: mes.ano, mes: mes.mes, perfil: dados.perfil };
      r = f.tipo !== form.dataset.tipo
        ? converterLancamento(bruto, todos, { ...f, natureza: form.dataset.natureza, anexos, dataEfetivacao: undefined, ...(itensMudaram ? { itens, nota } : {}) }, onde)
        : editarLancamento(bruto, todos, { ...f, ...(anexosMudaram ? { anexos } : {}), ...(itensMudaram ? { itens, nota } : {}) }, { ...onde, escopo: f.escopo || 'unica' });
    } else {
      const tudo = { ...f, natureza: form.dataset.natureza, anexos, ...(itens.length && form.dataset.natureza !== 'Receita' ? { itens, nota } : {}) };
      r = partes ? criarDividido(tudo, partes, { cartoes: dados.cartoes, perfil: dados.perfil }) : criarLancamento(tudo, { perfil: dados.perfil });
    }
    if (r.erro) { avisar(r.erro, 'erro'); return; }
    if (form.elements.eventoId) r = { ...r, docs: ligarAoEvento(r.docs, f.eventoId) };
    if (form.querySelector('.comp--enviando')) { avisar('Espere o comprovante terminar de enviar.'); return; }
    // crédito que não cabe no limite: a pessoa vê antes de salvar
    const noCartao = item || form.dataset.natureza === 'Receita' ? [] : partes ? [...new Set(partes.filter((p) => p.forma === 'credito').map((p) => p.cartaoId))] : f.forma === 'credito' ? [f.cartaoId] : [];
    const passa = noCartao.map((id) => {
      const livre = disponivelDe(dados, (dados.cartoes || []).find((c) => c.id === id)), custa = partes ? partes.reduce((s, p) => s + (p.cartaoId === id ? p.valor : 0), 0) : valorNoLimite(form);
      return livre !== null && custa > livre ? { livre, depois: Math.round((livre - custa) * 100) / 100 } : null;
    }).find(Boolean) || null;
    const quebra = !item && form.dataset.form !== 'transferencia' && form.dataset.natureza !== 'Receita' && !semLimite ? mesQueQuebra(dados, r.docs) : null;
    // o gasto come o que está separado para um evento: avisa antes, não depois
    const doEvento = !item && form.dataset.form !== 'transferencia' && form.dataset.natureza !== 'Receita' && !semLimite ? avisoAntesDeGastar(dados, r.docs) : null;
    if (falado && !confirmado) { calar(); conferir(form, folha, r.docs, passa, quebra, doEvento); return; }
    if (passa && !semLimite && !falado) { avisarLimite(form, folha, passa); return; }
    if (doEvento && !falado) { avisarEvento(form, folha, doEvento); return; }
    if (quebra && !falado) { avisarMes(form, folha, quebra); return; }
    salvando = true;
    const botao = confirmado || form.querySelector('[type=submit]');
    botao.disabled = true; botao.textContent = 'Salvando…';
    try {
      await gravarMudancas(dados, { docs: r.docs, apagar: r.apagar || [] });
      salvou = true;
      if (!item) contarLancamento(form.dataset.form === 'transferencia');
      if (novo) { rascunhoNovo = null; }
      folha.fechar();
      const n = r.docs.length;
      avisar(item ? 'Alterações salvas.' : form.dataset.form === 'transferencia' ? 'Transferência registrada.' : n > 1 && !partes ? `${n} parcelas lançadas.` : 'Lançamento salvo.', 'sucesso');
      aoSalvar?.();
    } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Confira a conexão e tente de novo.', 'erro');
      botao.disabled = false; botao.textContent = 'Tentar de novo';
    } finally { salvando = false; }
  }

  /** Só a contagem (se a pessoa deixou): o jeito de lançar e quanto tempo levou. Nada do que foi lançado. */
  function contarLancamento(transferencia) {
    contar(transferencia ? 'lanc.transferencia' : falado ? (corrigiu ? 'lanc.falado_corrigido' : 'lanc.falado') : lido ? 'lanc.nota' : 'lanc.manual');
    const s = (Date.now() - aberto) / 1000;
    contar(s <= 15 ? 'tempo.ate15' : s <= 60 ? 'tempo.ate60' : 'tempo.mais');
    const criada = Date.parse(usuarioAtual()?.metadata?.creationTime || '');
    if (!dados.lancamentos.length && criada) {
      const dias = (Date.now() - criada) / 864e5;
      contar(dias < 1 ? 'primeiro.mesmo_dia' : dias <= 7 ? 'primeiro.ate7' : 'primeiro.depois');
    }
  }

  let calar = () => {};
  let preenchendo = false; // os campos estão mudando pela fala, não pela mão da pessoa

  /** Preenche o formulário com o que foi falado; a pessoa confere e toca em Salvar. */
  function preencher(fl, f, dito = '') {
    // falou outro gasto: os itens da nota de antes não são dele
    if (!f.itens && itens.length && f.valor !== paraNumero(fl.corpo.querySelector('form').elements.valor.value || '0')) esquecerNota(fl);
    preenchendo = true;
    try { porNosCampos(fl, f); } finally { preenchendo = false; }
    if (!f.falta) revisar(fl, f, dito);
  }

  /** Ficou algo com jeito de fala: a IA arruma por trás, sem tocar no que a pessoa já tiver mudado. */
  async function revisar(fl, f, dito) {
    const aviso = fl.corpo.querySelector('.voz__pronto');
    if (!dito || !aviso || !precisaLapidar(f) || !iaLigada() || voltaDaIA() || semInternet()) return;
    const form = fl.corpo.querySelector('form'), el = form.elements;
    aviso.textContent = 'Preenchido. Revisando o texto…';
    let novo = {};
    try { novo = juntarLapidado(f, await lapidar(semPausas(dito)), semPausas(dito), listaDeCategorias(dados)); } catch (e) { console.warn('Norte: revisão da fala', e?.code || e?.message); }
    if (!form.isConnected) { aviso.textContent = 'Preenchido. Confira e toque em Salvar.'; return; } // já está conferindo: nada muda por trás
    if (novo.descricao && el.descricao.value === f.descricao) el.descricao.value = novo.descricao;
    if (novo.observacao && el.observacao.value === comPonto(f.observacao)) el.observacao.value = el.observacao.dataset.falada = comPonto(novo.observacao);
    if (novo.categoria && el.categoria.value === f.categoria && !el.subcategoria.value) {
      el.categoria.value = novo.categoria;
      el.subcategoria.innerHTML = opcoesSub(dados, novo.categoria, novo.subcategoria).__html;
      el.subcategoria.dataset.cat = novo.categoria;
      el.categoria.dispatchEvent(new Event('change', { bubbles: true }));
    }
    atualizarVisiveis(form, dados);
    if (aviso.isConnected) aviso.textContent = 'Preenchido. Confira e toque em Salvar.';
  }

  function porNosCampos(fl, f) {
    const modoDele = f.natureza === 'Receita' ? 'entrada' : 'saida';
    if (fl.corpo.querySelector('form').dataset.natureza !== f.natureza) { fl.trocar(montarForm(modoDele)); preparar(fl); desenharGaleria(); }
    const form = fl.corpo.querySelector('form');
    if (form._divisao) juntar(form, parteNova());
    const el = () => form.elements;
    const avisar_ = (nome, tipo = 'change') => el()[nome]?.dispatchEvent?.(new Event(tipo, { bubbles: true }));
    const marcar = (nome, v) => { const r = form.querySelector(`[name="${nome}"][value="${v}"]`); if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } };
    el().valor.value = f.valor ? formatarNumero(f.valor) : '';
    el().descricao.value = f.falta === 'descricao' ? '' : f.descricao;
    el().categoria.value = f.categoria;
    el().subcategoria.innerHTML = opcoesSub(dados, f.categoria, f.subcategoria).__html;
    el().subcategoria.dataset.cat = f.categoria;
    avisar_('categoria');
    // o que não foi dito fica por escolher, à vista
    if (!el().contaId.querySelector('option[value=""]')) el().contaId.insertAdjacentHTML('afterbegin', '<option value="" disabled>Escolha a conta</option>');
    el().contaId.value = f.contaId || '';
    avisar_('contaId');
    const forma = form.querySelector('[data-forma]');
    if (forma) forma.outerHTML = blocoForma(dados, f.forma || '', f.cartaoId || '', f.contaId || '').__html;
    form.dispatchEvent(new CustomEvent('sugestao', { detail: { sugestao: f.sugestao, sub: f.subcategoria ? '' : f.subSugerida } }));
    atualizarVisiveis(form, dados);
    if (f.cartaoId && el().cartaoId) { el().cartaoId.value = f.cartaoId; avisar_('cartaoId'); }
    form.dataset.primeira = f.primeira ? '1' : '';
    marcar('tipo', f.tipo === 'Recorrente' ? TIPOS.fixa : f.tipo === 'A Prazo' ? TIPOS.parcelado : TIPOS.avista);
    if (f.tipo === 'A Prazo') { el().parcelas.value = f.parcelas; el().tipoValor.value = f.tipoValor || 'total'; }
    el().ate.value = brParaISO(f.ate || '');
    el().dataLancamento.value = brParaISO(f.dataLancamento);
    el().vencimento.value = brParaISO(f.vencimento);
    // crédito deduzido: se a pessoa trocar a forma, o vencimento e o "Já paguei" voltam a seguir a data
    const solto = f.forma === 'credito' && !!f.deduzido?.includes('forma') && !f.primeira;
    form.dataset.vencManual = !solto && f.vencimento && f.vencimento !== f.dataLancamento ? '1' : '';
    form._pagas = new Set(f.tipo === 'A Prazo' ? f.pagas || (f.pago ? [1] : []) : []);
    if (el().pago) { el().pago.checked = f.pago; form.dataset.pagoManual = solto ? '' : '1'; form.dataset.jaFoi = solto ? '1' : ''; }
    if (el().loja) el().loja.value = f.loja || '';
    if (f.tipo === 'A Prazo' && el().parcelaAtual) el().parcelaAtual.value = f.parcelaAtual || 1;
    avisar_('vencimento');
    // a observação ditada; falar de novo troca a anterior, mas não apaga o que foi digitado
    const obs = el().observacao;
    if (f.observacao || obs.value === obs.dataset.falada) obs.value = obs.dataset.falada = comPonto(f.observacao);
    form._dito = Object.fromEntries(['contaId', 'forma', 'cartaoId'].map((k) => [k, f.deduzido?.includes(k) ? '' : f[k] || '']));
    completarPagamento(form, dados);
    atualizarVisiveis(form, dados);
    if (f.falta) return;
    avisar_('valor', 'input');
    fl.corpo.querySelector('[data-voz-caixa]').innerHTML = '<p class="voz__pronto" role="status">Preenchido. Confira e toque em Salvar.</p>';
  }

  /** Põe a transferência falada no formulário. O lado que não foi dito fica por escolher, nunca chutado. */
  function preencherTransferencia(fl, f) {
    falado = true;
    corrigiu = false;
    if (fl.corpo.querySelector('form').dataset.form !== 'transferencia') { fl.trocar(montarForm('transferencia')); preparar(fl); desenharGaleria(); }
    const form = fl.corpo.querySelector('form'), el = form.elements;
    if (f.valor) el.valor.value = formatarNumero(f.valor);
    for (const [nome, id] of [['origemId', f.origemId], ['destinoId', f.destinoId]]) {
      if (!id && !el[nome].querySelector('option[value=""]')) el[nome].insertAdjacentHTML('afterbegin', '<option value="" disabled>Escolha</option>');
      el[nome].value = id;
      el[nome].dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (f.terceiroNome) el.terceiroNome.value = f.terceiroNome;
    el.data.value = brParaISO(f.data);
    el.data.dispatchEvent(new Event('change', { bubbles: true }));
    el.pago.checked = f.pago;
    if (f.observacao || el.observacao.value === el.observacao.dataset.falada) el.observacao.value = el.observacao.dataset.falada = comPonto(f.observacao);
    if (!f.falta) fl.corpo.querySelector('[data-voz-caixa]').innerHTML = '<p class="voz__pronto" role="status">Preenchido. Confira e toque em Transferir.</p>';
  }

  let transferindo = null; // transferência falada que ainda espera uma resposta
  const PERGUNTAS = { valor: 'Quanto foi?', contas: 'De qual conta sai e para qual vai?', origem: 'De qual conta sai?', destino: 'Para onde vai?' };

  /** Como receberFala, para a transferência. Devolve null se a frase é de gasto ou entrada. */
  function receberTransferencia(fl, texto) {
    const naAba = fl.corpo.querySelector('form').dataset.form === 'transferencia';
    if (!naAba && !pareceTransferencia(texto, dados)) return null;
    const f = entenderTransferencia(texto, dados, new Date(), transferindo);
    if (!f) { transferindo = null; return null; }
    transferindo = f.falta ? f : null;
    if (!f.falta || !naAba) { setTimeout(() => { preencherTransferencia(fl, f); if (f.falta) escutar(fl, PERGUNTAS[f.falta]); }, 0); return true; }
    preencherTransferencia(fl, f);
    return PERGUNTAS[f.falta];
  }

  let emDuvida = null; // fala com "50 ou 60" à espera de resposta
  let faladas = null; // as partes ditas ('1000 no Pix e 2000 no crédito'), até o lançamento ficar completo
  let incompleta = ''; // fala que ficou sem valor ou sem descrição

  /** Entende a fala; se faltou algo, preenche o que deu e pergunta o resto. */
  function receberFala(fl, texto) {
    const t = receberTransferencia(fl, texto);
    if (t) return t;
    const partido = lerDivisaoFalada(texto, dados);
    if (partido) { faladas = partido.partes; texto = partido.base; }
    // valor ou dia ditos em dúvida ("50 ou 60"): pergunta antes de preencher
    const d = emDuvida ? responderDuvida(emDuvida, texto) || lerDuvida(texto) : lerDuvida(texto);
    const duvida = d && perguntaDaDuvida(d);
    emDuvida = duvida && !d.dois.length ? d : null;
    if (duvida) return duvida;
    if (d) texto = d.base;
    const form = fl.corpo.querySelector('form');
    const ler = (t) => entenderFala(t, dados, new Date(), { parcial: true, natureza: form.dataset.natureza });
    let inteira = texto;
    let f = ler(texto);
    if (!f) return false;
    falado = true;
    corrigiu = false;
    if (f.falta) {
      // "25 reais no Pix" completa o que já foi dito ou digitado
      const noForm = f.falta === 'valor' ? (paraNumero(form.elements.valor.value || '0') > 0 ? `${form.elements.valor.value} reais` : '') : form.elements.descricao.value.trim();
      const base = incompleta && ler(incompleta)?.falta !== f.falta ? incompleta : noForm;
      const completa = base && ler(`${base}, ${texto}`);
      if (completa && !completa.falta) { f = completa; inteira = `${base}, ${texto}`; }
    }
    incompleta = f.falta ? inteira : '';
    if (!f.falta) {
      const ditas = faladas;
      faladas = null;
      setTimeout(() => {
        preencher(fl, f, inteira);
        if (ditas) { dividir(fl.corpo.querySelector('form'), ditas.map((p) => parteNova({ ...p, contaDita: !!p.contaId, falada: true }))); }
      }, 0);
      return true;
    }
    const pergunta = f.falta === 'valor' ? `Entendi “${f.descricao}”. Quanto foi?` : `Entendi ${formatarMoeda(f.valor)}. Com o que foi?`;
    const mudou = form.dataset.natureza !== f.natureza;
    preencher(fl, f);
    if (mudou) { setTimeout(() => escutar(fl, pergunta), 0); return true; } // o formulário foi trocado
    return pergunta;
  }

  /** Ouve pela mesma via do assistente; sem internet, sem a IA ou sem microfone, pelo ditado do aparelho. */
  function escutar(fl, pergunta) {
    calar();
    if (iaLigada() && !voltaDaIA() && !semInternet() && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode) gravar(fl, pergunta);
    else ditar(fl, pergunta);
  }

  const exemploDe = (fl) => { const f = fl.corpo.querySelector('form'); return f.dataset.form === 'transferencia' ? exemploTransferencia(dados, f.origemId.value, f.destinoId.value) : EXEMPLO; };

  function ditar(fl, pergunta, motivo) {
    calar();
    calar = ouvir(fl.corpo.querySelector('[data-voz-caixa]'), (texto) => receberFala(fl, texto), pergunta, motivo, exemploDe(fl));
  }

  function gravar(fl, pergunta) {
    const caixa = fl.corpo.querySelector('[data-voz-caixa]');
    montar(caixa, html`<div class="voz voz--gravar"><p data-voz-aviso aria-live="polite">${pergunta ? html`<b class="voz__pergunta">${pergunta}</b>` : html`Diga, por exemplo, ${exemploDe(fl)}.`}</p><div class="as-voz"></div>
      <button type="button" class="voz__escrever" data-voz-teclado>Prefiro ditar pelo teclado</button></div>`);
    const quadro = caixa.firstElementChild;
    const fala = ligarFala(quadro.querySelector('.as-voz'), {
      transcrever: (audio) => transcrever(audio, { lancamento: true }),
      aoMudar: (falando) => { if (!falando) quadro.remove(); },
      aoTexto: (texto) => {
        const r = receberFala(fl, texto);
        if (r === false) ditar(fl, pergunta, `Não entendi “${semPausas(texto)}”.`);
        else if (r !== true) escutar(fl, r);
      },
      aoFalhar: (motivo) => ditar(fl, pergunta, motivo.replace(/ Use o microfone do teclado\.$/, '')),
      semCota: () => (voltaDaIA() ? motivoDaCota() : ''),
    });
    quadro.querySelector('[data-voz-teclado]').addEventListener('click', () => ditar(fl, pergunta, ' '));
    calar = () => { calar = () => {}; fala.cancelar(); quadro.remove(); };
    fala.comecar();
  }

  /** Os itens da nota no formulário, para ver e corrigir. */
  const mostrarItens = (fl) => montar(fl.corpo.querySelector('[data-itens-nota]'), itens.length ? blocoDeItens(itens, { editar: true }) : '');
  function esquecerNota(fl) {
    itens = []; nota = null; lido = false;
    if (fl.corpo.querySelector('[data-itens-nota]')) mostrarItens(fl);
  }

  /** A nota conferida preenche o formulário, como a fala. A foto só vai para os comprovantes se a pessoa quis. */
  function usarNota(fl, r) {
    const f = rascunhoDaNota(dados, r.nota, { forma: r.forma, cartaoId: r.cartaoId });
    ({ itens, nota } = f);
    falado = false; lido = true;
    fl.corpo.querySelector('.recuperado')?.remove();
    preencher(fl, f);
    mexeu = true;
    mostrarItens(fl);
    fl.corpo.querySelector('[data-voz-caixa]').innerHTML = '<p class="voz__pronto" role="status">Preenchido pela nota. Confira e toque em Salvar.</p>';
    const loja = (r.nota.loja || '').replace(/[\\/:*?"<>|]/g, ' ').trim();
    if (r.arquivos.length) desenharGaleria.enviar(r.arquivos.map((a, i) => new File([a], `Nota${loja ? ` ${loja}` : ''}${r.arquivos.length > 1 ? ` ${i + 1}` : ''}${/pdf$/i.test(a.type || a.name) ? '.pdf' : '.jpg'}`, { type: a.type })));
  }
  const pedirNota = (fl, como) => { calar(); lerNotaNaFolha(fl, dados, como, (r) => usarNota(fl, r)); };

  function editarItens(fl) {
    const valor = fl.corpo.querySelector('form').elements.valor, parcela = item?.totalParcelas > 1;
    const total = parcela ? paraNumero(item.valorCompraOriginal || '') || paraNumero(item.valor) * item.totalParcelas : paraNumero(valor.value || '0');
    corrigirItens(fl, dados, { itens, nota, total }, ({ nota: n }) => {
      itens = n.itens; itensMudaram = true; mexeu = true;
      nota = { ...nota, desconto: n.desconto, acrescimo: n.acrescimo };
      if (!parcela && n.total) { valor.value = formatarNumero(n.total); valor.dispatchEvent(new Event('input', { bubbles: true })); }
      mostrarItens(fl);
    });
  }

  /** Joga fora o que foi recuperado e volta ao formulário em branco. */
  function doZero(fl) {
    itens = []; nota = null; lido = false; anexos = [];
    const form = fl.corpo.querySelector('form');
    rascunhoNovo = null;
    fl.trocar(montarForm(form.dataset.form === 'transferencia' ? 'transferencia' : form.dataset.natureza === 'Receita' ? 'entrada' : 'saida'));
    preparar(fl);
    desenharGaleria();
  }

  const folha = abrirFolha(montarForm(modo), {
    rotulo: modo === 'editar' ? 'Editar lançamento' : 'Novo lançamento',
    sobre,
    aoClicar: (e, fl) => {
      const aba = e.target.closest('[data-aba]');
      if (e.target.closest('[data-do-zero]')) { calar(); transferindo = faladas = null; falado = false; doZero(fl); return; }
      if (aba) { calar(); transferindo = faladas = null; falado = lido = false; itens = []; nota = null; fl.trocar(montarForm(aba.dataset.aba)); preparar(fl); desenharGaleria(); return; }
      const foto = e.target.closest('[data-nota]')?.dataset.nota;
      if (foto) { pedirNota(fl, foto); return; }
      if (e.target.closest('[data-editar-itens]')) { editarItens(fl); return; }
      if (e.target.closest('[data-voz]')) {
        transferindo = faladas = null;
        // falar é começar um lançamento novo: o que foi recuperado sai da tela
        if (fl.corpo.querySelector('.recuperado')) doZero(fl);
        escutar(fl);
      }
    },
    aoFechar: () => {
      calar();
      const form = folha.corpo.querySelector('form');
      if (novo && !salvou && mexeu && form && (paraNumero(form.elements.valor.value || '0') > 0 || form.elements.descricao?.value.trim())) rascunhoNovo = { ...guardarRascunho(dados, form), anexos, itens, nota };
      if (novo && !salvou && (mexeu || falado)) contar(falado ? 'lanc.falado_abandonado' : 'lanc.abandonado');
      if (falado && !salvou) avisar('Nada foi lançado.');
    },
  });
  preparar(folha);
  if (novo && iaLigada() && !semInternet()) {
    aoMudarCota(folha.corpo, () => { const form = folha.corpo.querySelector('form'); if (form) mostrarResto(form); });
    verCota().catch(() => {});
  }
  const desenharGaleria = ligarGaleria(folha.corpo, { uid: dados.uid, obter: () => anexos, definir: (lista) => { anexos = lista; anexosMudaram = true; },
    // com o que já foi escrito no formulário, mesmo antes de salvar
    legenda: (a) => { const el = folha.corpo.querySelector('form')?.elements; return legendaDoDocumento(a, { descricao: el?.descricao?.value.trim(), valor: el?.valor?.value, dataLancamento: isoParaBR(el?.dataLancamento?.value) }); } });
  if (inicial) preencher(folha, inicial); // rascunho pronto para conferir
  if (rascunho) {
    const form = folha.corpo.querySelector('form');
    preenchendo = true;
    try { restaurarRascunho(dados, form, rascunho); if (rascunho.divisao) dividir(form, rascunho.divisao); atualizarVisiveis(form, dados); } finally { preenchendo = false; }
    form.querySelector('.folha__topo').insertAdjacentHTML('afterend', '<p class="dica suave pequeno recuperado">Voltamos com o que você tinha começado. <button type="button" class="sal-link" data-do-zero>Começar do zero</button></p>');
    mexeu = true;
  }
  if (lerNota) pedirNota(folha, lerNota);
  if (escolherArquivo) folha.corpo.querySelector('[data-adicionar-anexo]')?.click();
  return folha;
}
