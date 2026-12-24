// Calculadora de investimentos (dez/2026): quanto o dinheiro vira em cada
// aplicação comum, com as taxas do Banco Central consultadas na hora.
import { html, montar, $ } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valor, valorGrande } from '../ui/valores.js';
import { campoMoeda, campoNumero, formatarDigitacao } from '../ui/campos.js';
import { paraNumero, formatarNumero } from '../motor/dinheiro.js';
import { lerDataBR, nomeMesCurto } from '../motor/datas.js';
import { comparar } from '../motor/investimentos.js';
import { carregarTaxas, taxasGuardadas } from '../dados/taxas.js';
import { segmento } from '../ui/campos.js';
import { montarBolsa } from './bolsa.js';

// A simulação vale só enquanto o app está aberto (sessionStorage): passa por trocas de
// tela e pela atualização automática, e some quando a pessoa fecha o app.
const CHAVE = 'norte:investir';
const PADRAO = { inicial: 0, aporte: 0, meses: 12, cdb: 100, lci: 90, ipcaMais: 0, prefixado: 0 };
const PRAZOS = [[6, '6 meses'], [12, '1 ano'], [24, '2 anos'], [60, '5 anos'], [120, '10 anos']];
const TAXAS = [['selic', 'Selic', '% ao ano'], ['cdi', 'CDI', '% ao ano'], ['ipca', 'IPCA', 'em 12 meses'], ['poupanca', 'Poupança', '% ao mês']];

const lerForm = () => {
  try {
    localStorage.removeItem(CHAVE); // até dez/2026 ficava guardada para sempre
    return { ...PADRAO, ...JSON.parse(sessionStorage.getItem(CHAVE)) };
  } catch { return { ...PADRAO }; }
};
const guardarForm = (form) => { try { sessionStorage.setItem(CHAVE, JSON.stringify(form)); } catch { /* sem armazenamento: vale só nesta visita */ } };
const pct = (n, casas = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas === 4 ? 4 : casas });
// o IPCA é mensal: diz o mês; as outras, o dia
const curta = (data, k) => {
  const d = lerDataBR(data);
  if (!d) return '';
  return k === 'ipca' ? `até ${nomeMesCurto(d.getMonth())}/${d.getFullYear()}` : data.slice(0, 5);
};

let parte = 'renda'; // a parte aberta por último vale enquanto o app está aberto

/** A tela: renda fixa (a calculadora) ou bolsa. */
export function montarInvestimentos(alvo, dados) {
  montar(alvo, html`<div class="investimentos"><section class="extrato">
    <header class="extrato__topo"><h1 class="extrato__titulo">Investimentos</h1></header>
    <div class="inv-partes" aria-label="O que ver">${segmento('parte', [['renda', 'Renda fixa'], ['bolsa', 'Bolsa']], parte)}</div>
    <div data-parte></div>
  </section></div>`);
  const mostrar = () => (parte === 'bolsa' ? montarBolsa : montarCalculadora)($('[data-parte]', alvo), dados);
  $('.inv-partes', alvo).addEventListener('change', (e) => { parte = e.target.value; mostrar(); });
  mostrar();
}

function montarCalculadora(alvo) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  const form = lerForm();
  let taxas = taxasGuardadas();
  const aMao = {}; // taxas que a pessoa trocou nesta visita
  let consultando = true;

  const usadas = () => Object.fromEntries(TAXAS.map(([k]) => [k, aMao[k] ?? taxas[k]?.v]));

  const quadro = () => {
    const u = usadas();
    const datas = TAXAS.map(([k]) => taxas[k]?.data).filter(Boolean);
    const estado = consultando ? 'Consultando o Banco Central…'
      : taxas.falhou ? (datas.length ? 'Sem resposta do Banco Central agora. Valendo a última consulta.' : 'Sem resposta do Banco Central. Digite as taxas abaixo.')
        : 'Banco Central';
    return html`
    <div class="inv-cartao">
      <div class="inv-taxas__topo"><span class="suave" role="status">${estado}</span>
        <button type="button" class="inv-atualizar" data-atualizar ${consultando ? 'disabled' : ''}>${icone('repetir', 16)}<span class="rot">Atualizar</span></button></div>
      <dl class="inv-taxas">${TAXAS.map(([k, nome, unidade]) => html`
        <div><dt>${nome}</dt><dd><b>${Number.isFinite(u[k]) ? `${pct(u[k], k === 'poupanca' ? 4 : 2)}%` : '–'}</b><small>${unidade}</small><small>${aMao[k] !== undefined ? 'digitada' : curta(taxas[k]?.data, k)}</small></dd></div>`)}
      </dl>
    </div>`;
  };

  const resultado = () => {
    const lista = comparar({ ...form, taxas: usadas() });
    if (!form.inicial && !form.aporte) return html`<p class="inv-cartao inv-vazio suave">Diga quanto quer investir.</p>`;
    if (!lista.length) return html`<p class="inv-cartao inv-vazio suave">${consultando ? 'Buscando as taxas…' : 'Sem taxas para comparar.'}</p>`;
    const [melhor] = lista;
    const base = lista.find((i) => i.id === 'poupanca');
    return html`
    <div class="inv-cartao inv-melhor">
      <span class="suave">Rende mais: <b>${melhor.nome}</b></span>
      <div class="inv-melhor__valor">${valorGrande(melhor.liquido)}</div>
      <span class="suave">Você põe ${valor(melhor.investido)} e ganha <span class="entra">${valor(melhor.ganho)}</span>${base && base !== melhor ? html`, ${valor(melhor.liquido - base.liquido)} a mais que na poupança` : ''}.</span>
    </div>
    <ol class="inv-cartao inv-lista">${lista.map((i) => html`
      <li>
        <span class="inv-lista__nome"><b>${i.nome}</b><small>${i.regra}</small></span>
        <span class="inv-lista__fim"><b>${valor(i.liquido)}</b><small class="entra">+${valor(i.ganho)}</small></span>
        <span class="inv-lista__barra" aria-hidden="true"><i style="width:${(i.liquido / melhor.liquido) * 100}%"></i></span>
        ${i.ir + i.taxa >= 0.005 ? html`<small class="inv-lista__custo">Já sem ${i.ir ? html`${valor(i.ir)} de IR` : ''}${i.ir && i.taxa >= 0.005 ? ' e ' : ''}${i.taxa >= 0.005 ? html`${valor(i.taxa)} de custódia` : ''}</small>` : ''}
      </li>`)}
    </ol>`;
  };

  const chips = () => PRAZOS.map(([m, t]) => html`<button type="button" data-prazo="${m}" aria-pressed="${form.meses === m}">${t}</button>`);

  montar(raiz, html`
    <div data-quadro>${quadro()}</div>
    <form class="inv-cartao inv-form form-lanc" novalidate>
      ${campoMoeda('inicial', 'Quanto você tem para começar', form.inicial)}
      ${campoMoeda('aporte', 'Quanto vai guardar por mês', form.aporte)}
      ${campoNumero('meses', 'Por quanto tempo', form.meses, 'meses')}
      <div class="inv-prazos" data-prazos>${chips()}</div>
      <details class="inv-ajustes">
        <summary><span>Ajustar taxas</span>${icone('seta', 16)}</summary>
        <div class="inv-ajustes__campos">
          ${campoNumero('cdb', 'CDB paga', form.cdb, '% do CDI')}
          ${campoNumero('lci', 'LCI / LCA paga', form.lci, '% do CDI')}
          ${campoNumero('ipcaMais', 'Tesouro IPCA+', form.ipcaMais, '% + IPCA', { exemplo: 'hoje' })}
          ${campoNumero('prefixado', 'Tesouro Prefixado', form.prefixado, '% ao ano', { exemplo: 'hoje' })}
          ${TAXAS.map(([k, nome]) => campoNumero(`taxa-${k}`, nome, undefined, '%', { exemplo: 'auto' }))}
        </div>
        <a class="inv-link" href="https://www.tesourodireto.com.br/" target="_blank" rel="noopener">Ver as taxas do Tesouro Direto</a>
      </details>
    </form>
    <div data-resultado aria-live="polite">${resultado()}</div>
    <p class="inv-nota suave">Estimativa com as taxas de hoje até o fim do prazo. IR pela tabela regressiva; não conta taxa de corretora. Não é recomendação de investimento.</p>`);

  const redesenhar = () => {
    montar($('[data-resultado]', raiz), resultado());
    montar($('[data-prazos]', raiz), html`${chips()}`);
  };
  const tudo = () => { montar($('[data-quadro]', raiz), quadro()); redesenhar(); };

  async function buscar(forcar) {
    consultando = true;
    tudo();
    taxas = await carregarTaxas({ forcar });
    consultando = false;
    if (raiz.isConnected) tudo();
  }

  const formEl = $('form', raiz);
  formEl.addEventListener('submit', (e) => e.preventDefault());
  formEl.addEventListener('input', (e) => {
    const el = e.target;
    formatarDigitacao(el);
    const n = paraNumero(el.value);
    if (el.name.startsWith('taxa-')) {
      const k = el.name.slice(5);
      if (el.value.trim()) aMao[k] = n; else delete aMao[k];
      montar($('[data-quadro]', raiz), quadro());
    } else {
      form[el.name] = el.name === 'meses' ? Math.min(600, Math.max(1, Math.round(n) || 1)) : n;
      guardarForm(form);
    }
    redesenhar();
  });
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-prazo],[data-atualizar]');
    if (!b) return;
    if (b.dataset.prazo) {
      form.meses = Number(b.dataset.prazo);
      formEl.elements.meses.value = formatarNumero(form.meses).replace(/,00$/, '');
      guardarForm(form);
      redesenhar();
    } else buscar(true);
  });
  buscar(false);
}
