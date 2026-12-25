// Movimento e partes vivas da página de divulgação. Sem isto a página continua inteira.
const $ = (s, em = document) => em.querySelector(s);
const $$ = (s, em = document) => [...em.querySelectorAll(s)];
const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
const raiz = document.documentElement;
const reais = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');

/** Chama `fn` quando `el` aparece; com `sempre`, também quando sai. */
function aoVer(el, fn, { margem = '0px', parte = 0.25, sempre = false } = {}) {
  const o = new IntersectionObserver(([e]) => {
    if (!sempre && !e.isIntersecting) return;
    fn(e.isIntersecting);
    if (!sempre) o.disconnect();
  }, { rootMargin: margem, threshold: parte });
  o.observe(el);
}

// ---------- o passeio: no computador, um celular preso que troca de tela ----------
const passos = $$('.passeio article');
const pilha = $('[data-pilha]');
const telas = passos.map((p) => {
  const img = new Image(780, 1608);
  img.loading = 'lazy'; img.decoding = 'async'; img.alt = '';
  img.src = `telas/${p.dataset.tela}.webp`;
  return img;
});
pilha.append(...telas);
// no celular, cada passo leva o seu aparelho
passos.forEach((p, i) => {
  const fone = $('.passeio__preso .fone').cloneNode(true);
  const img = telas[i].cloneNode();
  img.alt = `Tela do Varde: ${$('h2', p).textContent}`;
  $('[data-pilha]', fone).replaceWith(img);
  fone.classList.toggle('fone--janela', 'janela' in p.dataset);
  p.append(fone);
});
const mostrar = (n) => {
  $('.passeio__preso .fone').classList.toggle('fone--janela', 'janela' in passos[n].dataset);
  passos.forEach((p, i) => p.classList.toggle('agora', i === n));
  telas.forEach((t, i) => { t.classList.toggle('agora', i === n); t.classList.toggle('foi', i < n); });
};
mostrar(0);
passos.forEach((p, i) => aoVer(p, (dentro) => dentro && mostrar(i), { margem: '-49% 0px -49% 0px', parte: 0, sempre: true }));

// ---------- rolagem: o celular do começo se endireita e as serras andam em ritmos diferentes ----------
const heroi = $('.heroi'), giro = $('[data-giro]'), fundos = $$('[data-fundo]'), escuros = $$('[data-escuro]');
let pedido = 0;
function aoRolar() {
  pedido = 0;
  const y = Math.max(0, scrollY);
  raiz.classList.toggle('rolou', y > 24);
  raiz.classList.toggle('no-escuro', escuros.some((s) => { const r = s.getBoundingClientRect(); return r.top < 34 && r.bottom > 34; }));
  if (parado || y > heroi.offsetHeight) return;
  const p = Math.min(1, y / (heroi.offsetHeight * 0.5));
  giro.style.transform = `translate3d(0,${-y * 0.12}px,0) rotateX(${(1 - p) * 16}deg)`;
  for (const f of fundos) f.style.transform = `translate3d(0,${y * f.dataset.fundo}px,0)`;
}
addEventListener('scroll', () => { pedido ||= requestAnimationFrame(aoRolar); }, { passive: true });
aoRolar();

// ---------- o que chega deslizando ----------
if (!parado) {
  for (const el of $$('.voz__cena > *, .aviso .fone, .folha, .note, .ce__cena > .fone, .seguranca li, .passeio article .fone')) {
    if (el.getBoundingClientRect().top < innerHeight) continue;
    el.classList.add('vem');
    aoVer(el, () => { el.classList.add('veio'); el.classList.remove('vem'); }, { parte: 0.05 });
  }
  const falas = $('[data-falas]');
  if (falas.getBoundingClientRect().top > innerHeight) {
    [...falas.children].forEach((li, i) => li.style.setProperty('--n', i));
    falas.classList.add('espera');
    aoVer(falas, () => falas.classList.remove('espera'), { parte: 0.2 });
  }
}
aoVer($('[data-cena]'), (dentro) => $('[data-cena]').classList.toggle('toca', dentro), { sempre: true, parte: 0.2 });

// ---------- a voz e o salário usam os motores do app, buscados quando a pessoa chega perto ----------
let motores;
const buscarMotores = () => (motores ||= import('./motores.js'));

const voz = $('[data-voz]'), frase = $('#frase'), recibo = $('.recibo');
$('.onda').innerHTML = Array.from({ length: 44 }, (_, i) => `<i style="--n:${i % 9};--a:${(0.28 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.31))).toFixed(2)}"></i>`).join('');
const campo = (nome, texto) => {
  const el = $(`[data-c=${nome}]`, recibo);
  if (el.textContent === texto) return;
  el.textContent = texto;
  el.classList.remove('chega'); void el.offsetWidth; el.classList.add('chega');
};
const quando = (br) => {
  const [d, m, a] = br.split('/').map(Number), hoje = new Date();
  const dias = Math.round((new Date(a, m - 1, d) - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 864e5);
  return { 0: 'Hoje', '-1': 'Ontem', 1: 'Amanhã' }[dias] || br;
};
async function lerFrase() {
  let r;
  try { r = (await buscarMotores()).entender(frase.value.trim()); } catch (e) { console.warn('Varde: motores', e); return; }
  recibo.classList.toggle('entra', !!r?.entra);
  campo('tipo', r?.entra ? 'Entrada' : 'Gasto');
  campo('valor', r?.valor ? reais(r.valor) : 'Qual o valor?');
  campo('descricao', r?.descricao || 'Do que é?');
  campo('categoria', r ? [r.categoria, r.subcategoria].filter(Boolean).join(', ') : '…');
  campo('rotulo', r?.entra ? 'Tipo' : 'Pagamento');
  campo('como', r ? [r.como, r.todoMes && 'todo mês'].filter(Boolean).join(', ') : '…');
  campo('data', r ? quando(r.data) : '…');
}
let vez = 0;
/** Escreve a frase palavra por palavra, como quem fala, e preenche no fim. */
async function falar(texto) {
  const minha = ++vez;
  const botoes = $$('.voz__exemplos button');
  botoes.forEach((b) => b.setAttribute('aria-pressed', b.textContent === texto));
  buscarMotores().catch(() => {});
  if (!parado) {
    voz.classList.add('ouvindo');
    const palavras = texto.split(' ');
    for (let i = 1; i <= palavras.length; i++) {
      frase.value = palavras.slice(0, i).join(' ');
      await new Promise((ok) => setTimeout(ok, 210));
      if (minha !== vez) return;
    }
    voz.classList.remove('ouvindo');
  }
  frase.value = texto;
  lerFrase();
}
$('.voz__exemplos').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) falar(b.textContent); });
let espera;
frase.addEventListener('input', () => {
  vez++; voz.classList.remove('ouvindo');
  $$('.voz__exemplos button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  clearTimeout(espera); espera = setTimeout(lerFrase, 250);
});
frase.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); frase.blur(); } });
aoVer(voz, () => { if (frase.value === frase.defaultValue && document.activeElement !== frase) falar(frase.defaultValue); }, { parte: 0.5 });

// ---------- salário ----------
const bruto = $('#bruto'), faixa = $('#faixa'), folha = $('[data-salario]');
const emNumero = (t) => Math.min(999999.99, Number(t.replace(/\D/g, '')) / 100);
const semSimbolo = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function calcular(valor) {
  let m;
  try { m = await buscarMotores(); } catch (e) { console.warn('Varde: motores', e); return; }
  if (valor !== emNumero(bruto.value)) return; // já mudou de novo
  const r = m.salario(valor, Number(folha.elements.dep.value));
  $('[data-s=liquido]').textContent = reais(r.liquido);
  $('[data-s=inss]').textContent = reais(r.inss);
  $('[data-s=irrf]').textContent = r.irrf > 0 ? reais(r.irrf) : 'Isento';
  $('[data-s=ano]').textContent = m.ANO;
  $('[data-f=liquido]').style.transform = `scaleX(${valor ? r.liquido / valor : 1})`;
  $('[data-f=inss]').style.transform = `scaleX(${valor ? (r.liquido + r.inss) / valor : 1})`;
}
faixa.addEventListener('input', () => { bruto.value = semSimbolo(Number(faixa.value)); calcular(Number(faixa.value)); });
bruto.addEventListener('input', () => { const v = emNumero(bruto.value); bruto.value = semSimbolo(v); faixa.value = v; calcular(v); });
folha.addEventListener('change', (e) => { if (e.target.name === 'dep') calcular(emNumero(bruto.value)); });
aoVer(folha, () => calcular(emNumero(bruto.value)), { margem: '400px 0px', parte: 0 });

// ---------- claro e escuro ----------
const ce = $('.claro-escuro');
let escolheu = false;
const modo = (tema) => { ce.dataset.modo = tema; $$('.modo button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tema === tema)); };
$('.modo').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { escolheu = true; modo(b.dataset.tema); } });
aoVer($('.ce__cena'), () => setTimeout(() => { if (!escolheu) modo('escuro'); }, 1100), { parte: 0.55 });

// ---------- termos e privacidade: os mesmos textos do app ----------
const legal = $('.legal');
const peca = (tag, texto) => Object.assign(document.createElement(tag), { textContent: texto });
const paragrafo = (x) => { if (!Array.isArray(x)) return peca('p', x); const ul = peca('ul', ''); ul.append(...x.map((t) => peca('li', t))); return ul; };
$('footer nav').addEventListener('click', async (e) => {
  const qual = e.target.closest('[data-legal]')?.dataset.legal;
  if (!qual) return;
  const t = (await buscarMotores())[qual];
  const titulo = peca('h2', t.titulo);
  titulo.id = 'legal-titulo';
  $('[data-legal-texto]').replaceChildren(titulo, paragrafo(t.resumo), ...t.secoes.flatMap(([nome, partes]) => [peca('h3', nome), ...partes.map(paragrafo)]));
  legal.showModal();
  legal.scrollTop = 0;
});
legal.addEventListener('click', (e) => { if (e.target === legal) legal.close(); });
