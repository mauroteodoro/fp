// O passo a passo do app Atalhos, com o desenho de cada tela do iPhone e um anel
// no lugar do toque. Os desenhos seguem o tema do Vard. Os passos 1 a 4 e o de
// renomear copiam telas reais do iOS 27; os outros levam `aproximado`.
import { html, seguro } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { selo } from '../ui/selo.js';
import { BANCOS } from '../dados/bancos.js';
import { ehCofrinho } from '../motor/contas.js';
import { enderecoDaCaixa } from '../dados/caixa.js';

const LUGAR = 'norte:guia-atalhos'; // quem sai para o Atalhos volta no mesmo passo
export const ABRIR_ATALHOS = 'shortcuts://';

// ---------- Peças do iPhone (1em = 10 pontos da tela) ----------

const tela = (conteudo, classe = '') => html`<div class="cel ${classe}" aria-hidden="true">${conteudo}</div>`;
const alvo = (conteudo, classe = '') => html`<span class="cel-alvo ${classe}">${conteudo}</span>`;
const camadas = seguro('<svg viewBox="0 0 24 24" class="cel-camadas"><path d="M12 2.2 21 7.300a1 1 0 0 1 0 1.700L12 14 3 9a1 1 0 0 1 0-1.700z"/><path d="M3 13.200 12 18l9-4.800a1 1 0 0 1 0 2.600L12 21.500 3 15.800a1 1 0 0 1 0-2.600z"/></svg>');
// traços que só existem nas telas do iPhone
const traco = (d) => seguro(`<svg class="ic" viewBox="0 0 24 24">${d}</svg>`);
const relogio = traco('<circle cx="12" cy="11" r="8.500"/><path d="m8.500 10.500 3 2.500 4-4M4 18v3h3M20 18v3h-3"/>');
const roteiro = traco('<path d="M9 3 5 7l8 8-4 4 4 3 6-6-8-8 4-3z"/>');
const chaves = traco('<rect x="2.500" y="4" width="19" height="7" rx="3.500"/><circle cx="6.500" cy="7.500" r="1.200"/><rect x="2.500" y="13.500" width="19" height="7" rx="3.500"/><circle cx="17.500" cy="17" r="1.200"/>');
const balao = traco('<path d="M12 4c-5 0-9 3.200-9 7.200 0 2.300 1.300 4.200 3.300 5.500L5.500 20.500l4-2.200c.8.1 1.600.2 2.500.2 5 0 9-3.200 9-7.300S17 4 12 4z"/>');
const moldura = traco('<rect x="3.500" y="3.500" width="17" height="17" rx="4" stroke-dasharray="6 3.200"/>');
const duplicar = traco('<rect x="7" y="7.500" width="14.500" height="13" rx="3"/><path d="M4.500 16A2.500 2.500 0 0 1 2.500 13.500v-7a3 3 0 0 1 3-3h9A2.500 2.500 0 0 1 17 5M14.200 11v6M11.200 14h6"/>');
const pasta = traco('<path d="M3 8.500V6.500a2 2 0 0 1 2-2h4l2 2.500h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10.500h18"/>');
const desfazer = traco('<path d="M8 5 4 9l4 4M4 9h10.500a5 5 0 0 1 0 10H10"/>');
const refazer = traco('<path d="m16 5 4 4-4 4M20 9H9.500a5 5 0 0 0 0 10H14"/>');
const tempo = traco('<path d="M12 3.500A8.500 8.500 0 1 1 5 7.200M12 12 8.500 8.500M12 3.500V7"/>');
const onda = traco('<path d="M2 12h3l2-4 2.500 10L12 4l2.500 14L17 8l2 4h3"/>');
const redondo = (nome) => html`<span class="cel-redondo">${icone(nome, 24)}</span>`;
const topo = (direita = '', nome = 'Novo Atalho', comIcone = true) => html`<div class="cel-topo">${redondo('voltar')}
  <span class="cel-nome">${comIcone ? html`<i>${camadas}</i>` : ''}<b>${nome}</b><small>${icone('baixo', 12)}</small></span>${direita || html`<span class="cel-redondo cel-redondo--vazio"></span>`}</div>`;
const buscar = (texto = '') => html`<div class="cel-buscar">${icone('busca', 20)}<span class="${texto ? 'digitado' : ''}">${texto || 'Buscar'}</span></div>`;
const linha = (cor, desenho, titulo, exemplo = '') => html`<span class="cel-linha"><i style="--cor:${cor}">${desenho}</i><span><b>${titulo}</b>${exemplo ? html`<small>“${exemplo}”</small>` : ''}</span><em>i</em></span>`;
const variavel = (texto) => html`<span class="cel-var">${texto}</span>`;
const bloco = (cor, desenho, corpo, extra = '') => html`<div class="cel-bloco"><div class="cel-bloco__topo"><i style="--cor:${cor}">${desenho}</i><span>${corpo}</span></div>${extra}</div>`;

const VERMELHO = '#FF453A', AZUL = '#3D8BF7', AMARELO = '#F2B01E', VERDE = '#34C759';
const blocoAviso = (apps, extra = '') => bloco(VERMELHO, icone('sino', 18), html`Quando eu receber uma notificação de ${apps}`, extra);
const blocoUrl = (url, extra = '') => bloco(VERDE, icone('externo', 18), html`Obter conteúdo de ${url}`, extra);
const campo = (rotulo, valor) => html`<div class="cel-campo"><span>${rotulo}</span>${valor}</div>`;
/** Um nível do dicionário: nome à esquerda, o que há dentro à direita. */
const chave = (nome, tipo, valor) => html`<div class="cel-campo"><span class="cel-chave">${nome}</span><small>${tipo}</small>${valor}</div>`;
const novoCampo = html`<span class="cel-novo">${icone('mais', 16)} Adicionar novo campo</span>`;

const quadro = (cor, titulo, desenho) => html`<span class="cel-quadro" style="--cor:${cor}">${desenho}<b>${titulo}</b></span>`;

// ---------- Os passos ----------

const juntar = (nomes) => (nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]);

/** [{ etapa, titulo, texto, desenho, copiar?, abrir?, aproximado? }] */
export function passosDoAtalho(dados) {
  const ids = [...new Set(dados.contas.filter((c) => !ehCofrinho(c) && BANCOS[c.banco] && !BANCOS[c.banco].icone).map((c) => c.banco))];
  const meus = (ids.length ? ids : ['itau', 'inter']).filter((id) => BANCOS[id]);
  const nomes = meus.map((id) => BANCOS[id].nome);
  const apps = variavel(nomes.length > 1 ? `${nomes[0]} e mais ${nomes.length - 1}` : nomes[0]);

  return [
    { etapa: 'Criar', titulo: 'Crie um atalho novo', texto: 'Abra o app Atalhos e toque no + de baixo.', abrir: true,
      desenho: tela(html`<h4 class="cel-titulo">Todos os Atalhos</h4>
        <div class="cel-quadros">${quadro('#EE8A6B', 'Fazer uma Pausa', tempo)}${quadro('#66C964', 'Mensagem com Última Imagem', balao)}${quadro('#5470C9', 'Atalho do Shazam', onda)}${quadro('#8157C2', 'O que é um atalho?', camadas)}</div>
        <div class="cel-mais">${alvo(redondo('mais'), 'redondo')}</div>`, 'cel--lisa') },
    { etapa: 'Criar', titulo: 'Toque em Editar', texto: 'O iPhone pergunta o que o atalho faz. Não escreva nada: toque em Editar, no alto.',
      desenho: tela(html`${topo(alvo(html`<span class="cel-pilula">Editar</span>`), 'Novo Atalho', false)}
        <div class="cel-pergunta"><b>O que você quer que o atalho faça?</b><small>“Compare documentos no app Arquivos”</small></div>
        <div class="cel-descrever"><span>Descrever um atalho</span>${redondo('fechar')}</div>`, 'cel--lisa') },
    { etapa: 'Criar', titulo: 'Abra Automação', texto: 'No painel de baixo, toque em Automação. Se só aparecer a busca, puxe o painel para cima.',
      desenho: tela(html`${topo()}<p class="cel-vazio">Adicione as ações abaixo para criar um atalho.</p>
        <div class="cel-painel">${buscar()}<div class="cel-fichas">${alvo(html`<span>${relogio} Automação</span>`)}<span>${roteiro} Scripts</span><span>${chaves} Controles</span></div>
        ${linha(VERDE, balao, 'Enviar Mensagem')}</div>`) },
    { etapa: 'Escolher', titulo: 'Escolha Notificação', texto: 'Role a lista até a parte Apps e toque em Notificação, a do sino vermelho.',
      desenho: tela(html`<div class="cel-painel cel-painel--alto"><div class="cel-buscar">${icone('busca', 20)}<span class="cel-marca">${relogio} Automação</span></div>
        <h5>Apps</h5>${linha(AZUL, icone('camera', 18), 'Captura de Tela', 'Quando uma captura de tela for salva')}
        ${alvo(linha(VERMELHO, icone('sino', 18), 'Notificação', 'Quando eu receber uma notificação do app News'), 'bloco')}
        <h5>Potência</h5>${linha('#8E8E93', icone('aparelho', 18), 'Nível da Bateria', 'Quando o nível da bateria ultrapassar 50%')}</div>`) },
    { etapa: 'Escolher', titulo: 'Marque os seus bancos', texto: `Toque em App e marque ${nomes.length > 1 ? `os seus bancos: ${juntar(nomes)}` : nomes[0]}.`, aproximado: true,
      desenho: tela(html`${topo()}${blocoAviso(alvo(variavel('App')))}
        <div class="cel-lista">${meus.slice(0, 4).map((id) => html`<div>${selo(id)}<b>${BANCOS[id].nome}</b><i>${icone('pagar', 18)}</i></div>`)}</div>`) },
    { etapa: 'Escolher', titulo: 'Deixe passar só o que tem valor', texto: 'Toque na seta ao lado dos bancos, em Adicionar Filtro, troque Título por Mensagem e escreva R$. Assim códigos de acesso ficam de fora.', aproximado: true,
      copiar: [['Filtro', 'R$']],
      desenho: tela(html`${topo()}${blocoAviso(apps, html`<div class="cel-filtro">${alvo(html`<span class="cel-filtro__linha">${variavel('Mensagem')} contém ${variavel('R$')}</span>`, 'bloco')}</div>`)}`) },
    { etapa: 'Montar', titulo: 'Adicione a ação Texto', texto: 'Na busca de baixo, escreva Texto e toque na ação com esse nome.', aproximado: true,
      desenho: tela(html`${topo()}${blocoAviso(apps)}<div class="cel-painel">${buscar('Texto')}
        ${alvo(linha(AMARELO, icone('documento', 18), 'Texto'), 'bloco')}${linha(AMARELO, icone('documento', 18), 'Dividir Texto')}</div>`) },
    { etapa: 'Montar', titulo: 'Coloque o que a notificação diz', texto: 'Toque dentro do Texto e insira a variável Notificação três vezes, com uma barra | entre elas. Depois toque em cada uma e escolha: App, Título e Mensagem.', aproximado: true,
      copiar: [['Barra', '|']],
      desenho: tela(html`${topo()}${blocoAviso(apps)}<div class="cel-fio"></div>
        ${bloco(AMARELO, icone('documento', 18), 'Texto', alvo(html`<div class="cel-texto">${variavel('App')} | ${variavel('Título')} | ${variavel('Mensagem')}</div>`, 'bloco'))}
        <div class="cel-variaveis"><span>Notificação</span><span>Data Atual</span><span>Selecionar</span></div>`) },
    { etapa: 'Montar', titulo: 'Adicione a ação que envia', texto: 'Busque por URL e toque em Obter Conteúdo de URL.', aproximado: true,
      desenho: tela(html`${topo()}${bloco(AMARELO, icone('documento', 18), 'Texto', html`<div class="cel-texto">${variavel('App')} | ${variavel('Título')} | ${variavel('Mensagem')}</div>`)}<div class="cel-painel">${buscar('URL')}
        ${linha(AZUL, icone('clipe', 18), 'URL')}${alvo(linha(VERDE, icone('externo', 18), 'Obter Conteúdo de URL'), 'bloco')}</div>`) },
    { etapa: 'Montar', titulo: 'Cole o seu endereço', texto: 'Copie aqui, toque em URL na ação e cole. Não mostre este endereço a ninguém.', aproximado: true,
      copiar: [['Seu endereço', enderecoDaCaixa(dados)]],
      desenho: tela(html`${topo()}<div class="cel-fio"></div>${blocoUrl(alvo(variavel('URL')))}
        <div class="cel-balao">Colar</div>`) },
    { etapa: 'Montar', titulo: 'Troque para POST e JSON', texto: 'Toque na seta da ação para ver mais. Em Método, escolha POST. No corpo do pedido, escolha JSON.', aproximado: true,
      desenho: tela(html`${topo()}${blocoUrl(variavel('https://firestore…'), html`${alvo(campo('Método', variavel('POST')), 'bloco')}${campo('Cabeçalhos', icone('seta', 14))}${alvo(campo('Corpo do pedido', variavel('JSON')), 'bloco')}`)}`) },
    { etapa: 'Montar', titulo: 'Primeiro campo: fields', texto: 'Toque em Adicionar novo campo, escolha Dicionário e cole a chave.', aproximado: true, copiar: [['Chave', 'fields']],
      desenho: tela(html`${topo()}${blocoUrl(variavel('https://firestore…'), html`${campo('Corpo do pedido', variavel('JSON'))}${alvo(chave('fields', 'Dicionário', html`<span class="cel-itens">0 itens</span>`), 'bloco')}${novoCampo}`)}`) },
    { etapa: 'Montar', titulo: 'Dentro dele: texto', texto: 'Toque em 0 itens para entrar no fields. Adicione outro Dicionário, com esta chave.', aproximado: true, copiar: [['Chave', 'texto']],
      desenho: tela(html`${topo('', 'fields', false)}<div class="cel-bloco">${alvo(chave('texto', 'Dicionário', html`<span class="cel-itens">0 itens</span>`), 'bloco')}${novoCampo}</div>`) },
    { etapa: 'Montar', titulo: 'Dentro dele: stringValue', texto: 'Entre no texto do mesmo jeito. Agora adicione um campo do tipo Texto com esta chave e, no valor, escolha a variável Texto.', aproximado: true, copiar: [['Chave', 'stringValue']],
      desenho: tela(html`${topo('', 'texto', false)}<div class="cel-bloco">${alvo(chave('stringValue', 'Texto', variavel('Texto')), 'bloco')}${novoCampo}</div>
        <div class="cel-variaveis"><span>Texto</span><span>Notificação</span><span>Selecionar</span></div>`) },
    { etapa: 'Ligar', titulo: 'Dê o nome Vard', texto: 'Volte ao atalho, toque no nome lá em cima e em Renomear.',
      desenho: tela(html`${topo()}<div class="cel-menu">${alvo(html`<span>${icone('editar', 20)} Renomear</span>`, 'bloco')}<span>${moldura} Escolha Ícone</span><span>${duplicar} Duplicar</span><span>${pasta} Mover</span><hr><span>${icone('mais', 20)} Adicionar à Tela de Início</span></div>`) },
    { etapa: 'Ligar', titulo: 'Ligue a automação', texto: 'Ela pode nascer desligada: ligue a chave dela no alto do atalho. No botão i, em Privacidade, permita rodar com a tela bloqueada.', aproximado: true,
      desenho: tela(html`${topo('', 'Vard')}${bloco(VERMELHO, icone('sino', 18), html`<b>Automação</b>`, html`<div class="cel-campo"><span>Notificação de ${nomes[0]}${nomes.length > 1 ? '…' : ''}</span>${alvo(html`<span class="cel-chave-liga"></span>`)}</div>`)}
        <div class="cel-bloco">${campo('Permitir com a Tela Bloqueada', html`<span class="cel-chave-liga"></span>`)}</div>`) },
    { etapa: 'Ligar', titulo: 'Confira se chegou', texto: 'No Atalhos, toque em ▶ para rodar uma vez. Depois volte aqui e toque em Conferir.', abrir: true, aproximado: true,
      desenho: tela(html`${topo('', 'Vard')}${blocoAviso(apps)}<div class="cel-painel cel-painel--baixo">${buscar()}<div class="cel-botoes">${desfazer}${refazer}<em>i</em>${alvo(seguro('<svg viewBox="0 0 24 24" class="cel-tocar"><path d="M6 4.500v15a1 1 0 0 0 1.500.9l12.500-7.500a1 1 0 0 0 0-1.800L7.500 3.600A1 1 0 0 0 6 4.500z"/></svg>'), 'redondo')}</div></div>`) },
  ];
}

const ETAPAS = ['Criar', 'Escolher', 'Montar', 'Ligar'];

const copiavel = ([rotulo, texto]) => html`<div class="cheg-copia"><span><small>${rotulo}</small><code>${texto}</code></span>
  <button type="button" class="botao botao--vidro botao--p" data-copiar="${texto}" aria-label="Copiar ${rotulo.toLowerCase()}"><span class="rot">Copiar</span></button></div>`;

const lerLugar = (total) => Math.min(Math.max(Number(localStorage.getItem(LUGAR)) || 0, 0), total - 1);

/** O cartão do guia no passo em que a pessoa parou. */
export function guiaAtalhos(dados) {
  const passos = passosDoAtalho(dados);
  const n = lerLugar(passos.length);
  const p = passos[n];
  const ultimo = n === passos.length - 1;
  return html`<section class="guia" aria-label="Passo a passo do Atalhos">
    <div class="guia__etapas">${ETAPAS.map((e) => {
      const desta = passos.map((x, i) => (x.etapa === e ? i : -1)).filter((i) => i >= 0);
      const feito = Math.min(Math.max((n + 1 - desta[0]) / desta.length, 0), 1);
      return html`<button type="button" data-guia="${desta[0]}" class="${e === p.etapa ? 'ativa' : ''}" style="--feito:${feito}; flex-grow:${desta.length}"><i></i>${e}</button>`;
    })}</div>
    <div class="guia__fala" aria-live="polite"><small>Passo ${n + 1} de ${passos.length}</small><h2 tabindex="-1">${p.titulo}</h2><p>${p.texto}</p></div>
    ${(p.copiar || []).map(copiavel)}
    ${p.abrir ? html`<a class="botao botao--vidro botao--p guia__abrir" href="${ABRIR_ATALHOS}"><span class="rot">Abrir o Atalhos</span></a>` : ''}
    ${p.desenho}
    ${p.aproximado ? html`<p class="guia__nota">Desenho aproximado: algum nome pode mudar.</p>` : ''}
    <div class="guia__passar"><button type="button" class="botao botao--vidro" data-guia="${n - 1}" ${n ? '' : seguro('disabled')}>Voltar</button>
      ${ultimo ? html`<button type="button" class="botao botao--branco" data-testar>Conferir</button>` : html`<button type="button" class="botao botao--branco" data-guia="${n + 1}">Próximo</button>`}</div>
  </section>`;
}

export const irParaPasso = (n) => localStorage.setItem(LUGAR, String(n));
