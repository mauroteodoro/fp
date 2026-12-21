// Início do Norte (pedido do Mauro, 21/dez/2026): sóbrio e direto.
// 1) Quanto você tem hoje: total, disponível e guardado em cofrinhos.
// 2) Quanto pode gastar agora sem deixar nenhum mês à frente no vermelho.
// 3) As contas por banco, com os cofrinhos de cada banco (espelho manual do
//    que aparece no app do banco: tocar numa conta permite atualizar o saldo).
// 4) Mês a mês: quanto entra, sai e sobra em cada mês, com a sobra passando
//    para o mês seguinte e a frase que explica de onde veio a diferença.
// Contas e cofrinhos gravam pela mesma porta do resto (dados/gravacao.js).
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande, alternarOcultos, valoresOcultos } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { projecaoMensal, explicarMes } from '../motor/projecao.js';
import { salvarConta, podeApagarConta, ajusteDeConta, contasPorBanco, ehCofrinho, bancoDaConta } from '../motor/contas.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { nomeMes, lerDataBR } from '../motor/datas.js';
import { BANCOS, BANCOS_ORDEM, logoDoBanco } from '../dados/bancos.js';
import { gravarContas, gravarMudancas } from '../dados/gravacao.js';

const Maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const nomeDoMes = (m) => Maiuscula(nomeMes(m.mes));
const proximoMes = (m) => nomeMes((m.mes + 1) % 12);
const comSinal = (n) => html`<span class="${n < 0 ? 'sai' : n > 0 ? 'entra' : ''}">${n > 0 ? '+' : ''}${valor(n)}</span>`;
const bancoValido = (c) => (BANCOS[bancoDaConta(c)] ? bancoDaConta(c) : 'outros');

function selo(bancoId) {
  const id = BANCOS[bancoId] ? bancoId : 'outros';
  const src = logoDoBanco(id);
  return src
    ? html`<span class="selo"><img src="${src}" alt="" loading="lazy"></span>`
    : html`<span class="selo selo--icone">${icone(BANCOS[id]?.icone || 'carteira', 18)}</span>`;
}

/** Frase com valores: os números viram .valor (o olho esconde). */
const frase = (partes) => partes.map((p) => (typeof p === 'string' ? p : valor(p.v)));

// ---------- Blocos da tela ----------

function blocoHoje(p) {
  const h = p.hoje;
  const oculto = valoresOcultos();
  return html`
  <div class="ini-hoje">
    <div class="ini-hoje__topo">
      <span>Você tem hoje</span>
      <button type="button" class="ext-olho" data-olho aria-pressed="${oculto}" aria-label="${oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(oculto ? 'olhoFechado' : 'olho', 20)}</button>
    </div>
    <div class="ini-hoje__valor ${h.total < 0 ? 'negativo' : ''}">${valorGrande(h.total)}</div>
    <dl class="ini-hoje__partes">
      <div><dt>Disponível</dt><dd class="${h.disponivel < 0 ? 'sai' : ''}">${valor(h.disponivel)}</dd></div>
      <div><dt>Em cofrinhos</dt><dd>${valor(h.guardado)}</dd></div>
    </dl>
  </div>`;
}

function blocoPodeGastar(p) {
  const m = p.mesMaisApertado;
  const ok = p.podeGastar >= 0;
  const ultimo = p.ultimoComEntrada;
  const ate = `${nomeMes(ultimo.mes)}${ultimo.ano !== p.meses[0].ano ? ` de ${ultimo.ano}` : ''}`;
  const texto = m.atual
    ? (ok ? html`O mês mais apertado até ${ate} é este: ${nomeMes(m.mes)} termina com ${valor(m.fim)} se nada mudar.`
      : html`${Maiuscula(nomeMes(m.mes))} termina com ${valor(m.fim)} se nada mudar.`)
    : (ok ? html`${nomeDoMes(m)} é o mês mais apertado até ${ate}: termina com ${valor(m.fim)}. Gastar mais que isso agora deixa ${nomeMes(m.mes)} no vermelho.`
      : html`Com o que está lançado, ${nomeMes(m.mes)} fecha no vermelho. Para cobrir, seria preciso entrar mais dinheiro ou cortar gastos até lá.`);
  return html`
  <section class="ini-gastar ${ok ? '' : 'ini-gastar--falta'}" aria-labelledby="ini-gastar-titulo">
    <h2 id="ini-gastar-titulo">${ok ? 'Pode gastar agora' : `Falta em ${nomeMes(m.mes)}`}</h2>
    <div class="ini-gastar__valor">${valorGrande(Math.abs(p.podeGastar))}</div>
    <p>${texto}</p>
    <button type="button" class="ini-gastar__link" data-rolar="mes-a-mes">${icone('calendario', 16)}<span class="rot">Ver mês a mês</span></button>
  </section>`;
}

function linhaConta(c, dentro = false) {
  const cofre = ehCofrinho(c);
  return html`
  <li>
    <button type="button" class="ini-conta ${dentro ? 'ini-conta--dentro' : ''}" data-conta="${c.id}">
      ${dentro ? html`<span class="ini-conta__marca ${cofre ? 'cofre' : ''}" aria-hidden="true">${cofre ? icone('dinheiro', 14) : ''}</span>` : selo(bancoValido(c))}
      <span class="ini-conta__texto"><b>${c.nome}</b>${dentro ? html`<small>${cofre ? 'Cofrinho' : 'Conta'}</small>` : ''}</span>
      <span class="ini-conta__valor ${c.saldo < 0 ? 'sai' : ''}">${valor(c.saldo)}</span>
    </button>
  </li>`;
}

function blocoContas(dados, p) {
  const grupos = contasPorBanco(dados.contas, p.hoje.saldos);
  return html`
  <section class="ini-secao" aria-labelledby="ini-contas-titulo">
    <header class="ini-secao__topo">
      <h2 id="ini-contas-titulo">Contas e cofrinhos</h2>
      <button type="button" class="ini-mais" data-nova-conta>${icone('mais', 16)}<span class="rot">Conta ou cofrinho</span></button>
    </header>
    <ul class="ini-bancos">
      ${grupos.map((g) => {
        const todas = [...g.contas, ...g.cofrinhos];
        const nome = BANCOS[g.banco]?.nome || 'Outras contas';
        if (todas.length === 1 && !ehCofrinho(todas[0])) {
          return html`<li class="ini-banco"><ul class="ini-lista">${linhaConta(todas[0])}</ul></li>`;
        }
        return html`
        <li class="ini-banco">
          <div class="ini-banco__topo">${selo(g.banco)}<span class="ini-conta__texto"><b>${nome}</b><small>${g.cofrinhos.length ? `${g.cofrinhos.length} ${g.cofrinhos.length === 1 ? 'cofrinho' : 'cofrinhos'}` : `${g.contas.length} contas`}</small></span><span class="ini-conta__valor">${valor(g.total)}</span></div>
          <ul class="ini-lista ini-lista--dentro">${todas.map((c) => linhaConta(c, true))}</ul>
          <button type="button" class="ini-novo-cofre" data-novo-cofre="${g.banco}">${icone('mais', 14)}<span class="rot">Cofrinho no ${nome}</span></button>
        </li>`;
      })}
    </ul>
    <p class="ini-nota">Os saldos são um espelho do que você vê no app de cada banco. Se algum estiver diferente, toque nele e atualize.</p>
  </section>`;
}

function linhaMes(m, i, p) {
  const fora = !m.considerado;
  const apertado = m === p.mesMaisApertado;
  return html`
  <li>
    <button type="button" class="ini-mes ${fora ? 'ini-mes--fora' : ''}" data-mes-proj="${i}">
      <span class="ini-mes__nome"><b>${nomeDoMes(m)}${m.ano !== p.meses[0].ano || m.mes === 0 ? html` <small>${m.ano}</small>` : ''}</b>
        ${m.atual ? html`<em class="ini-mes__etq">Agora</em>` : apertado && p.mesMaisApertado.fim >= 0 && !m.atual ? html`<em class="ini-mes__etq ini-mes__etq--aviso">Mais apertado</em>` : ''}</span>
      <span class="ini-mes__fim ${m.fim < 0 ? 'sai' : ''}">${valor(m.fim)}</span>
      <span class="ini-mes__conta">
        ${m.atual
          ? html`Hoje ${valor(m.inicio)} · mês ${comSinal(m.resultado)}`
          : html`Do mês ${comSinal(m.resultado)} · veio de ${nomeMes((m.mes + 11) % 12)} ${comSinal(m.inicio)}`}
      </span>
      ${fora ? html`<span class="ini-mes__frase">Sem entradas lançadas para este mês: só aparecem as saídas.</span>`
        : html`<span class="ini-mes__frase">${frase(explicarMes(m))}</span>`}
    </button>
  </li>`;
}

let todosOsMeses = false;

function blocoMeses(p) {
  // Depois do último mês com entrada lançada, a projeção só tem saídas: mostra
  // um mês desses e guarda o resto atrás de um botão.
  const limite = p.meses.indexOf(p.ultimoComEntrada) + 1;
  const visiveis = todosOsMeses ? p.meses : p.meses.slice(0, limite + 1);
  const escondidos = p.meses.length - visiveis.length;
  return html`
  <section class="ini-secao" id="mes-a-mes" aria-labelledby="ini-meses-titulo">
    <header class="ini-secao__topo"><h2 id="ini-meses-titulo">Mês a mês</h2></header>
    <p class="ini-nota ini-nota--topo">Quanto sobra no fim de cada mês com o que já está lançado. O que sobra num mês passa para o seguinte; o que falta também.</p>
    <ul class="ini-meses">${visiveis.map((m, i) => linhaMes(m, i, p))}</ul>
    ${escondidos > 0 ? html`<button type="button" class="ini-mais ini-mais--meses" data-todos-meses>${icone('baixo', 16)}<span class="rot">Ver mais ${escondidos} ${escondidos === 1 ? 'mês' : 'meses'} (sem entradas lançadas)</span></button>` : ''}
  </section>`;
}

export function telaInicio(dados, hoje = new Date()) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  return html`
  <section class="inicio">
    <header class="extrato__topo"><h1 class="extrato__titulo">Início</h1></header>
    ${blocoHoje(p)}
    ${blocoPodeGastar(p)}
    ${blocoContas(dados, p)}
    ${blocoMeses(p)}
  </section>`;
}

// ---------- Folhas ----------

function itemLista(l, sinal) {
  const d = lerDataBR(l.vencimento || '');
  return html`<li><span class="ini-item__data">${d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : ''}</span>
    <span class="ini-item__texto">${l.descricao}${l.fixa ? html` <small>fixa</small>` : ''}${l.cofrinho ? html` <small>cofrinho</small>` : ''}</span>
    <span class="${sinal > 0 ? 'entra' : 'sai'}">${sinal > 0 ? '+' : '−'}${valor(l.valor)}</span></li>`;
}

function detalheMes(m, p) {
  const ant = nomeMes((m.mes + 11) % 12);
  const holerite = m.holerite.map((h) => ({ descricao: `${h.nome} (holerite)`, valor: h.valor }));
  const entradas = [...holerite, ...m.receitas];
  const despesas = [...m.despesas].sort((a, b) => (lerDataBR(a.vencimento || '') || 0) - (lerDataBR(b.vencimento || '') || 0));
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${m.atual ? 'Este mês' : 'Projeção'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${nomeDoMes(m)} de ${m.ano}</h2>
  <p class="suave pequeno">${m.fim >= 0 ? `Fica para ${proximoMes(m)}` : `Falta no fim de ${nomeMes(m.mes)}`}</p>
  <div class="folha__valor ${m.fim < 0 ? 'sai' : ''}">${valorGrande(m.fim)}</div>
  ${m.considerado ? html`<p class="ini-explica">${frase(explicarMes(m))}</p>` : html`<p class="ini-explica">Nenhuma entrada lançada para este mês. Salve o holerite do mês ou lance as receitas para a conta ficar completa.</p>`}
  <dl class="ini-conta-mes">
    <div><dt>${m.atual ? 'Disponível hoje' : `Veio de ${ant}`}</dt><dd>${m.atual ? valor(m.inicio) : comSinal(m.inicio)}</dd></div>
    <div><dt>${m.atual ? 'Ainda entra' : 'Entradas do mês'}</dt><dd>${comSinal(m.entradas)}</dd></div>
    <div><dt>${m.atual ? 'Ainda sai' : 'Saídas do mês'}</dt><dd>${comSinal(-m.saidas)}</dd></div>
    <div class="ini-conta-mes__total"><dt>${m.fim >= 0 ? `Fica para ${proximoMes(m)}` : 'Falta'}</dt><dd class="${m.fim < 0 ? 'sai' : ''}">${valor(m.fim)}</dd></div>
  </dl>
  ${entradas.length ? html`<h3 class="ini-sub">Entradas</h3><ul class="ini-itens">${entradas.map((l) => itemLista(l, 1))}</ul>` : ''}
  ${m.receitasForaDoResumo > 0 ? html`<p class="ini-nota">${valor(m.receitasForaDoResumo)} em receitas lançadas sem “conta no resumo do mês” ficaram fora, porque o holerite do mês já soma o salário. Se alguma for dinheiro extra, marque essa opção nela.</p>` : ''}
  ${despesas.length ? html`<h3 class="ini-sub">Saídas</h3><ul class="ini-itens">${despesas.map((l) => itemLista(l, -1))}</ul>` : ''}
  <div class="folha__acoes"><button type="button" class="botao botao--vidro" data-ver-extrato="${m.ano * 12 + m.mes}">${icone('movimentos', 18)}<span class="rot">Ver ${nomeMes(m.mes)} no extrato</span></button></div>`;
}

function detalheConta(c) {
  const cofre = ehCofrinho(c);
  const banco = BANCOS[bancoValido(c)]?.nome || 'Outra conta';
  return html`
  <header class="folha__topo">${selo(bancoValido(c))}<button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <p class="suave pequeno ini-folha-banco">${banco}${cofre ? ' · Cofrinho' : ''}</p>
  <h2 class="folha__titulo">${c.nome}</h2>
  <div class="folha__valor ${c.saldo < 0 ? 'sai' : ''}">${valorGrande(c.saldo)}</div>
  <p class="ini-explica">${cofre ? 'Dinheiro guardado: conta em “Você tem hoje”, mas fica fora do que pode gastar.' : 'Confira com o saldo no app do banco. Se estiver diferente, atualize aqui.'}</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-atualizar="${c.id}">${icone('ajuste', 18)}<span class="rot">Atualizar saldo</span></button>
    <div class="acoes-linha">
      <button type="button" class="botao botao--vidro" data-editar="${c.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar="${c.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    </div>
    ${!cofre && logoDoBanco(bancoValido(c)) ? html`<button type="button" class="botao botao--fantasma" data-novo-cofre="${bancoValido(c)}">${icone('mais', 16)}<span class="rot">Criar cofrinho no ${banco}</span></button>` : ''}
  </div>`;
}

function formConta(c, { banco, cofrinho } = {}) {
  const bancoAtual = c ? bancoValido(c) : banco || BANCOS_ORDEM[0];
  const cofre = c ? ehCofrinho(c) : !!cofrinho;
  return html`
  <form class="form-lanc" data-form-conta="${c?.id || ''}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${c ? 'Editar' : cofre ? 'Novo cofrinho' : 'Nova conta'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <div class="campo"><span>Banco</span>
      <div class="ini-bancos-op" role="radiogroup" aria-label="Banco">${BANCOS_ORDEM.map((id) => html`
        <label class="ini-banco-op"><input type="radio" name="banco" value="${id}" ${id === bancoAtual ? 'checked' : ''}>${selo(id)}<small>${BANCOS[id].nome}</small></label>`)}
      </div>
    </div>
    <label class="interruptor"><span><b>É um cofrinho</b><small>Dinheiro guardado dentro do banco, com nome próprio</small></span><input type="checkbox" name="cofrinho" ${cofre ? 'checked' : ''}><i></i></label>
    <label class="campo"><span data-rotulo-nome>${cofre ? 'Nome do cofrinho (igual ao do banco)' : 'Nome (opcional)'}</span><input name="nome" value="${c?.nome || ''}" placeholder="${cofre ? 'Ex.: Reserva, Viagem' : 'Usa o nome do banco'}" autocomplete="off"></label>
    ${c ? '' : html`<label class="campo"><span>Saldo de hoje no banco</span><div class="valor-campo valor-campo--p"><span>R$</span><input name="saldo" inputmode="numeric" data-moeda placeholder="0,00"></div></label>`}
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${c ? 'Salvar' : cofre ? 'Criar cofrinho' : 'Criar conta'}</button></div>
  </form>`;
}

function formAtualizar(c) {
  return html`
  <form class="form-lanc" data-form-atualizar="${c.id}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">Atualizar saldo</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <h2 class="folha__titulo">${c.nome}</h2>
    <p class="suave">Digite o saldo que aparece hoje no app do banco. A diferença para ${valor(c.saldo)} vira um ajuste que não aparece no extrato.</p>
    <div class="valor-campo"><button type="button" class="sinal" data-sinal aria-label="Trocar sinal">${c.saldo < 0 ? '−' : '+'}</button><span>R$</span><input name="novoSaldo" inputmode="numeric" data-moeda value="${formatarNumero(Math.abs(c.saldo))}"></div>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Atualizar</button></div>
  </form>`;
}

function confirmarApagar(c) {
  return html`
  <header class="folha__topo"><span class="etiqueta etiqueta--perigo">Apagar</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">Apagar “${c.nome}”?</h2>
  <p class="suave">Os lançamentos dela continuam existindo, mas deixam de contar no saldo. Um backup é feito antes.</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--perigo-cheio" data-confirmar-apagar="${c.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    <button type="button" class="botao botao--vidro" data-conta="${c.id}">Voltar</button>
  </div>`;
}

// ---------- Interação ----------

const mascara = (input) => {
  const d = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
  input.value = d ? formatarNumero(parseInt(d, 10) / 100) : '';
};

/** Monta o Início em `alvo`. `irParaExtrato()` troca para o extrato (no mês de `estado`). */
export function montarInicio(alvo, dados, { irParaExtrato } = {}) {
  const raiz = document.createElement('div');
  raiz.className = 'inicio-raiz';
  alvo.replaceChildren(raiz);
  const hoje = () => new Date();
  const renderizar = () => montar(raiz, telaInicio(dados, hoje()));
  let folha = null;

  const contaComSaldo = (id) => {
    const p = projecaoMensal(dados, hoje(), { meses: 1 });
    const c = dados.contas.find((x) => x.id === id);
    return c && { ...c, saldo: p.hoje.saldos.get(id) ?? 0 };
  };
  const bruta = (id) => dados.brutos.contas.find((c) => c.id === id) || dados.contas.find((c) => c.id === id);
  const limpar = ({ _saldoInicial, _ordem, ...resto }) => resto;

  async function salvar(acao, mensagem) {
    try { await acao(); avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    }
  }

  const abrir = (conteudo, rotulo) => {
    if (folha && document.body.contains(folha.el)) { folha.trocar(conteudo); return; }
    folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
    folha.corpo.addEventListener('input', (e) => { if (e.target.matches('[data-moeda]')) mascara(e.target); });
    folha.corpo.addEventListener('change', (e) => {
      if (e.target.name !== 'cofrinho') return;
      const rot = folha.corpo.querySelector('[data-rotulo-nome]');
      const inp = folha.corpo.querySelector('[name=nome]');
      rot.textContent = e.target.checked ? 'Nome do cofrinho (igual ao do banco)' : 'Nome (opcional)';
      inp.placeholder = e.target.checked ? 'Ex.: Reserva, Viagem' : 'Usa o nome do banco';
    });
    folha.corpo.addEventListener('submit', aoEnviar);
  };

  async function aoEnviar(e) {
    e.preventDefault();
    const form = e.target;
    const botao = form.querySelector('[type=submit]');
    if (form.dataset.formConta !== undefined) {
      const id = form.dataset.formConta || null;
      const cofrinho = form.cofrinho.checked;
      const fontes = dados.brutos.contas.length ? dados.brutos.contas : dados.contas.map(limpar);
      const r = salvarConta({
        id, nome: form.nome.value, cofrinho,
        banco: form.querySelector('[name=banco]:checked')?.value || bruta(id)?.banco || 'outros',
        saldoInicial: id ? undefined : paraNumero(form.saldo?.value || '0'),
      }, fontes);
      if (r.erro) { avisar(r.erro, 'erro'); form.nome.focus(); return; }
      botao.disabled = true;
      const msg = id ? 'Salvo.' : cofrinho ? 'Cofrinho criado.' : 'Conta criada.';
      if (await salvar(() => gravarContas(dados, { docs: [limpar(r.doc)] }), msg)) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else if (form.dataset.formAtualizar) {
      const c = contaComSaldo(form.dataset.formAtualizar);
      const negativo = form.querySelector('[data-sinal]').textContent === '−';
      const novo = (negativo ? -1 : 1) * paraNumero(form.novoSaldo.value);
      const h = hoje();
      const doc = ajusteDeConta({ contaId: c.id, saldoAtual: c.saldo, novoSaldo: novo, descricao: '', oculto: true, ano: h.getFullYear(), mes: h.getMonth(), hoje: h });
      if (!doc) { avisar('O saldo já é esse.'); folha?.fechar(); return; }
      botao.disabled = true;
      if (await salvar(() => gravarMudancas(dados, { docs: [doc] }), `Saldo de ${c.nome} atualizado.`)) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    }
  }

  async function aoClicarFolha(e, fl) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.conta) abrir(detalheConta(contaComSaldo(d.conta)), 'Conta');
    else if (d.atualizar) abrir(formAtualizar(contaComSaldo(d.atualizar)), 'Atualizar saldo');
    else if (d.editar) abrir(formConta(bruta(d.editar)), 'Editar');
    else if (d.novoCofre) abrir(formConta(null, { banco: d.novoCofre, cofrinho: true }), 'Novo cofrinho');
    else if (d.apagar) {
      const erro = podeApagarConta(dados.contas);
      if (erro) { avisar(erro, 'erro'); return; }
      abrir(confirmarApagar(contaComSaldo(d.apagar)), 'Apagar');
    } else if (d.confirmarApagar) {
      b.disabled = true;
      if (await salvar(() => gravarContas(dados, { apagar: [d.confirmarApagar] }), 'Apagado.')) { fl.fechar(); renderizar(); } else b.disabled = false;
    } else if (d.verExtrato) {
      const k = Number(d.verExtrato);
      estado.ano = Math.floor(k / 12); estado.mes = k % 12;
      fl.fechar();
      irParaExtrato?.();
    } else if (b.hasAttribute('data-sinal')) b.textContent = b.textContent === '−' ? '+' : '−';
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-conta],[data-nova-conta],[data-novo-cofre],[data-mes-proj],[data-olho],[data-rolar],[data-todos-meses]');
    if (!b) return;
    const d = b.dataset;
    if (d.conta) abrir(detalheConta(contaComSaldo(d.conta)), 'Conta');
    else if (b.hasAttribute('data-nova-conta')) abrir(formConta(null), 'Nova conta');
    else if (d.novoCofre) abrir(formConta(null, { banco: d.novoCofre, cofrinho: true }), 'Novo cofrinho');
    else if (d.mesProj) {
      const p = projecaoMensal(dados, hoje(), { meses: 12 });
      abrir(detalheMes(p.meses[Number(d.mesProj)], p), 'Mês');
    } else if (b.hasAttribute('data-olho')) { alternarOcultos(); renderizar(); }
    else if (b.hasAttribute('data-todos-meses')) { todosOsMeses = true; renderizar(); }
    else if (d.rolar) document.getElementById(d.rolar)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  renderizar();
}
