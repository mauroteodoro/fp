// Conquistas (em "Mais"): o nível, de onde veio cada ponto, os próximos desafios,
// as medalhas e a escada de níveis. Tudo calculado na hora (motor/conquistas.js).
import { html, montar, seguro } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { dobra } from '../ui/dobra.js';
import { medalha, medalhaDaConquista, virarMedalha } from '../ui/medalha.js';
import { progresso, proximosDesafios, nomeDoNivel, inicioDoNivel } from '../motor/conquistas.js';
import { listarBackups } from '../dados/gravacao.js';

const num = (n) => n.toLocaleString('pt-BR');
const pontos = (n) => `${num(n)} ${n === 1 ? 'ponto' : 'pontos'}`;
const FAZER = { lancar: 'Lançar', metas: 'Ver metas', backup: 'Abrir Backup', extrato: 'Ver extrato' };

const fazer = (onde) => (onde === 'lancar'
  ? html`<button type="button" class="botao botao--vidro botao--p" data-novo-global><span class="rot">${FAZER.lancar}</span></button>`
  : html`<a class="botao botao--vidro botao--p" href="#/${onde}"><span class="rot">${FAZER[onde]}</span></a>`);
const barra = (parte) => html`<span class="cq-barra"><i style="width:${Math.round(Math.min(1, parte) * 100)}%"></i></span>`;

/** Nome e data dos checkpoints vistos da última vez, neste aparelho. */
function lembrar(uid, lista) {
  const chave = `norte:checkpoints:${uid}`;
  try {
    if (lista) localStorage.setItem(chave, JSON.stringify(lista));
    else return JSON.parse(localStorage.getItem(chave));
  } catch { /* sem armazenamento */ }
  return null;
}

/** Os dez primeiros níveis (ou até dois depois do atual); do 10 em diante o nome é sempre o mesmo. */
const degraus = (nivel) => Array.from({ length: Math.max(10, nivel + 2) }, (_, i) => i + 1);

export function montarConquistas(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);

  const desenhar = (checkpoints) => {
    const p = progresso(dados, checkpoints || []);
    const maior = Math.max(1, ...p.origem.map((o) => o.pontos));
    const feitas = p.conquistas.filter((c) => c.feita).length;
    const desafios = proximosDesafios(p);
    montar(raiz, html`
    <section class="extrato cq">
      <header class="extrato__topo"><h1 class="extrato__titulo">Conquistas</h1></header>

      <div class="col"><div class="cq-nivel">
        ${medalha({ metal: 'ouro', classe: 'med--g', frente: html`<small>Nível</small><b>${p.nivel}</b>`, verso: html`<b class="${p.xp > 99999 ? 'cq-longo' : ''}">${num(p.xp)}</b><small>pontos</small>`, rotulo: `Nível ${p.nivel}, ${p.nome}, ${pontos(p.xp)}` })}
        <div><h2>${p.nome}</h2><p>${pontos(p.xp)}</p>${barra(p.parte)}
          <small>Faltam ${num(p.falta)} para o nível ${p.nivel + 1}</small></div>
      </div>

      <a class="com-recado cq-comunidade" href="#/comunidade"><span><b>Comunidade</b><small>Quantas pessoas usam o Vard, e convide alguém</small></span>${icone('seta', 16)}</a>

      ${desafios.length ? html`<section class="cq-bloco">
        <h2 class="cat-sub">Próximos desafios</h2>
        <ul class="cq-desafios">${desafios.map((c) => html`<li><span class="cq-desafios__ic" aria-hidden="true">${icone(c.simbolo, 26)}</span>
          <span><b>${c.nome}</b><small>${c.texto}</small></span>${fazer(c.onde)}
          <span class="cq-desafios__anda">${barra(c.tem / c.meta)}<small>${num(c.tem)} de ${num(c.meta)}</small></span></li>`)}</ul>
      </section>` : ''}

      <section class="cq-dobra">${dobra('cq-origem', 'De onde vieram seus pontos', '', html`
        <ul class="cq-origem">${p.origem.map((o) => html`<li>
          <span><b>${o.nome}</b><small>${o.id === 'checkpoint' && !checkpoints ? 'Contando…' : `${num(o.quantos)} × ${o.vale} pontos`}</small></span><strong>${num(o.pontos)}</strong>${barra(o.pontos / maior)}</li>`)}</ul>
        <p class="cq-nota">Vale a sua melhor sequência de dias: se ela quebrar, os pontos ficam.</p>`)}</section></div>

      <div class="col col--b"><section class="cq-bloco">
        <h2 class="cat-sub">Medalhas <small>${feitas} de ${p.conquistas.length}</small></h2>
        <ul class="cq-medalhas">${p.conquistas.map((c, i) => html`<li class="${c.feita ? 'feita' : ''}">${medalhaDaConquista(c, i)}<b>${c.nome}</b><small class="${c.feita ? 'cq-desc' : ''}">${c.texto}</small></li>`)}</ul>
      </section>

      <section class="cq-dobra">${dobra('cq-niveis', 'Níveis', '', html`
        <ol class="cq-degraus">${degraus(p.nivel).map((n) => html`<li class="${n < p.nivel ? 'passou' : n === p.nivel ? 'atual' : ''}" ${n === p.nivel ? seguro('aria-current="step"') : ''}>
          <span class="cq-degraus__n">${n < p.nivel ? icone('pagar', 14) : n}</span><b>${nomeDoNivel(n)}</b><small>${n === p.nivel ? 'Você está aqui' : n === 1 ? 'Início' : pontos(inicioDoNivel(n))}</small></li>`)}</ol>`)}</section></div>
    </section>`);
  };

  // tocar numa medalha a vira e mostra o que ela pede
  raiz.addEventListener('click', (e) => { if (virarMedalha(e)) e.target.closest('.cq-medalhas li')?.classList.toggle('aberta'); });
  // a lista de checkpoints vem do servidor: até lá vale a da última vez, para o nível não pular
  const guardada = lembrar(dados.uid);
  desenhar(guardada);
  listarBackups(dados.uid).then((lista) => {
    const agora = lista.map(({ nome, data }) => ({ nome, data }));
    if (JSON.stringify(agora) === JSON.stringify(guardada)) return;
    lembrar(dados.uid, agora);
    if (raiz.isConnected) desenhar(agora);
  }, (e) => { console.warn('Vard: checkpoints', e); if (!guardada && raiz.isConnected) desenhar([]); });
}
