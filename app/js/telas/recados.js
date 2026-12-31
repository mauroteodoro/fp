// Problemas e sugestões: qualquer pessoa manda, sem se identificar (Ajustes e Comunidade),
// e só o dono do app lê, no Controle da Comunidade.
import { html, montar, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha, campoSegmento } from '../ui/campos.js';
import { dobra } from '../ui/dobra.js';
import { faltaInternet, semInternet } from '../ui/rede.js';
import { ehIOS, ehAndroid } from '../ui/aparelho.js';
import { dataBR } from '../motor/datas.js';
import { mandarRecado, listarRecados, mudarRecado } from '../dados/recados.js';

const TIPOS = { problema: 'Problema', sugestao: 'Sugestão' };
const EXEMPLO = { problema: 'O que aconteceu e em qual tela', sugestao: 'O que deixaria o Vard melhor' };
const MAXIMO = 1000; // o mesmo do servidor

// ---------- Mandar ----------

let rascunho = { tipo: 'problema', texto: '' }; // fechar sem querer não perde o que foi escrito

const formulario = () => html`<form class="form-lanc" data-form-recado novalidate>
  ${topoFolha('Problema ou sugestão')}
  ${campoSegmento('Você quer contar', 'tipo', Object.entries(TIPOS).map(([v, nome]) => [v, v === 'problema' ? 'Um problema' : 'Uma sugestão']), rascunho.tipo)}
  <label class="campo"><span>Conte com as suas palavras</span><textarea name="texto" rows="6" maxlength="${MAXIMO}" placeholder="${EXEMPLO[rascunho.tipo]}">${rascunho.texto}</textarea></label>
  <p class="rec-nota">${icone('cadeado', 18)}<span><b>É anônimo.</b> Quem cuida do Vard lê o texto e vê o tipo do aparelho e a semana, sem saber quem mandou. Por isso não dá para responder. Não escreva senhas nem dados pessoais.</span></p>
  <p class="login__erro" role="alert" hidden></p>
  <div class="folha__acoes"><button type="submit" class="botao botao--branco">Enviar</button></div>
</form>`;

export function abrirRecado() {
  const folha = abrirFolha(formulario(), { rotulo: 'Problema ou sugestão' });
  folha.corpo.addEventListener('input', (e) => {
    const form = e.target.form;
    if (!form) return;
    rascunho = { tipo: form.elements.tipo.value, texto: form.elements.texto.value };
    form.elements.texto.placeholder = EXEMPLO[rascunho.tipo];
    form.querySelector('.login__erro').hidden = true;
  });
  folha.corpo.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target, botao = form.querySelector('[type=submit]'), erro = form.querySelector('.login__erro');
    const dizer = (t) => { erro.textContent = t; erro.hidden = false; };
    if (botao.disabled) return;
    if (!rascunho.texto.trim()) { dizer('Escreva o que aconteceu ou a sua ideia.'); form.elements.texto.focus(); return; }
    if (faltaInternet('Precisa de internet para enviar.')) return;
    botao.disabled = true;
    try { await mandarRecado({ tipo: rascunho.tipo, texto: rascunho.texto.trim(), aparelho: ehIOS() ? 'iPhone' : ehAndroid() ? 'Android' : 'Computador' }); } catch (x) {
      console.warn('Vard: recado', x?.message);
      dizer(x.codigo === 'muitos' ? 'Você já mandou vários hoje. Tente de novo amanhã.' : 'Não foi enviado. Tente de novo daqui a pouco.');
      botao.disabled = false;
      return;
    }
    rascunho = { tipo: 'problema', texto: '' };
    avisar('Enviado. Obrigado por ajudar!', 'sucesso');
    folha.fechar();
  });
}

// ---------- Ler (só o dono) ----------

const semana = (r) => `semana de ${dataBR(new Date(`${r.semana}T12:00:00`))}`;
const linha = (r) => html`<li><button type="button" class="rec-linha" data-ler-recado="${r.id}">
  <span class="rec-linha__txt"><small><em class="rec-tipo rec-tipo--${r.tipo}">${TIPOS[r.tipo]}</em>${semana(r)}</small><span>${r.texto}</span></span>${icone('seta', 16)}</button></li>`;
const lista = (rs) => html`<ul class="com-lista">${rs.map(linha)}</ul>`;

const painel = (recados) => {
  const abertos = recados.filter((r) => !r.resolvido), prontos = recados.filter((r) => r.resolvido);
  return html`<h2 class="cat-sub">Problemas e sugestões <small>só você vê</small></h2>
    ${abertos.length ? lista(abertos) : html`<p class="rec-vazio">${prontos.length ? 'Nada em aberto.' : 'Nenhum recado ainda. O que as pessoas mandarem aparece aqui, sem o nome delas.'}</p>`}
    ${prontos.length ? dobra('recados-resolvidos', 'Resolvidos', prontos.length, lista(prontos), 'rec-prontos') : ''}`;
};

const recadoInteiro = (r) => html`${topoFolha(TIPOS[r.tipo])}
  <p class="rec-texto">${r.texto}</p>
  <p class="suave pequeno">${[r.aparelho, semana(r)].filter(Boolean).join(', ')}</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-mudar="${r.resolvido ? 'reabrir' : 'resolver'}">${r.resolvido ? 'Voltar para aberto' : 'Marcar como resolvido'}</button>
    <button type="button" class="botao botao--fantasma botao--perigo" data-apagar-recado>Apagar</button>
  </div>`;
const avisoApagar = html`${topoFolha('Apagar')}
  <p class="folha__titulo">Apagar este recado?</p>
  <p class="suave">Ele sai para sempre.</p>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-folha-volta>Manter</button>
    <button type="button" class="botao botao--fantasma botao--perigo" data-mudar="apagar">Apagar</button>
  </div>`;

function lerRecado(r, aoMudar) {
  const folha = abrirFolha(recadoInteiro(r), {
    rotulo: TIPOS[r.tipo],
    aoClicar: async (e) => {
      const b = e.target.closest('button');
      if (b?.hasAttribute('data-folha-volta')) folha.voltar();
      else if (b?.hasAttribute('data-apagar-recado')) folha.avancar(avisoApagar);
      else if (b?.dataset.mudar) {
        b.disabled = true;
        try { await mudarRecado(r.id, b.dataset.mudar); } catch (erro) {
          console.warn('Vard: recados', erro?.message);
          avisar(semInternet() ? 'Sem internet agora. Nada mudou.' : 'Não deu certo agora. Tente de novo.', 'erro');
          b.disabled = false;
          return;
        }
        avisar({ resolver: 'Marcado como resolvido.', reabrir: 'Voltou para aberto.', apagar: 'Recado apagado.' }[b.dataset.mudar], 'sucesso');
        folha.fechar();
        aoMudar();
      }
    },
  });
}

/** Os recados dentro do Controle. Não dependem do cadastro do Firebase: aparecem mesmo se a lista de pessoas falhar. */
export function montarRecados(alvo) {
  let recados = [];
  async function carregar() {
    try { recados = await listarRecados(); } catch (erro) {
      console.warn('Vard: recados', erro?.message);
      montar(alvo, html`<h2 class="cat-sub">Problemas e sugestões <small>só você vê</small></h2>
        <div class="rec-vazio"><p>Não deu para abrir os recados agora.</p><button type="button" class="botao botao--vidro botao--p" data-recados-de-novo>Tentar de novo</button></div>`);
      return;
    }
    montar(alvo, painel(recados));
  }
  alvo.addEventListener('click', (e) => {
    if (e.target.closest('[data-recados-de-novo]')) { carregar(); return; }
    const r = recados.find((x) => x.id === e.target.closest('[data-ler-recado]')?.dataset.lerRecado);
    if (r) lerRecado(r, carregar);
  });
  carregar();
}
