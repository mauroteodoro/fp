// Metas: juntar um valor até um mês, com o que já foi separado de cada conta, e a
// reserva pessoal (quanto separar por mês para si). As duas saem do "pode gastar"
// do Início. Contas em motor/metas.js e motor/projecao.js.
import { contar } from '../dados/uso.js';
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { mascara } from '../ui/campos.js';
import { selo, bancoValido } from '../ui/selo.js';
import { projecaoMensal, avaliarMetas } from '../motor/projecao.js';
import { salvarMeta, apagarMeta, salvarReserva, mesDoNome } from '../motor/metas.js';
import { tipoDaConta, TIPOS_CONTA } from '../motor/contas.js';
import { paraNumero, formatarNumero, formatarMoeda } from '../motor/dinheiro.js';
import { nomeMes } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';

const prazoMeta = (m) => {
  const quando = `${nomeMes(m.mesAlvo)}${m.ano !== new Date().getFullYear() ? ` de ${m.ano}` : ''}`;
  if (m.vencida) return `Era para ${quando}`;
  if (m.alvoIdx === 0) return `Até ${quando} (este mês)`;
  return `Até ${quando} · ${m.alvoIdx} ${m.alvoIdx === 1 ? 'mês' : 'meses'}`;
};

function situacaoMeta(m) {
  if (m.falta <= 0.005) return html`<span class="entra">Meta alcançada</span>`;
  if (m.chega) return html`<span class="entra">As sobras até lá cobrem</span> · guarde ${valor(m.porMes)}${m.alvoIdx > 1 ? ' por mês' : ''}`;
  return html`<span class="sai">Projeção para ${nomeMes(m.mesAlvo)}: ficam faltando ${valor(m.deficit)}</span>`;
}


export function telaMetas(dados, hoje = new Date()) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  const guardado = p.metas.reduce((s, m) => s + m.guardado, 0);
  const falta = p.metas.reduce((s, m) => s + m.falta, 0);
  return html`
  <section class="extrato metas">
    <header class="extrato__topo"><h1 class="extrato__titulo">Metas</h1>
      <button type="button" class="ini-mais" data-nova-meta>${icone('mais', 16)}<span class="rot">Nova meta</span></button></header>
    ${p.metas.length ? html`
    <div class="ext-saldo">
      <div class="ext-saldo__topo"><span>Separado para suas metas</span></div>
      <div class="ext-saldo__valor">${valorGrande(guardado)}</div>
      ${p.metas.length > 1 ? html`<p class="suave pequeno">${falta > 0.005 ? html`Faltam ${valor(falta)} somando todas` : 'Tudo alcançado'}</p>` : ''}
    </div>
    <ul class="ini-lista">
      ${p.metas.map((m) => html`
      <li>
        <button type="button" class="ini-meta" data-meta="${m.id}">
          <span class="ini-meta__topo"><b>${m.nome}</b><span>${valor(m.guardado)} <small>de ${valor(m.valor)}</small></span></span>
          <span class="ini-meta__barra" aria-hidden="true"><i style="width:${m.pct.toFixed(1)}%"></i></span>
          <span class="ini-meta__info"><span>${prazoMeta(m)}</span>${m.falta > 0.005 ? html`<span>Falta juntar ${valor(m.falta)}</span>` : ''}</span>
          <span class="ini-meta__situacao">${situacaoMeta(m)}</span>
          ${m.excedente > 0.005 ? html`<span class="ini-meta__alerta">${icone('alerta', 14)}<span class="rot">${valor(m.excedente)} separados não estão mais nas contas</span></span>` : ''}
        </button>
      </li>`)}
    </ul>` : html`<div class="sal-comece"><h2>Guarde para algo que importa</h2>
      <p class="suave">Diga quanto precisa e até quando. O Vard mostra se as sobras dos meses cobrem e tira a meta do que você pode gastar.</p>
      <button type="button" class="botao botao--branco" data-nova-meta><span class="rot">Criar uma meta</span></button></div>`}
    <section class="ini-secao">
      <header class="ini-secao__topo"><h2>Reserva pessoal</h2></header>
      <button type="button" class="ini-conta ini-reserva" data-reserva>
        <span class="selo selo--icone">${icone('dinheiro', 18)}</span>
        <span class="ini-conta__texto"><b>Para o dia a dia</b><small>${p.reserva > 0 ? 'Separado todo mês para você' : 'Quanto separar por mês para você'}</small></span>
        <span class="ini-conta__valor">${p.reserva > 0 ? html`${valor(p.reserva)}<small class="ini-por-mes">/mês</small>` : html`<span class="ini-definir">Definir</span>`}</span>
      </button>
    </section>
  </section>`;
}

// ---------- Folhas ----------

/** Quanto cada conta ainda pode separar para a meta `idMeta` (saldo menos o que as outras metas já separaram). */
function livreParaMeta(dados, p, idMeta) {
  const outras = (dados.metas || []).filter((m) => m.id !== idMeta);
  const { comprometido } = avaliarMetas(outras, dados.contas, p.hoje.saldos);
  return new Map(dados.contas.map((c) => [c.id, Math.max(0, (p.hoje.saldos.get(c.id) ?? 0) - (comprometido.get(c.id) ?? 0))]));
}

function formMeta(m, dados, p, hoje) {
  const mesPadrao = (() => { const d = new Date(hoje.getFullYear(), hoje.getMonth() + 3, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; })();
  const minimo = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  const livre = livreParaMeta(dados, p, m?.id);
  const atual = new Map();
  const avaliada = m ? p.metas.find((x) => x.id === m.id) : null;
  for (const x of avaliada?.partes || []) atual.set(x.contaId, (atual.get(x.contaId) || 0) + x.valor);
  const contas = dados.contas.filter((c) => (livre.get(c.id) || 0) > 0.005 || atual.has(c.id));
  const antigo = !m?.separacoes?.length && !m?.contaId ? paraNumero(m?.guardado) : 0;
  return html`
  <form class="form-lanc" data-form-meta="${m?.id || ''}" novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">${m ? 'Editar meta' : 'Nova meta'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <label class="campo"><span>Para quê</span><input name="nome" value="${m?.nome || ''}" placeholder="Ex.: Viagem" autocomplete="off"></label>
    <label class="campo"><span>Quanto precisa juntar</span><div class="valor-campo valor-campo--p"><span>R$</span><input name="valor" inputmode="numeric" data-moeda value="${m ? formatarNumero(paraNumero(m.valor)) : ''}" placeholder="0,00"></div></label>
    <label class="campo"><span>Até quando</span><input type="month" name="mes" value="${m?.mes || mesPadrao}" min="${minimo}"></label>
    <p class="suave pequeno" data-mes-do-nome role="status" hidden></p>
    <div class="campo"><span>Quanto já tem: separe do saldo das suas contas</span>
      <ul class="ini-separar">${contas.map((c) => html`
        <li>
          ${selo(bancoValido(c))}
          <span class="ini-conta__texto"><b>${c.nome}</b><small>${TIPOS_CONTA[tipoDaConta(c)]} · pode separar ${valor(livre.get(c.id) || 0)}</small></span>
          <span class="ini-separar__campo"><span>R$</span><input data-separar="${c.id}" data-max="${livre.get(c.id) || 0}" data-nome="${c.nome}" inputmode="numeric" data-moeda value="${atual.get(c.id) ? formatarNumero(Math.min(atual.get(c.id), livre.get(c.id) || 0)) : ''}" placeholder="0,00" aria-label="Separar de ${c.nome}, até ${formatarMoeda(livre.get(c.id) || 0)}" aria-describedby="sep-${c.id}"></span>
          <small class="ini-separar__erro" id="sep-${c.id}" role="status" hidden></small>
        </li>`)}
      </ul>
      ${antigo > 0 ? html`<p class="ini-aviso">Antes você informou ${valor(antigo)} sem dizer de qual conta. Separe acima de quais contas vem esse dinheiro: ao salvar, só vale o que estiver nas contas.</p>` : ''}
    </div>
    <p class="ini-separar__total" data-total-separado></p>
    <p class="dica suave pequeno">O que você separar fica comprometido com a meta: sai do livre da conta e do “pode gastar”. O que faltar juntar sai das sobras dos meses até o prazo.</p>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">${m ? 'Salvar meta' : 'Criar meta'}</button></div>
  </form>`;
}

function detalheMeta(m, p) {
  const quando = `${nomeMes(m.mesAlvo)} de ${m.ano}`;
  const explica = m.falta <= 0.005
    ? html`Você já tem o valor da meta. Ele fica separado e não entra no “pode gastar”.`
    : m.chega
      ? html`Faltam ${valor(m.falta)} em ${m.alvoIdx || 'menos de 1'} ${m.alvoIdx === 1 ? 'mês' : 'meses'}. Com as receitas e despesas lançadas até ${quando}, as sobras cobrem: guardando ${valor(m.porMes)}${m.alvoIdx > 1 ? ' por mês' : ''} você chega lá, e ${nomeMes(m.mesAlvo)} ainda termina com ${valor(m.folgaNoMes)}.`
      : html`Falta juntar ${valor(m.falta)} até ${quando}. Pela projeção, com o que está lançado, as sobras não cobrem tudo: ficariam faltando ${valor(m.deficit)}. Dá para entrar mais dinheiro, cortar gastos ou mudar o prazo.`;
  return html`
  <header class="folha__topo"><span class="etiqueta ${m.falta <= 0.005 || m.chega ? 'etiqueta--ok' : 'etiqueta--perigo'}">${m.falta <= 0.005 ? 'Alcançada' : m.chega ? 'No caminho' : 'Não fecha'}</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
  <h2 class="folha__titulo">${m.nome}</h2>
  <p class="suave pequeno">Falta juntar</p>
  <div class="folha__valor">${valorGrande(m.falta)}</div>
  <span class="ini-meta__barra ini-meta__barra--g" aria-hidden="true"><i style="width:${m.pct.toFixed(1)}%"></i></span>
  <p class="ini-explica">${explica}</p>
  <dl class="ini-conta-mes">
    <div><dt>Meta</dt><dd>${valor(m.valor)}</dd></div>
    <div><dt>Já tem</dt><dd>${valor(m.guardado)}</dd></div>
    <div><dt>Prazo</dt><dd>${prazoMeta(m)}</dd></div>
    ${m.partes.filter((x) => x.valor > 0).map((x) => html`<div class="ini-conta-mes__sub"><dt>Separado de ${x.conta.nome}</dt><dd>${valor(x.valor)}</dd></div>`)}
    ${m.avulso > 0 ? html`<div class="ini-conta-mes__sub"><dt>Separado (sem conta)</dt><dd>${valor(m.avulso)}</dd></div>` : ''}
    ${m.excedente > 0.005 ? html`<div class="ini-conta-mes__alerta"><dt>Não está mais nas contas</dt><dd>${valor(m.excedente)}</dd></div>` : ''}
    ${m.falta > 0.005 ? html`<div><dt>Guardar por mês</dt><dd>${valor(m.porMes)}</dd></div>` : ''}
  </dl>
  <div class="folha__acoes">
    <div class="acoes-linha">
      <button type="button" class="botao botao--vidro" data-editar-meta="${m.id}">${icone('editar', 18)}<span class="rot">Editar</span></button>
      <button type="button" class="botao botao--vidro botao--perigo" data-apagar-meta="${m.id}">${icone('lixeira', 18)}<span class="rot">Apagar</span></button>
    </div>
  </div>`;
}

function formReserva(valorAtual) {
  return html`
  <form class="form-lanc" data-form-reserva novalidate>
    <header class="folha__topo"><span class="etiqueta etiqueta--neutro">Reserva pessoal</span><button type="button" class="botao-ic botao-ic--p" data-fechar aria-label="Fechar">${icone('fechar', 18)}</button></header>
    <h2 class="folha__titulo">Quanto separar por mês para você?</h2>
    <p class="suave">Não é uma conta a pagar: é o mínimo para viver o mês (lanche, combustível, um churrasco). Pode gastar mais ou menos; o valor só fica separado e sai do “pode gastar” de cada mês.</p>
    <div class="valor-campo"><span>R$</span><input name="valor" inputmode="numeric" data-moeda value="${valorAtual > 0 ? formatarNumero(valorAtual) : ''}" placeholder="0,00"></div>
    <p class="dica suave pequeno">Se você lançou isso como uma despesa fixa, apague a despesa para não contar duas vezes. Deixe vazio para desligar.</p>
    <div class="folha__acoes"><button type="submit" class="botao botao--branco">Salvar</button></div>
  </form>`;
}

// ---------- Interação ----------

/** Não deixa digitar mais do que a conta tem livre: corta no máximo e explica embaixo. */
function limitarSeparacao(input) {
  const max = Number(input.dataset.max) || 0;
  const msg = input.closest('li').querySelector('.ini-separar__erro');
  const passou = paraNumero(input.value || '0') > max + 0.005;
  if (passou) input.value = max > 0 ? formatarNumero(max) : '';
  msg.hidden = !passou;
  msg.textContent = passou ? `${input.dataset.nome} só tem ${formatarMoeda(max)} livre para separar.` : '';
}

/** O nome já diz o mês ("viagem em dezembro"): o prazo acompanha até a pessoa escolher outro; depois, só avisa se não baterem. */
function conferirMes(form, escolheu) {
  const campo = form.elements.mes, aviso = form.querySelector('[data-mes-do-nome]');
  if (escolheu) campo.dataset.escolhido = '1';
  const dito = mesDoNome(form.elements.nome.value);
  const escrito = (m) => { const [a, mes] = m.split('-').map(Number); return `${nomeMes(mes - 1).toLowerCase()} de ${a}`; };
  if (dito && !campo.dataset.escolhido) campo.value = dito;
  aviso.hidden = !dito || (campo.dataset.escolhido && campo.value === dito);
  aviso.textContent = aviso.hidden ? '' : campo.value === dito ? `Prazo tirado do nome: ${escrito(dito)}. Mude se for outro.` : `O nome fala em ${escrito(dito)}, mas o prazo está em ${campo.value ? escrito(campo.value) : 'branco'}.`;
}

/** Mostra quanto a meta já tem com o que foi digitado em cada conta. */
function totalSeparado(corpo) {
  const alvo = corpo.querySelector('[data-total-separado]');
  if (!alvo) return;
  const soma = [...corpo.querySelectorAll('[data-separar]')].reduce((s, i) => s + paraNumero(i.value || '0'), 0);
  const meta = paraNumero(corpo.querySelector('[name=valor]')?.value || '0');
  montar(alvo, html`Já tem ${valor(soma)}${meta > 0 ? html` · falta ${valor(Math.max(0, meta - soma))}` : ''}`);
}

export function montarMetas(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const hoje = () => new Date();
  const proj = () => projecaoMensal(dados, hoje(), { meses: 12 });
  const renderizar = () => montar(raiz, telaMetas(dados, hoje()));
  let folha = null;

  async function salvar(acao, mensagem) {
    try { await acao(); avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    }
  }

  const abrir = (conteudo, rotulo) => {
    if (folha && document.body.contains(folha.el)) folha.avancar(conteudo);
    else {
      folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => { folha = null; } });
      folha.corpo.addEventListener('input', (e) => {
        if (e.target.matches('[data-moeda]')) mascara(e.target);
        if (e.target.matches('[data-separar]')) limitarSeparacao(e.target);
        if (e.target.matches('[data-separar], [name=valor]')) totalSeparado(folha.corpo);
        if (e.target.matches('[data-form-meta] [name=nome], [data-form-meta] [name=mes]')) conferirMes(e.target.form, e.target.name === 'mes');
      });
      folha.corpo.addEventListener('submit', aoEnviar);
    }
    totalSeparado(folha.corpo);
    const meta = folha.corpo.querySelector('[data-form-meta]');
    if (meta?.dataset.formMeta) conferirMes(meta, true);
  };

  async function aoEnviar(e) {
    e.preventDefault();
    const form = e.target;
    const botao = form.querySelector('[type=submit]');
    if (form.dataset.formMeta !== undefined) {
      const id = form.dataset.formMeta || null;
      const campos = [...form.querySelectorAll('[data-separar]')];
      const demais = campos.find((i) => paraNumero(i.value || '0') > Number(i.dataset.max) + 0.005);
      if (demais) {
        const c = dados.contas.find((x) => x.id === demais.dataset.separar);
        avisar(`${c?.nome || 'Essa conta'} só tem ${formatarMoeda(Number(demais.dataset.max))} para separar.`, 'erro');
        demais.focus(); return;
      }
      const separacoes = campos.map((i) => ({ contaId: i.dataset.separar, valor: paraNumero(i.value || '0') }));
      // O limite vem da conta de agora (não do que a tela mostrou): o saldo pode ter mudado.
      const limites = livreParaMeta(dados, proj(), id);
      const nomes = new Map(dados.contas.map((c) => [c.id, c.nome]));
      const r = salvarMeta({ id, nome: form.nome.value, valor: paraNumero(form.valor.value), mes: form.mes.value, separacoes }, dados.metas || [], { limites, nomes });
      if (r.erro) { avisar(r.erro, 'erro'); if (r.contaId) form.querySelector(`[data-separar="${r.contaId}"]`)?.focus(); return; }
      botao.disabled = true;
      if (await salvar(() => gravarRaiz(dados, { metas: r.metas }), id ? 'Meta salva.' : 'Meta criada.')) { if (!id) contar('criar.meta'); folha?.fechar(); renderizar(); } else botao.disabled = false;
    } else if (form.hasAttribute('data-form-reserva')) {
      botao.disabled = true;
      const r = salvarReserva(paraNumero(form.valor.value || '0'));
      if (await salvar(() => gravarRaiz(dados, { reservaPessoal: r }), r.valor ? 'Reserva pessoal salva.' : 'Reserva pessoal desligada.')) { folha?.fechar(); renderizar(); } else botao.disabled = false;
    }
  }

  async function aoClicarFolha(e, fl) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.editarMeta) abrir(formMeta((dados.metas || []).find((m) => m.id === b.dataset.editarMeta), dados, proj(), hoje()), 'Editar meta');
    else if (b.dataset.apagarMeta) {
      b.disabled = true;
      if (await salvar(() => gravarRaiz(dados, { metas: apagarMeta(b.dataset.apagarMeta, dados.metas || []) }), 'Meta apagada.')) { fl.fechar(); renderizar(); } else b.disabled = false;
    }
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.meta) { const p = proj(); abrir(detalheMeta(p.metas.find((m) => m.id === b.dataset.meta), p), 'Meta'); }
    else if (b.hasAttribute('data-nova-meta')) abrir(formMeta(null, dados, proj(), hoje()), 'Nova meta');
    else if (b.hasAttribute('data-reserva')) abrir(formReserva(paraNumero(dados.reservaPessoal?.valor)), 'Reserva pessoal');
  });
  renderizar();
}
