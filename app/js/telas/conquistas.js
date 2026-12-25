// Conquistas (em "Mais"): o nível, de onde veio cada ponto, os próximos desafios,
// as medalhas e a escada de níveis. Tudo calculado na hora (motor/conquistas.js).
import { html, montar, seguro } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { medalha, medalhaDaConquista, virarMedalha } from '../ui/medalha.js';
import { progresso, proximosDesafios, nomeDoNivel, inicioDoNivel, VALE } from '../motor/conquistas.js';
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
    const faltam = Math.ceil(p.falta / VALE.lancamento);
    montar(raiz, html`
    <section class="extrato cq">
      <header class="extrato__topo"><h1 class="extrato__titulo">Conquistas</h1></header>

      <div class="col"><div class="cq-nivel">
        ${medalha({ metal: 'ouro', classe: 'med--g', frente: html`<small>Nível</small><b>${p.nivel}</b>`, verso: html`<b class="${p.xp > 99999 ? 'cq-longo' : ''}">${num(p.xp)}</b><small>pontos</small>`, rotulo: `Nível ${p.nivel}, ${p.nome}, ${pontos(p.xp)}` })}
        <div><h2>${p.nome}</h2><p>${pontos(p.xp)}</p>${barra(p.parte)}
          <small>Faltam ${num(p.falta)} para o nível ${p.nivel + 1}. São ${num(faltam)} ${faltam === 1 ? 'lançamento' : 'lançamentos'}, por exemplo.</small></div>
      </div>

      <section class="cq-bloco">
        <h2 class="cat-sub">De onde vieram seus pontos</h2>
        <ul class="cq-origem">${p.origem.map((o) => html`<li>
          <span><b>${o.nome}</b><small>${o.id === 'checkpoint' && !checkpoints ? 'Contando…' : `${num(o.quantos)} × ${o.vale} pontos`}</small></span><strong>${num(o.pontos)}</strong>${barra(o.pontos / maior)}</li>`)}</ul>
        <p class="cq-nota">${p.seguidos ? `Você está há ${p.seguidos} ${p.seguidos === 1 ? 'dia seguido' : 'dias seguidos'} anotando.` : 'Anote hoje para começar uma nova sequência.'} Vale sempre a sua melhor sequência: se ela quebrar, os pontos ficam.</p>
      </section>

      ${desafios.length ? html`<section class="cq-bloco">
        <h2 class="cat-sub">Próximos desafios</h2>
        <ul class="cq-desafios">${desafios.map((c) => html`<li><span class="cq-desafios__ic" aria-hidden="true">${icone(c.simbolo, 20)}</span>
          <span><b>${c.nome}</b><small>${c.texto}</small></span>${fazer(c.onde)}
          <span class="cq-desafios__anda">${barra(c.tem / c.meta)}<small>${num(c.tem)} de ${num(c.meta)}</small></span></li>`)}</ul>
      </section>` : ''}</div>

      <div class="col col--b"><section class="cq-bloco">
        <h2 class="cat-sub">Medalhas <small>${feitas} de ${p.conquistas.length}</small></h2>
        <p class="cq-nota">Toque para virar. Atrás está o dia da conquista ou quanto falta.</p>
        <ul class="cq-medalhas">${p.conquistas.map((c, i) => html`<li class="${c.feita ? 'feita' : ''}">${medalhaDaConquista(c, i)}<b>${c.nome}</b><small>${c.texto}</small></li>`)}</ul>
      </section>

      <section class="cq-bloco">
        <h2 class="cat-sub">Níveis</h2>
        <p class="cq-nota">Mostram a sua constância. Nenhuma função do app depende deles, e não existe nível máximo.</p>
        <ol class="cq-degraus">${degraus(p.nivel).map((n) => html`<li class="${n < p.nivel ? 'passou' : n === p.nivel ? 'atual' : ''}" ${n === p.nivel ? seguro('aria-current="step"') : ''}>
          <span class="cq-degraus__n">${n < p.nivel ? icone('pagar', 14) : n}</span><b>${nomeDoNivel(n)}</b><small>${n === p.nivel ? 'Você está aqui' : n === 1 ? 'Início' : pontos(inicioDoNivel(n))}</small></li>`)}</ol>
      </section></div>
    </section>`);
  };

  raiz.addEventListener('click', virarMedalha);
  // a lista de checkpoints vem do servidor: até lá vale a da última vez, para o nível não pular
  const guardada = lembrar(dados.uid);
  desenhar(guardada);
  listarBackups(dados.uid).then((lista) => {
    const agora = lista.map(({ nome, data }) => ({ nome, data }));
    if (JSON.stringify(agora) === JSON.stringify(guardada)) return;
    lembrar(dados.uid, agora);
    if (raiz.isConnected) desenhar(agora);
  }, (e) => { console.warn('Varde: checkpoints', e); if (!guardada && raiz.isConnected) desenhar([]); });
}
