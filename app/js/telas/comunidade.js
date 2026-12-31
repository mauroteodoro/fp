// Comunidade (em Ajustes): quantas pessoas usam o Vard. Cada uma é uma pedra do marco,
// e a de quem está vendo fica em destaque. Para o dono do app, a mesma tela ganha embaixo
// o controle: quem são, congelar e apagar. Quem decide se é o dono é o servidor.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { avatar } from '../ui/avatar.js';
import { confirmarComPin } from '../ui/bloqueio.js';
import { semInternet } from '../ui/rede.js';
import { nomeMes, dataBR } from '../motor/datas.js';
import { montarRecados } from './recados.js';
import { contarPessoas, listarPessoas, congelarPessoa, apagarPessoa } from '../dados/pessoas.js';

const DIA = 864e5;
const PEDRAS = 45; // mais que isso não cabe bem na tela; o número diz o total
const num = (n) => n.toLocaleString('pt-BR');

// ---------- Para todos ----------

/** As pedras, de baixo para cima; cada uma com largura e tombo próprios, sempre os mesmos. */
function marco({ total, lugar }) {
  const n = Math.min(total, PEDRAS);
  const minha = lugar ? Math.min(lugar, n) : 0;
  return html`<div class="com-marco" aria-hidden="true">${Array.from({ length: n }, (_, i) => html`<i class="${i + 1 === minha ? 'minha' : ''}" style="--l:${26 + ((i * 17) % 5) * 4}px;--g:${((i * 13) % 7) - 3}deg;--i:${i}"></i>`)}</div>`;
}

const mesDe = (t) => { const d = new Date(t); return `${nomeMes(d.getMonth()).toLowerCase()} de ${d.getFullYear()}`; };

const contagem = (c) => html`<div class="com-conta">
    ${marco(c)}
    <p class="com-conta__n"><span>Já somos</span><b data-total>${num(c.total)}</b><span>${c.total === 1 ? 'pessoa no Vard' : 'pessoas no Vard'}</span></p>
  </div>
  <div class="com-fatos">
    ${c.lugar ? html`<p><b>${icone('pagar', 22)}</b><span>Você faz parte desde ${mesDe(c.desde)}. A pedra dourada é a sua.</span></p>` : ''}
    <p><b>${num(c.novas)}</b><span>${c.novas === 1 ? 'chegou' : 'chegaram'} nos últimos 30 dias.</span></p>
  </div>`;

/** O número sobe até o total, uma vez. */
function subir(el, total) {
  if (total < 3 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const inicio = performance.now(), dura = 900;
  const passo = (t) => {
    if (!el.isConnected) return;
    const p = Math.min(1, Math.max(0, t - inicio) / dura);
    el.textContent = num(Math.round(total * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

const semContagem = (texto, denovo = true) => html`<div class="com-conta com-conta--sem"><p>${texto}</p>${denovo ? html`<button type="button" class="botao botao--vidro botao--p" data-de-novo><span class="rot">Tentar de novo</span></button>` : ''}</div>`;

// ---------- Só para o dono ----------

const meiaNoite = (t) => new Date(t).setHours(0, 0, 0, 0);
function quando(t) {
  if (!t) return 'nunca';
  const dias = Math.round((meiaNoite(Date.now()) - meiaNoite(t)) / DIA);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : dias < 30 ? `há ${dias} dias` : `em ${dataBR(new Date(t))}`;
}
const nova = (p) => Date.now() - p.criada < 7 * DIA;
const nomeDe = (p) => p.nome || p.email.split('@')[0] || 'Sem nome';

const linhaPessoa = (p) => html`<li><button type="button" class="com-pessoa${p.congelada ? ' com-pessoa--parada' : ''}" data-pessoa="${p.uid}">
  ${avatar({ perfil: { nome: nomeDe(p) } })}
  <span class="com-pessoa__txt"><b>${nomeDe(p)}</b><small>${p.email || 'sem e-mail'}</small></span>
  <small class="com-pessoa__lado">${p.eu ? 'Você' : p.congelada ? 'Congelada' : nova(p) ? html`<em>Nova</em>` : ''}</small>${icone('seta', 16)}</button></li>`;

const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function listaDe(pessoas, busca) {
  const alvo = semAcento(busca.trim());
  const achadas = pessoas.filter((p) => !alvo || semAcento(`${nomeDe(p)} ${p.email}`).includes(alvo));
  return achadas.length ? html`<ul class="com-lista">${achadas.map(linhaPessoa)}</ul>` : html`<p class="suave pequeno com-nada">Ninguém com esse nome ou e-mail.</p>`;
}

const controle = (pessoas) => {
  const paradas = pessoas.filter((p) => p.congelada).length;
  const numero = (n, nome) => html`<p><b>${num(n)}</b><span>${nome}</span></p>`;
  return html`<h2 class="cat-sub">Controle <small>só você vê</small></h2>
    <div class="com-numeros">
      ${numero(pessoas.filter(nova).length, 'novas em 7 dias')}
      ${numero(pessoas.filter((p) => !p.congelada && Date.now() - p.usou < 7 * DIA).length, 'usaram em 7 dias')}
      ${numero(paradas, paradas === 1 ? 'congelada' : 'congeladas')}
    </div>
    ${pessoas.length > 6 ? html`<label class="campo com-busca"><input type="search" aria-label="Buscar pessoa" data-busca placeholder="Buscar por nome ou e-mail" autocomplete="off" autocapitalize="off"></label>` : ''}
    <div data-lista>${listaDe(pessoas, '')}</div>`;
};

const FALTA_CHAVE = html`<h2 class="cat-sub">Controle <small>só você vê</small></h2>
  <div class="com-chave"><p><b>Falta ligar o Vard ao cadastro do Firebase</b></p>
    <ol><li>No Firebase, abra Configurações do projeto, Contas de serviço, e toque em Gerar nova chave privada. Baixa um arquivo.</li>
      <li>Na Cloudflare, abra o app, Configurações, Variáveis e segredos. Adicione um segredo com o nome <b>FIREBASE_ADMIN</b> e cole nele todo o conteúdo do arquivo.</li>
      <li>Apague o arquivo do computador. Ele abre o banco inteiro: não mande a ninguém.</li></ol></div>`;

const ENTRA = { google: 'Google', senha: 'E-mail e senha' };
/** Quando já dá para apagar (número do dia), ou null se não está congelada. */
const podeApagarEm = (p, espera) => (p.congeladaEm ? p.congeladaEm + espera * DIA : null);

const ficha = (p, espera) => {
  const linha = (nome, valor) => html`<div><dt>${nome}</dt><dd>${valor}</dd></div>`;
  const libera = podeApagarEm(p, espera);
  const pode = libera && Date.now() >= libera;
  return html`${topoFolha(nomeDe(p))}
    <dl class="com-ficha">
      ${linha('E-mail', p.email || 'sem e-mail')}
      ${linha('E-mail confirmado', p.confirmado ? 'Sim' : 'Não')}
      ${linha('Entra com', p.entra.map((e) => ENTRA[e]).join(' e ') || 'Não informado')}
      ${linha('Cadastro', dataBR(new Date(p.criada)))}
      ${linha('Último uso', quando(p.usou))}
      ${p.congelada ? linha('Congelada', p.congeladaEm ? `desde ${dataBR(new Date(p.congeladaEm))}` : 'Sim') : ''}
    </dl>
    ${p.eu ? html`<p class="suave pequeno">Esta é a sua conta. Ela não pode ser congelada nem apagada por aqui.</p>` : html`<div class="folha__acoes">
      ${p.congelada ? html`<button type="button" class="botao botao--branco" data-descongelar>Descongelar</button>
        ${pode ? html`<button type="button" class="botao botao--fantasma botao--perigo" data-apagar-pessoa>Apagar a conta</button>`
        : html`<p class="suave pequeno">${libera ? `Dá para apagar a partir de ${dataBR(new Date(libera))}: a conta precisa ficar ${espera} dias congelada antes, para nada sair por engano.` : 'Para poder apagar, descongele e congele de novo por aqui.'}</p>`}`
      : html`<button type="button" class="botao botao--vidro" data-congelar>Congelar o acesso</button>
        <p class="suave pequeno">Para apagar uma conta, primeiro é preciso congelar e esperar ${espera} dias.</p>`}
    </div>`}`;
};

const avisoCongelar = (p) => html`${topoFolha('Congelar o acesso')}
  <p class="folha__titulo">Congelar ${nomeDe(p)}?</p>
  <p class="suave">A pessoa sai do app em até uma hora e não consegue entrar. Os dados dela ficam guardados, e você pode descongelar quando quiser.</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-folha-volta>Deixar como está</button>
    <button type="button" class="botao botao--fantasma botao--perigo" data-congelar-sim>Congelar</button>
  </div>`;

const avisoApagar = (p) => html`${topoFolha('Apagar a conta')}
  <form class="form-lanc" data-form-apagar novalidate>
    <p class="folha__titulo">Isso não tem volta</p>
    <p class="suave">Saem para sempre o acesso e tudo o que ${nomeDe(p)} registrou no Vard. Para confirmar, digite o e-mail da pessoa: <b class="com-email">${p.email}</b></p>
    <label class="campo"><span>E-mail da pessoa</span><input name="email" type="email" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <p class="login__erro" role="alert" hidden></p>
    <div class="folha__acoes">
      <button type="button" class="botao botao--branco" data-folha-volta>Manter a conta</button>
      <button type="submit" class="botao botao--fantasma botao--perigo" disabled>Apagar para sempre</button>
    </div>
  </form>`;

function abrirPessoa(p, espera, aoMudar) {
  const falhou = (erro) => { console.warn('Vard: controle', erro?.message); avisar(semInternet() ? 'Sem internet agora. Nada mudou.' : 'Não deu certo agora. Tente de novo.', 'erro'); };
  const mudar = async (botao, congelar) => {
    botao.disabled = true;
    try { await congelarPessoa(p.uid, congelar); } catch (erro) { falhou(erro); botao.disabled = false; return; }
    avisar(congelar ? 'Acesso congelado.' : 'Acesso liberado.', 'sucesso');
    folha.fechar();
    aoMudar();
  };
  const folha = abrirFolha(ficha(p, espera), {
    rotulo: nomeDe(p),
    aoClicar: (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-folha-volta')) folha.voltar();
      else if (b.hasAttribute('data-congelar')) folha.avancar(avisoCongelar(p));
      else if (b.hasAttribute('data-congelar-sim')) mudar(b, true);
      else if (b.hasAttribute('data-descongelar')) mudar(b, false);
      else if (b.hasAttribute('data-apagar-pessoa')) folha.avancar(avisoApagar(p));
    },
  });
  const confere = (form) => form.email.value.trim().toLowerCase() === p.email.toLowerCase();
  folha.corpo.addEventListener('input', (e) => {
    const form = e.target.closest('[data-form-apagar]');
    if (form) form.querySelector('[type=submit]').disabled = !confere(form);
  });
  folha.corpo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, botao = form.querySelector('[type=submit]'), erro = form.querySelector('.login__erro');
    if (!confere(form) || botao.disabled) return;
    botao.disabled = true;
    if (!await confirmarComPin(`Para apagar a conta de ${nomeDe(p)}`)) { botao.disabled = false; avisar('Nada foi apagado.'); return; }
    if (!form.isConnected) return; // fechou a janela enquanto confirmava: desistiu
    botao.textContent = 'Apagando…';
    try { await apagarPessoa(p.uid, form.email.value); } catch (x) {
      console.warn('Vard: apagar pessoa', x?.message);
      erro.textContent = 'Não terminou de apagar. Parte dos dados pode ter saído, e a conta continua congelada. Tente de novo.';
      erro.hidden = false;
      botao.textContent = 'Apagar para sempre';
      botao.disabled = false;
      return;
    }
    avisar('Conta apagada.', 'sucesso');
    folha.fechar();
    aoMudar();
  });
}

// ---------- A tela ----------

/** O próximo passo de quem vê: chamar alguém. Só o endereço do app vai junto, nada da pessoa. */
async function convidar() {
  const url = new URL('./', location.href.split('#')[0]).href;
  try {
    if (navigator.share) await navigator.share({ title: 'Vard', text: 'Estou organizando meu dinheiro no Vard. É grátis.', url });
    else { await navigator.clipboard.writeText(url); avisar('Link copiado. É só mandar para quem quiser.', 'sucesso'); }
  } catch (e) { if (e?.name !== 'AbortError') avisar(`O endereço é ${url}`); }
}

export function montarComunidade(alvo) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  montar(raiz, html`<section class="extrato com">
    <header class="extrato__topo"><h1 class="extrato__titulo">Comunidade</h1></header>
    <div class="com-todos" data-todos></div>
    <button type="button" class="botao botao--branco com-convite" data-convidar><span class="rot">Convidar alguém</span></button>
    <button type="button" class="com-recado" data-recado><span><b>Teve um problema ou uma ideia?</b><small>Conte sem se identificar</small></span>${icone('seta', 16)}</button>
    <section class="com-controle" data-recados hidden></section>
    <section class="com-controle" data-controle hidden></section>
  </section>`);
  raiz.querySelector('[data-convidar]').addEventListener('click', convidar);
  const todos = raiz.querySelector('[data-todos]');
  const area = raiz.querySelector('[data-controle]');
  let pessoas = [], espera = 0;

  function carregarRecados() {
    const lugar = raiz.querySelector('[data-recados]');
    if (!lugar.hidden) return; // já abertos: eles se atualizam sozinhos
    lugar.hidden = false;
    montarRecados(lugar);
  }

  async function carregarControle() {
    area.hidden = false;
    if (!area.childElementCount) montar(area, html`<div class="norte-carregando" role="status"><span class="giro"></span></div>`);
    const busca = area.querySelector('[data-busca]')?.value || '';
    try { ({ pessoas, espera } = await listarPessoas()); } catch (erro) {
      console.warn('Vard: controle', erro?.message);
      montar(area, erro.codigo === 'chave' ? FALTA_CHAVE : semContagem('Não deu para abrir o controle agora.'));
      return;
    }
    montar(area, controle(pessoas));
    const campo = area.querySelector('[data-busca]');
    if (campo && busca) { campo.value = busca; montar(area.querySelector('[data-lista]'), listaDe(pessoas, busca)); }
  }

  async function carregar({ animar = true } = {}) {
    if (animar) montar(todos, html`<div class="com-conta com-conta--sem" role="status" aria-label="Contando"><span class="giro"></span></div>`);
    let c;
    try { c = await contarPessoas(); } catch (erro) {
      console.warn('Vard: comunidade', erro?.message);
      montar(todos, erro.codigo === 'chave' ? semContagem('A contagem chega em breve.', false) : semContagem(semInternet() ? 'Sem internet, não dá para contar agora.' : 'Não deu para contar agora.'));
      if (erro.dono) carregarRecados();
      if (erro.dono && erro.codigo === 'chave') { area.hidden = false; montar(area, FALTA_CHAVE); }
      return;
    }
    montar(todos, contagem(c));
    if (animar) { todos.classList.add('com-todos--chega'); subir(todos.querySelector('[data-total]'), c.total); } else todos.classList.remove('com-todos--chega');
    if (c.dono) { carregarRecados(); carregarControle(); }
  }

  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-de-novo]')) { carregar(); return; }
    const b = e.target.closest('[data-pessoa]');
    const p = b && pessoas.find((x) => x.uid === b.dataset.pessoa);
    if (p) abrirPessoa(p, espera, () => carregar({ animar: false }));
  });
  raiz.addEventListener('input', (e) => {
    if (e.target.matches('[data-busca]')) montar(area.querySelector('[data-lista]'), listaDe(pessoas, e.target.value));
  });
  carregar();
}
