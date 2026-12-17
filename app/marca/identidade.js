// Manual da identidade visual do Norte. Tudo aqui vem dos arquivos do app
// (tokens.css, componentes, ícones e logo), então o manual nunca fica velho:
// mudou o token, mudou o manual.
import { html, montar, $, $$ } from '../js/ui/dom.js';
import { icone, NOMES_ICONES } from '../js/ui/icones.js';
import { logo } from '../js/ui/marca.js';

const raiz = document.documentElement;

// Lê os tokens nos dois temas trocando o atributo sem pintar.
function lerTokens(nomes) {
  const atual = raiz.dataset.tema;
  const saida = {};
  for (const tema of ['claro', 'escuro']) {
    raiz.dataset.tema = tema;
    const cs = getComputedStyle(raiz);
    saida[tema] = Object.fromEntries(nomes.map((n) => [n, cs.getPropertyValue(n).trim()]));
  }
  raiz.dataset.tema = atual;
  return saida;
}

const CORES = [
  ['Neutros', 'A marca é monocromática: papel, cartão e tinta fazem quase todo o trabalho.', [
    ['Papel', '--noite', 'Fundo do app'],
    ['Cartão', '--cartao', 'Cartões, listas e menus'],
    ['Campo', '--campo', 'Campos e controles'],
    ['Tinta', '--tinta', 'Ação principal, item ativo, cartão de saldo'],
    ['Texto', '--texto', 'Texto principal'],
    ['Névoa', '--texto-2', 'Texto de apoio'],
    ['Bruma', '--texto-3', 'Dicas e desativados'],
  ]],
  ['Dinheiro', 'Cor só onde é dinheiro. Nunca como enfeite, nunca em fundo grande.', [
    ['Entrada', '--ganho', 'Receitas, saldo positivo, pago'],
    ['Saída', '--perda', 'Despesas, atraso, erro'],
    ['A vencer', '--atencao', 'Contas próximas do vencimento'],
  ]],
];

const TIPOS = [
  ['gigante', 'Saldo no computador', 'R$ 12.480'],
  ['numero-g', 'Saldo', 'R$ 12.480'],
  ['numero', 'Valores em destaque', 'R$ 3.150'],
  ['display', 'Título de tela', 'Movimentos'],
  ['titulo-g', 'Título de folha', 'Nova despesa'],
  ['titulo', 'Título de cartão', 'Holerite'],
  ['titulo-p', 'Valor em linha', 'R$ 249,90'],
  ['subtitulo', 'Título de seção', 'Próximos 7 dias'],
  ['campo', 'Campos', 'Mercado do mês'],
  ['corpo', 'Texto do app', 'Conta de luz paga em 10/12'],
  ['apoio', 'Linhas secundárias', 'Itaú · Moradia'],
  ['pequeno', 'Apoio e links', 'Ver todos'],
  ['legenda', 'Legendas e datas', 'Vence amanhã'],
  ['micro', 'Selos', 'FIXA'],
];

// "rgba(255,255,255,.04)" vira "#FFFFFF 4%"; hex fica como está.
const hex = (v) => {
  const m = v.match(/rgba?\(([^)]+)\)/);
  if (!m) return v.toUpperCase();
  const [r, g, b, a = '1'] = m[1].split(',').map((x) => x.trim());
  const h = '#' + [r, g, b].map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase();
  return Number(a) < 1 ? `${h} ${Math.round(Number(a) * 100)}%` : h;
};

const secao = (n, titulo, texto, corpo) => html`
  <section class="m-secao" id="s${n}">
    <header class="m-secao__cab"><span class="m-num">${String(n).padStart(2, '0')}</span><h2>${titulo}</h2><p>${texto}</p></header>
    ${corpo}
  </section>`;

function render() {
  const nomes = CORES.flatMap(([, , l]) => l.map((c) => c[1]));
  const tk = lerTokens([...nomes, ...TIPOS.map(([t]) => `--t-${t}`)]);
  const tema = raiz.dataset.tema;

  montar($('#manual'), html`
  <header class="m-topo">
    <div class="m-topo__marca">${logo(28)}<b>Norte</b><span>Identidade visual</span></div>
    <nav class="m-topo__nav">${['Marca', 'Símbolo', 'Cores', 'Padrão', 'Tipografia', 'Ícones', 'Componentes', 'Aplicações'].map((t, i) => html`<a href="#s${i + 1}">${t}</a>`)}</nav>
    <button type="button" class="botao-ic" data-tema aria-label="Trocar tema">${icone(tema === 'claro' ? 'lua' : 'sol', 18)}</button>
  </header>

  <div class="m-capa com-padrao">
    <div>${logo(88)}</div>
    <h1>Norte</h1>
    <p>Finanças pessoais com direção. Um sistema monocromático, calmo e preciso, em que a cor só aparece onde está o dinheiro.</p>
  </div>

  ${secao(1, 'Marca', 'O símbolo ao lado do nome, em Outfit 500. Versão positiva no papel e negativa na tinta.', html`
    <div class="m-grade m-grade--2">
      <div class="m-quadro m-quadro--papel"><div class="m-assinatura">${logo(64)}<b>Norte</b></div><small>Positiva</small></div>
      <div class="m-quadro m-quadro--tinta"><div class="m-assinatura">${logo(64)}<b>Norte</b></div><small>Negativa</small></div>
      <div class="m-quadro m-quadro--cartao"><div class="m-protecao"><div class="m-assinatura">${logo(64)}<b>Norte</b></div></div><small>Área de proteção: ¼ do símbolo em volta de tudo</small></div>
      <div class="m-quadro m-quadro--cartao"><div class="m-minimos">${[48, 32, 24, 16].map((t) => html`<span>${logo(t)}<i>${t}px</i></span>`)}</div><small>Tamanho mínimo do símbolo: 16px. Assinatura com nome: 24px.</small></div>
    </div>`)}

  ${secao(2, 'Símbolo', 'O símbolo sozinho funciona como ícone do app, favicon e carimbo. Sempre sobre as cores da marca.', html`
    <div class="m-grade m-grade--4">
      ${[['papel', 'Papel'], ['cartao', 'Cartão'], ['tinta', 'Tinta'], ['carvao', 'Carvão']].map(([c, t]) => html`<div class="m-quadro m-quadro--${c} m-quadro--quadrado">${logo(72)}<small>${t}</small></div>`)}
    </div>
    <ul class="m-regras">
      <li>${icone('pagar', 16)}<span class="rot">Usar o arquivo do símbolo como está.</span></li>
      <li>${icone('fechar', 16)}<span class="rot">Não esticar, girar, contornar nem pôr sombra colorida.</span></li>
      <li>${icone('fechar', 16)}<span class="rot">Não aplicar sobre fotos ou fundos com cor de dinheiro.</span></li>
    </ul>`)}

  ${secao(3, 'Cores', 'Cada cor tem um nome e uma função, nos dois temas. Os valores abaixo são lidos ao vivo de estilo/tokens.css e tema-claro.css.', html`
    ${CORES.map(([grupo, texto, lista]) => html`
      <h3 class="m-sub">${grupo}<small>${texto}</small></h3>
      <div class="m-grade m-grade--cores">${lista.map(([nome, token, uso]) => html`
        <div class="m-cor">
          <div class="m-cor__amostra"><i style="background:${tk.claro[token]}"></i><i style="background:${tk.escuro[token]}"></i></div>
          <b>${nome}</b><small>${uso}</small>
          <dl><div><dt>Claro</dt><dd>${hex(tk.claro[token])}</dd></div><div><dt>Escuro</dt><dd>${hex(tk.escuro[token])}</dd></div><div><dt>Token</dt><dd>${token}</dd></div></dl>
        </div>`)}</div>`)}
    <div class="m-proporcao" aria-label="Proporção de uso"><i style="flex:60;background:var(--noite)">Papel 60%</i><i style="flex:25;background:var(--cartao)">Cartão 25%</i><i style="flex:12;background:var(--tinta);color:var(--sobre-tinta)">Tinta 12%</i><i style="flex:3;background:var(--ganho)"></i></div>`)}

  ${secao(4, 'Padrão', '“Linhas de rumo”: círculos concêntricos e os rumos de uma rosa dos ventos, saindo do canto de cima, o norte. Só em superfícies de marca: cartão de saldo, login e capas.', html`
    <div class="m-grade m-grade--2">
      <div class="m-quadro m-quadro--tinta m-quadro--alto com-padrao" style="--padrao-opacidade:.16"><small>Sobre a tinta</small></div>
      <div class="m-quadro m-quadro--papel m-quadro--alto com-padrao" style="--padrao-opacidade:.14"><small>Sobre o papel</small></div>
    </div>
    <p class="m-nota">Arquivo: <code>app/marca/padrao.svg</code>. No app, a classe <code>.com-padrao</code> desenha o padrão na cor do texto, com opacidade entre 7% e 16% (<code>--padrao-opacidade</code>).</p>`)}

  ${secao(5, 'Tipografia', 'Outfit, geométrica e redonda, em um peso principal (500) e números tabulares para dinheiro. Só os 14 tamanhos da escala.', html`
    <div class="m-grade m-grade--2">
      <div class="m-quadro m-quadro--cartao m-espec"><span class="m-aa">Aa</span><b>Outfit</b><small>Google Fonts · licença OFL</small></div>
      <div class="m-quadro m-quadro--cartao m-espec m-espec--alfa">
        <p>ABCDEFGHIJKLMNOPQRSTUVWXYZ</p><p>abcdefghijklmnopqrstuvwxyz</p><p class="num">0123456789 R$ % + − ↗ ↙</p>
        <div class="m-pesos">${[['leve', 300], ['normal', 400], ['medio', 500], ['forte', 600]].map(([n, p]) => html`<span style="font-weight:${p}">${n === 'medio' ? 'Médio' : n[0].toUpperCase() + n.slice(1)} ${p}${n === 'medio' ? ' · marca' : ''}</span>`)}</div>
      </div>
    </div>
    <ol class="m-escala">${TIPOS.map(([t, uso, ex]) => html`
      <li><span class="m-escala__meta"><code>--t-${t}</code><small>${tk.claro[`--t-${t}`]} · ${uso}</small></span><span class="m-escala__ex num" style="font-size:var(--t-${t})">${ex}</span></li>`)}</ol>`)}

  ${secao(6, 'Ícones', 'Traço fino de 1,6 em grade 24×24, pontas e cantos redondos, sem preenchimento. Tamanhos sempre pares (12 a 24) e centro óptico corrigido.', html`
    <div class="m-icones">${NOMES_ICONES.map((n) => html`<figure>${icone(n, 24)}<figcaption>${n}</figcaption></figure>`)}</div>
    <div class="m-tamanhos">${[12, 14, 16, 18, 20, 24].map((t) => html`<span>${icone('bussola', t)}<i>${t}</i></span>`)}</div>`)}

  ${secao(7, 'Componentes', 'Pílulas, círculos e cartões de raio grande. A tinta marca a ação principal; todo o resto é papel e cartão.', html`
    <div class="m-grade m-grade--2">
      <div class="m-quadro m-quadro--cartao m-comp">
        <small>Botões</small>
        <div class="m-linha"><button class="botao botao--branco">${icone('mais', 18)}<span class="rot">Novo lançamento</span></button><button class="botao botao--vidro"><span class="rot">Cancelar</span></button></div>
        <div class="m-linha"><button class="botao botao--branco botao--p"><span class="rot">Salvar</span></button><button class="botao botao--fantasma"><span class="rot">Agora não</span></button><button class="botao-ic">${icone('busca', 18)}</button><button class="botao-ic botao-ic--tinta">${icone('mais', 18)}</button></div>
      </div>
      <div class="m-quadro m-quadro--cartao m-comp">
        <small>Pílulas e campos</small>
        <div class="m-linha"><span class="pilula m-pil">${icone('entrada', 16)}<b>Entradas</b></span><span class="pilula m-pil m-pil--ativa"><b>Dezembro</b></span><span class="marca">${icone('repetir', 12)}<span class="rot">Fixa</span></span></div>
        <label class="campo"><span>Descrição</span><input value="Mercado do mês"></label>
      </div>
      <div class="m-quadro m-quadro--cartao m-comp">
        <small>Raios e espaço</small>
        <div class="m-linha m-raios">${[['p', 12], ['', 20], ['g', 26], ['pilula', 999]].map(([r, v]) => html`<span style="border-radius:var(--${r === 'pilula' ? 'pilula' : r ? 'raio-' + r : 'raio'})"><i>${v === 999 ? 'pílula' : v + 'px'}</i></span>`)}</div>
        <div class="m-espacos">${[1, 2, 3, 4, 5, 6, 8, 10].map((e) => html`<span><i style="width:var(--e-${e})"></i>${e * 4}</span>`)}</div>
      </div>
      <div class="m-quadro m-quadro--cartao m-comp">
        <small>Movimento</small>
        <p class="m-nota">Mola (<code>--mola</code>) para o que entra e é tocado; suave (<code>--suave</code>) para cores e saídas. O tema abre em círculo a partir do botão de sol e lua. Tudo respeita “reduzir movimento”.</p>
        <div class="m-mola"><i></i></div>
      </div>
    </div>`)}

  ${secao(8, 'Aplicações', 'A marca no uso real: o cartão de saldo, o ícone do celular e os avisos.', html`
    <div class="m-grade m-grade--aplic">
      <div class="hero com-padrao m-hero">
        <div class="hero__topo"><span>Saldo em todas as contas</span></div>
        <div class="hero__valor num">R$ 12.480<span class="centavos">,35</span></div>
        <div class="hero__previsao"><span>Previsto para o fim do mês</span><b>R$ 9.912,10</b></div>
        <div class="hero__pilulas"><span class="pilula pilula--clara">${icone('entrada', 16)}<b>R$ 8.200</b></span><span class="pilula pilula--clara">${icone('saida', 16)}<b>R$ 5.718</b></span></div>
      </div>
      <div class="m-quadro m-quadro--papel m-apps">
        <div>${[['icone-512.png', 'Norte']].map(([a, t]) => html`<figure><img src="icones/${a}" alt="" width="76" height="76"><figcaption>${t}</figcaption></figure>`)}</div>
        <small>Ícone na tela de início</small>
      </div>
      <div class="m-quadro m-quadro--carvao m-avisos">
        <div class="aviso aviso--sucesso">Pagamento marcado</div>
        <div class="aviso aviso--erro">Não foi possível salvar</div>
        <small>Avisos</small>
      </div>
    </div>`)}

  <footer class="m-rodape">${logo(20)}<span>Norte · identidade visual · gerado de <code>app/estilo</code></span></footer>
  `);

  $('[data-tema]').addEventListener('click', () => {
    raiz.dataset.tema = raiz.dataset.tema === 'claro' ? 'escuro' : 'claro';
    render();
  });
}

render();
