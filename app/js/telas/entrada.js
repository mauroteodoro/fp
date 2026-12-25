// A apresentação de quem chega (dez/2026, pedida pelo Mauro; a referência dele é o
// Calen, com a cara do Varde): um caminho só, em que a paisagem do marco anda junto
// com os passos e o mesmo celular mostra cada parte do app. Dá para passar com o
// dedo, com os botões ou pelas setas, e quatro passos respondem ao toque. Cada passo
// diz para que serve aquela parte e, na linha `como`, onde tocar para usar.
// Aparece antes da conta, uma vez por aparelho; quem já usou o Varde não vê. Os
// números são inventados (os do Simulador saem da conta de verdade) e nada daqui toca nos dados de ninguém.
import { html, seguro, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { selo } from '../ui/selo.js';
import { logoDaEmpresa } from '../ui/logo-marca.js';
import { calcularFolha, entradaDoMes } from '../motor/holerite.js';
import { nomeMes } from '../motor/datas.js';
import { logo, logotipo, PEDRAS } from '../ui/marca.js';
import { instalado, ehIOS, faltaInstalar, instalaComToque, aoPoderInstalar } from '../ui/aparelho.js';
import { fimDaAbertura } from '../ui/abertura.js';
import { comoInstalar, tocarInstalar, instalarComAviso, dispensarInstalar } from './instalar.js';

const VISTA = 'norte:entrada';
// o que não prova que alguém já usou o app: nasce sozinho ou é de quem desenvolve
const NAO_CONTA = ['norte:tema', 'norte:tema-auto', 'norte:sw', 'norte:instalar', VISTA];

export const marcarEntradaVista = () => { try { localStorage.setItem(VISTA, '1'); } catch { /* sem armazenamento */ } };
const viu = () => { try { return !!localStorage.getItem(VISTA); } catch { return true; } };
/** Aparelho em que o Varde nunca abriu uma conta. No ícone recém-criado do iPhone a memória é outra, mas a pessoa acabou de ver a apresentação no Safari. */
const novo = (() => { // visto ao carregar: sem conta aberta, o app logo apaga o nome guardado
  if (viu() || (ehIOS() && instalado())) return false;
  try { return !Object.keys(localStorage).some((k) => k.startsWith('norte:') && !NAO_CONTA.includes(k)); } catch { return false; }
})();
export const primeiraVez = () => novo && !viu();
/** Conta criada num aparelho que nunca mostrou a apresentação (já era de alguém). */
export const faltaApresentar = () => !viu() && !(ehIOS() && instalado());

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Os centavos menores, como no app. Só recebe número. */
const grande = (v) => real(v).replace(/,(\d\d)$/, '<small>,$1</small>');
const real = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- A paisagem ----------

const SERRAS = [
  ['a', 'M0 250C120 210 190 150 300 160S470 240 560 215 720 90 830 110s170 120 270 105 150-105 250-95 160 90 250 70V500H0Z'],
  ['b', 'M0 330C90 300 170 235 290 245s160 95 280 80 170-110 290-105 170 120 300 100 170-90 260-80 110 45 180 35V500H0Z'],
  ['c', 'M0 385c130-45 220-70 350-55s200 75 340 60 240-95 390-80 210 70 320 50 140-40 200-35V500H0Z'],
];
const serra = ([id, d]) => seguro(`<svg class="ent__serra ent__serra--${id}" viewBox="0 0 1600 500" preserveAspectRatio="none"><path d="${d}"/></svg>`);
const FRENTE = seguro('<svg class="ent__serra ent__serra--frente" viewBox="0 0 1600 500" preserveAspectRatio="none"><path d="M0 60C150 28 300 22 470 46S800 98 1030 76s400-50 570-26V500H0Z"/></svg>');
const marco = () => html`<div class="ent__marco">${Object.values(PEDRAS).map((d, i) => seguro(`<svg style="--i:${i}" viewBox="0 0 680 647"><path d="${d}"/></svg>`))}</div>`;

// ---------- O que o celular mostra em cada passo ----------

const SALARIOS = [2000, 3500, 6000];
const EXTRAS = { nada: [2, {}], hora: [2, { ext50: 10 }], ferias: [2, { ferias: { ativa: true, dias: 20, inicio: 16 } }], decimo: [11, {}] };
/** O mês de quem ganha `bruto`, com hora extra, férias ou 13º: a mesma conta do Simulador, sem vale nem dependentes. */
export function doSimulador(bruto, extra = 'nada') {
  const [mes, muda] = EXTRAS[extra], ano = 2026;
  const dados = { perfil: { regime: 'CLT', cidade: 'São Paulo - SP', temVale: 'Não', dependentes: '0', horas: '220', salario: String(bruto) }, configHolerite: {}, saldoBaseMensal: {}, decimoTerceiro: {} };
  const c = calcularFolha({ ...entradaDoMes(dados, ano, mes), ...muda }, dados, ano, mes);
  return { mes, cai: c.liquido, ganhos: c.proventos, descontos: c.descontos, entradas: c.recebimentos.filter((r) => r.valor > 0).sort((x, y) => y.data - x.data || (x.tipo === 'salario') - (y.tipo === 'salario')) };
}
const DETALHE = { hora: 'Com 10 horas extras', ferias: '20 dias, com 1/3', decimo: '2ª parcela' };

// O app dentro do celular copia o de verdade (cabecalho.js, painel.js, extrato.js,
// barra-telas em main.js), com pessoa e valores inventados: mudou lá, muda aqui.
const ROSTO = seguro('<svg class="app-rosto" viewBox="0 0 40 40"><rect width="40" height="40" fill="#CFE0D6"/><path d="M11 20c-1-10 3-14 9-14s10 4 9 14l1 8H10z" fill="#4A3228"/><path d="M5 42c0-9 6-12 15-12s15 3 15 12z" fill="#2F7D5B"/><path d="M16.500 25h7v7a3.500 3.500 0 0 1-7 0z" fill="#D9A07C"/><ellipse cx="20" cy="19" rx="6.600" ry="8" fill="#E8B793"/><path d="M13 19c0-6 3-8 6-8 2 3 6 4 8 4v4c1-8-2-11-7-11s-8 3-7 11z" fill="#4A3228"/><path d="M17.300 22.300q2.700 2.300 5.400 0" fill="none" stroke="#9A5B45" stroke-width=".9" stroke-linecap="round"/></svg>');
const ABAS = [['carteira', 'banco', 'Carteira'], ['extrato', 'movimentos', 'Extrato'], ['simulador', 'dinheiro', 'Simulador'], ['analise', 'pizza', 'Análise'], ['mais', 'grade', 'Mais']];
const comoNoApp = (titulo, aba, corpo) => html`<div class="app">
  <div class="app__topo">${ROSTO}<b>Olá, Ana!</b><i>${icone('busca', 18)}</i><i>${icone('olho', 18)}</i><span><em>${icone('sol', 16)}</em><em>${icone('lua', 16)}</em></span></div>
  <h2>${titulo}</h2>${corpo}
  <div class="app__botoes"><i>${icone('mais', 22)}</i><b>${icone('microfone', 22)}Falar</b></div>
  <div class="app__abas">${ABAS.map(([id, ic, nome]) => html`<span class="${id === aba ? 'agora' : ''}">${icone(id === aba ? `${ic}Cheio` : ic, 22)}${nome}</span>`)}</div></div>`;
/** A janela que sobe por cima da Carteira, com o X, como no app. */
const janelaNoApp = (titulo, corpo) => html`${comoNoApp('Carteira', 'carteira', '')}<div class="app-janela"><header><b>${titulo}</b><i>${icone('fechar', 18)}</i></header>${corpo}</div>`;
const bancoNoApp = (id, nome, v) => html`<li>${selo(id)}<small>${nome}</small><b>R$ ${v}</b></li>`;

const FRASE = 'Geladeira 4 mil em 10 vezes no crédito';
const MESES = [['Jan', 200], ['Fev', 100], ['Mar', -100], ['Abr', 250]].map(([nome, sobra], i, l) => ({ nome, sobra, soma: l.slice(0, i + 1).reduce((s, [, v]) => s + v, 0), antes: l.slice(0, i).reduce((s, [, v]) => s + v, 0) }));
const NOMES = { Jan: 'janeiro', Fev: 'fevereiro', Mar: 'março', Abr: 'abril' };
/** O mês numa conta que se lê de cima a baixo: o que já vinha, o que o mês põe ou usa e com quanto a pessoa fica. */
const doMes = ({ nome, sobra, soma, antes }) => html`<b>${sobra < 0 ? `Em ${NOMES[nome]}, sai mais do que entra` : `Em ${NOMES[nome]}, sobra dinheiro`}</b>
  <span class="ent-soma">${antes ? html`<span><small>Já tinha</small>R$ ${antes}</span>` : ''}<span class="${sobra < 0 ? 'sai' : 'entra'}"><small>${sobra < 0 ? 'Usa' : 'Sobra'}</small>${sobra < 0 ? '−' : antes ? '+' : ''} R$ ${Math.abs(sobra)}</span><span><small>Fica com</small>= R$ ${soma}</span></span>`;

const PASSOS = [
  { id: 'oi', titulo: ['Seu dinheiro', 'com rumo'], texto: 'Veja para que serve cada parte do app. Leva um minuto.' },
  { id: 'saldo', titulo: ['Quanto dá', 'para gastar?'], texto: 'A Carteira soma os seus bancos e diz quanto você pode gastar.', como: ['grade', 'Comece em Mais, Contas'],
    tela: () => comoNoApp('Carteira', 'carteira', html`<div class="app-hoje"><small>Você tem hoje</small><strong>R$ <span data-conta="6710.30">6.710<small>,30</small></span></strong>
      <div><span><small>Livre</small><b>R$ 4.010,30</b></span><span><small>Guardado</small><b>R$ 2.700,00</b></span>${icone('seta', 16)}</div></div>
      <ul class="app-bancos">${bancoNoApp('itau', 'Itaú', '2.830,30')}${bancoNoApp('nubank', 'Nubank', '1.180,00')}${bancoNoApp('mp', 'Mercado Pago', '2.700,00')}${bancoNoApp('inter', 'Inter', '0,00')}</ul>`),
    solto: () => html`<div class="ent-cartao ent-gastar"><i>${icone('pagar', 20)}</i><span><small>Pode gastar</small><b>R$ 640,00</b></span></div>` },
  { id: 'voz', titulo: ['Falou,', 'anotou'], texto: 'Comprou, pagou ou recebeu? Diga em voz alta e o Varde preenche para você.', como: ['microfone', 'Na Carteira, toque em Falar'],
    tela: () => janelaNoApp('Novo gasto', html`<div class="ent-voz"><p data-frase><span class="ent-voz__dica">Toque e fale o que você comprou</span></p>
      <div class="ent-voz__onda" aria-hidden="true">${Array.from({ length: 17 }, (_, i) => html`<i style="--i:${i};--h:${(0.35 + 0.65 * Math.abs(Math.sin(i * 1.7))).toFixed(2)}"></i>`)}</div></div>`),
    solto: () => html`<button type="button" class="ent-mic" data-falar-demo aria-label="Ouvir um exemplo">${icone('microfone', 30)}</button>
      <dl class="ent-cartao ent-recibo">${[['Descrição', 'Geladeira'], ['Valor', 'R$ 4.000,00'], ['Pagamento', '10x de R$ 400,00'], ['Categoria', 'Casa'], ['Subcategoria', 'Eletrodomésticos']].map(([t, v], i) => html`<div style="--i:${i}"><dt>${t}</dt><dd>${v}</dd></div>`)}</dl>` },
  { id: 'banco', titulo: ['O banco avisou?', 'É só confirmar'], texto: 'A compra chega preenchida. O Varde não pede a senha do banco.', como: ['sino', 'Ligue em Configurações'],
    tela: () => html`<div class="ent-trava"><small>sexta-feira, 13 de março</small><strong>9:41</strong></div>
      <div class="ent-extrato">${comoNoApp('Extrato', 'extrato', html`<ul class="app-extrato">${[[logoDaEmpresa('ifood'), 'iFood', 'Alimentação · Nubank', '−R$ 32,90', 'Pago', 'ent-nova'], [logoDaEmpresa('uber'), 'Uber', 'Transporte · Nubank', '−R$ 18,40', 'Pago', ''], [icone('entrada', 18), 'Salário', 'Itaú', '+R$ 2.663,32', 'Recebido', 'entrou']]
        .map(([marca, nome, onde, v, estado, classe]) => html`<li class="${classe}"><i>${marca}<small><b>13</b> sex</small></i><span><b>${nome}</b><small>${onde}</small></span><span><b>${v}</b><em>${icone('check', 12)}${estado}</em></span></li>`)}</ul>`)}</div>`,
    solto: () => html`<div class="ent-cartao ent-aviso">${selo('nubank')}<span><b>Compra de R$ 32,90</b><small>iFood, no débito</small></span>
      <button type="button" class="botao botao--p" data-lancar-demo><span class="rot">Lançar</span></button></div>` },
  { id: 'salario', titulo: ['Quanto cai', 'na conta?'], texto: 'Hora extra, férias, 13º e descontos: ele calcula tudo e já põe no seu Extrato.', como: ['dinheiro', 'Abra a aba Simulador'],
    tela: () => comoNoApp('Simulador', 'simulador', html`<div class="app-recebe"><small data-cai-mes></small><strong data-cai></strong><p data-cai-conta></p></div><ul class="app-datas" data-cai-dias></ul>`),
    solto: () => html`<div class="ent-cartao ent-salario"><p>Toque e veja a conta mudar</p><div>${SALARIOS.map((v) => html`<button type="button" data-salario="${v}" aria-pressed="false">${v.toLocaleString('pt-BR')}</button>`)}</div>
      <div>${[['hora', 'Hora extra'], ['ferias', 'Férias'], ['decimo', '13º']].map(([id, nome]) => html`<button type="button" data-extra="${id}" aria-pressed="false">${nome}</button>`)}</div><small>Exemplo CLT. Também tem para PJ.</small></div>` },
  { id: 'meses', titulo: ['Veja os próximos', 'meses hoje'], texto: 'O Varde mostra quanto deve sobrar em cada mês e avisa cedo se algum for apertar, para você se organizar antes.', como: ['calendario', 'Na Carteira: Próximos meses'],
    tela: () => janelaNoApp('Próximos meses', html`<ul class="app-meses">${MESES.map((m, i) => { const nome = NOMES[m.nome]; return html`<li data-linha-mes="${i}"><b>${nome.charAt(0).toUpperCase() + nome.slice(1)}</b><b>R$ ${real(m.soma)}</b><small>${m.sobra < 0 ? `Gasta R$ ${-m.sobra} a mais do que entra` : `Sobra R$ ${m.sobra} no mês`}</small></li>`; })}</ul>`),
    solto: () => html`<div class="ent-cartao ent-meses"><p data-mes-diz aria-live="polite"></p>
      <div>${MESES.map((m, i) => html`<button type="button" data-mes="${i}" aria-pressed="false" aria-label="${NOMES[m.nome]}"><i class="${m.sobra < 0 ? 'falta' : ''}" style="--v:${Math.abs(m.sobra) / 250}"></i><span>${m.nome}</span></button>`)}</div></div>` },
];
const INSTALAR = { id: 'instalar', titulo: ['Deixe o Varde', 'à mão'], texto: 'Na tela inicial ele abre com um toque, em tela cheia, como os outros apps.' };

// ---------- A tela ----------

let aberta = null;
/** `aoCriar` e `aoEntrar`: para onde os botões do fim levam. `rever`: quem já tem conta só fecha. */
export function abrirEntrada({ aoCriar, aoEntrar, rever = false } = {}) {
  if (aberta) return;
  const passos = [...PASSOS, ...(faltaInstalar() ? [INSTALAR] : [])];
  const el = document.createElement('div');
  el.className = 'entrada';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Conheça o Varde');
  const comTela = passos.filter((p) => p.tela);
  montar(el, html`
    <div class="ent__cena" aria-hidden="true"><i class="ent__sol"></i>${SERRAS.map(serra)}</div>
    <div class="ent__palco"><div class="ent__fone" aria-hidden="true"><div class="ent__vidro">${comTela.map((p) => html`<div class="ent__tela" data-tela="${p.id}">${p.tela()}</div>`)}</div></div></div>
    <div class="ent__chao" aria-hidden="true">${FRENTE}${marco()}</div>
    <div class="ent__soltos">${comTela.map((p) => html`<div class="ent__solto" data-solto="${p.id}" inert>${p.solto()}</div>`)}</div>
    <div class="ent__topo"><button type="button" class="ent__voltar" data-ent-voltar aria-label="Voltar" hidden>${icone('voltar', 22)}</button>
      <div class="ent__trilho" role="img">${passos.map(() => html`<i></i>`)}</div>
      <button type="button" class="ent__pular" data-ent-pular>${rever ? 'Fechar' : 'Pular'}</button></div>
    <div class="ent__marca">${logotipo(38)}</div>
    <div class="ent__falas">${passos.map((p, i) => html`<section class="ent__fala" data-fala="${i}" inert aria-hidden="true"><h1 tabindex="-1"><span>${p.titulo[0]}</span> <span class="ent__pedra">${p.titulo[1]}</span></h1><p>${p.texto}</p>${p.como ? html`<p class="ent__como">${icone(p.como[0], 18)}<span>${p.como[1]}</span></p>` : ''}</section>`)}</div>
    ${passos.includes(INSTALAR) ? html`<div class="ent__instalar" inert><span class="inst__app" aria-hidden="true">${logo(34)}</span><div data-instalar-como></div></div>` : ''}
    <div class="ent__acoes"><button type="button" class="botao ent__seguir" data-ent-seguir><span class="rot"></span></button>
      <button type="button" class="ent__outro" data-ent-outro></button></div>`);

  let n = 0, vez = 0, andando = false;
  const tempos = new Set();
  const depois = (ms, fn) => { const minha = vez, t = setTimeout(() => { tempos.delete(t); if (minha === vez && el.isConnected) fn(); }, calmo() ? 0 : ms); tempos.add(t); };
  const q = (s) => el.querySelector(s);

  // ---------- Cada cena ----------
  const contar = (alvo) => {
    const fim = Number(alvo.dataset.conta), minha = vez, comeco = performance.now();
    if (calmo()) return;
    const andar = (agora) => {
      if (minha !== vez) { alvo.innerHTML = grande(fim); return; }
      const t = Math.min(1, (agora - comeco) / 1100);
      alvo.innerHTML = grande(fim * (1 - (1 - t) ** 4));
      if (t < 1) requestAnimationFrame(andar);
    };
    requestAnimationFrame(andar);
  };
  const falar = () => {
    const frase = q('[data-frase]'), palavras = FRASE.split(' ');
    vez += 1; // um toque recomeça a cena
    el.classList.remove('ent--anotou');
    el.classList.add('ent--fala');
    montar(frase, html`${palavras.map((p) => html`<span>${p} </span>`)}`);
    [...frase.children].forEach((s, i) => depois(250 + i * 190, () => s.classList.add('dita')));
    depois(250 + palavras.length * 190 + 250, () => { el.classList.remove('ent--fala'); el.classList.add('ent--anotou'); });
  };
  const verMes = (i) => {
    montar(q('[data-mes-diz]'), doMes(MESES[i]));
    el.querySelectorAll('[data-mes]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    el.querySelectorAll('[data-linha-mes]').forEach((l, k) => l.classList.toggle('agora', k === i));
  };
  let salario = SALARIOS[0], extra = 'nada';
  const verSalario = (v, e = extra) => {
    salario = v; extra = e;
    const c = doSimulador(v, e);
    q('[data-cai-mes]').textContent = `Você recebe em ${nomeMes(c.mes)}`;
    q('[data-cai]').innerHTML = `R$ ${grande(c.cai)}`;
    montar(q('[data-cai-conta]'), html`<span>Ganhos <b class="entra">R$ ${real(c.ganhos)}</b></span><span>Descontos <b class="sai">R$ ${real(c.descontos)}</b></span>`);
    montar(q('[data-cai-dias]'), html`${c.entradas.map((r) => html`<li><i><b>${r.data.getDate()}</b>${nomeMes(r.data.getMonth()).slice(0, 3)}</i><span><b>${r.nome}</b><small>${r.tipo === 'salario' ? (e === 'hora' ? DETALHE.hora : 'Já com os descontos') : DETALHE[r.tipo]}</small></span><b class="entra">R$ ${real(r.valor)}</b></li>`)}`);
    el.querySelectorAll('[data-salario]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.salario) === v)));
    el.querySelectorAll('[data-extra]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.extra === e)));
  };
  const AO_CHEGAR = {
    saldo: () => contar(q('[data-conta]')),
    voz: () => { montar(q('[data-frase]'), html`<span class="ent-voz__dica">Toque e fale o que você comprou</span>`); depois(2200, falar); },
    salario: () => { verSalario(SALARIOS[0], 'nada'); depois(1500, () => verSalario(SALARIOS[1])); depois(3000, () => verSalario(SALARIOS[1], 'hora')); depois(4700, () => verSalario(SALARIOS[1], 'ferias')); },
    meses: () => { verMes(0); depois(1500, () => verMes(1)); depois(3200, () => verMes(2)); depois(6400, () => verMes(3)); },
    instalar: () => mostrarInstalar(),
  };

  // ---------- Passos ----------
  const ultimo = () => n === passos.length - 1;
  let pararFilme = () => {};
  function mostrarInstalar() {
    pararFilme();
    const area = q('[data-instalar-como]');
    if (!area) return;
    montar(area, instalaComToque() ? html`<p class="ent__umtoque">Aqui é só um toque. Depois, abra o Varde pelo ícone.</p>` : comoInstalar());
    area.parentElement.classList.toggle('ent__instalar--filme', !!area.querySelector('.inst__filme'));
    if (passos[n] === INSTALAR) pararFilme = tocarInstalar(area);
    if (passos[n] === INSTALAR) rotular();
  }
  function rotular() {
    const comToque = passos[n] === INSTALAR && instalaComToque();
    q('[data-ent-seguir] .rot').textContent = n === 0 ? 'Conhecer o Varde' : comToque ? 'Instalar o Varde' : !ultimo() ? 'Continuar' : rever ? 'Concluir' : 'Criar minha conta';
    const outro = q('[data-ent-outro]');
    outro.textContent = rever ? '' : comToque ? 'Continuar sem instalar' : n === 0 || ultimo() ? 'Já tenho conta' : '';
    outro.hidden = !outro.textContent;
  }
  function ir(para, { foco = true } = {}) {
    if (para < 0 || para >= passos.length) return;
    vez += 1;
    tempos.forEach(clearTimeout); tempos.clear();
    pararFilme();
    n = para;
    const p = passos[n];
    el.dataset.passo = p.id;
    el.style.setProperty('--n', n);
    el.classList.remove('ent--fala', 'ent--anotou', 'ent--lancou');
    el.querySelectorAll('.ent__fala').forEach((f, i) => { f.inert = i !== n; f.toggleAttribute('aria-hidden', false); if (i !== n) f.setAttribute('aria-hidden', 'true'); f.dataset.lugar = i < n ? 'foi' : i > n ? 'vem' : 'agora'; });
    comTela.forEach((x) => {
      const lugar = passos.indexOf(x) < n ? 'foi' : x === p ? 'agora' : 'vem';
      q(`[data-tela=${x.id}]`).dataset.lugar = lugar;
      const s = q(`[data-solto=${x.id}]`); s.dataset.lugar = lugar; s.inert = x !== p;
    });
    const inst = q('.ent__instalar');
    if (inst) inst.inert = p !== INSTALAR;
    el.querySelectorAll('.ent__trilho i').forEach((i, k) => i.classList.toggle('feito', k <= n));
    q('.ent__trilho').setAttribute('aria-label', `Passo ${n + 1} de ${passos.length}`);
    q('[data-ent-voltar]').hidden = n === 0;
    const lancar = q('[data-lancar-demo]');
    lancar.disabled = false; lancar.querySelector('.rot').textContent = 'Lançar';
    rotular();
    AO_CHEGAR[p.id]?.();
    if (foco) q(`[data-fala="${n}"] h1`).focus({ preventScroll: true });
  }

  function fechar(fim) {
    if (andando) return;
    andando = true;
    vez += 1;
    marcarEntradaVista();
    pararInstalar(); pararFilme();
    document.removeEventListener('keydown', tecla, true);
    document.documentElement.classList.remove('com-guia');
    aberta = null;
    fim?.();
    el.classList.add('entrada--sai');
    setTimeout(() => el.remove(), calmo() ? 0 : 420);
  }

  const tecla = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(rever ? null : aoCriar); }
    else if (e.key === 'ArrowRight') ir(n + 1);
    else if (e.key === 'ArrowLeft') ir(n - 1);
    else if (e.key === 'Tab') {
      const nele = [...el.querySelectorAll('button:not([hidden])')].filter((x) => !x.closest('[inert]'));
      const ponta = e.shiftKey ? nele[0] : nele.at(-1);
      if (document.activeElement === ponta || !el.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? nele.at(-1) : nele[0]).focus(); }
    }
  };
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ent-seguir')) {
      if (passos[n] === INSTALAR && instalaComToque()) { if (await instalarComAviso()) { dispensarInstalar(true); fechar(aoCriar); } else mostrarInstalar(); } else if (ultimo()) fechar(aoCriar); else ir(n + 1);
    } else if (b.hasAttribute('data-ent-voltar')) ir(n - 1);
    else if (b.hasAttribute('data-ent-pular')) fechar(rever ? null : aoCriar);
    else if (b.hasAttribute('data-ent-outro')) fechar(passos[n] === INSTALAR && instalaComToque() ? aoCriar : aoEntrar);
    else if (b.hasAttribute('data-falar-demo')) falar();
    else if (b.hasAttribute('data-lancar-demo')) { el.classList.add('ent--lancou'); b.querySelector('.rot').textContent = 'Lançado'; b.disabled = true; }
    else if (b.dataset.salario) { vez += 1; verSalario(Number(b.dataset.salario)); }
    else if (b.dataset.extra) { vez += 1; verSalario(salario, extra === b.dataset.extra ? 'nada' : b.dataset.extra); }
    else if (b.dataset.mes) { vez += 1; verMes(Number(b.dataset.mes)); }
  });

  // passar com o dedo: a paisagem e a fala andam junto, e soltar decide
  let g = null;
  el.addEventListener('touchstart', (e) => {
    const { clientX: x, clientY: y } = e.touches[0];
    g = e.touches.length === 1 && (instalado() || (x > 20 && x < innerWidth - 20)) ? { x, y, t: e.timeStamp, dx: 0, anda: false } : null;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.anda) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 10) return;
      g.anda = true;
      el.classList.add('ent--dedo');
    }
    if (e.cancelable) e.preventDefault();
    const tem = passos[n + (dx < 0 ? 1 : -1)];
    g.dx = dx * (tem ? 1 : 0.2);
    el.style.setProperty('--n', n - (g.dx / innerWidth) * 0.8);
    el.style.setProperty('--dx', `${g.dx * 0.5}px`);
  }, { passive: false });
  const soltar = (e) => {
    const f = g;
    g = null;
    if (!f?.anda) return;
    el.classList.remove('ent--dedo');
    el.style.setProperty('--dx', '0px');
    const longe = Math.abs(f.dx) > innerWidth * 0.22, veloz = Math.abs(f.dx) > 30 && Math.abs(f.dx) / Math.max(1, e.timeStamp - f.t) > 0.4;
    const para = n + (f.dx < 0 ? 1 : -1);
    if (e.type === 'touchend' && (longe || veloz) && passos[para]) ir(para); else el.style.setProperty('--n', n);
  };
  el.addEventListener('touchend', soltar);
  el.addEventListener('touchcancel', soltar);

  const pararInstalar = aoPoderInstalar(mostrarInstalar);
  document.addEventListener('keydown', tecla, true);
  document.documentElement.classList.add('com-guia');
  ir(0, { foco: false });
  mostrarInstalar();
  document.body.append(el);
  aberta = el;
  // com a cena da abertura, a palavra "Varde" pousa no alto; só então o marco se ergue
  fimDaAbertura().then(() => requestAnimationFrame(() => el.classList.add('ent--viva')));
}
