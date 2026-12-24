// Taxas de referência direto do Banco Central (SGS, API pública, sem chave).
// O app busca sozinho: ao abrir, ao voltar depois de horas ou em outro dia, e de
// novo quando a busca falha. Nenhuma taxa muda ao longo do dia (CDI e poupança por
// dia útil, IPCA por mês, Selic quando o Copom decide), por isso não há botão.
// A última consulta fica no aparelho; sem rede a tela usa ela e diz de quando é.
// Nenhum valor de taxa fica escrito no código.

import { lerDataBR, dataBR } from '../motor/datas.js';

/** Séries do SGS: Selic meta, CDI anualizado (base 252), IPCA 12 meses e poupança no mês. */
export const SERIES = { selic: 432, cdi: 4389, ipca: 13522, poupanca: 195 };
const NOMES = Object.keys(SERIES);
const CHAVE = 'norte:taxas';
const VALIDADE = 3 * 60 * 60 * 1000;
const LIMITE = 9000; // por consulta
const PRAZO = 20000; // depois disso não insiste mais nesta rodada
const TENTATIVAS = 5;
const ESPERA = 30 * 1000; // da primeira rodada com falha até a seguinte; vai dobrando
const RONDA = 15 * 60 * 1000;
// com "ultimos/1" a série do IPCA respondia 304 sem conteúdo; pedir dois e usar o mais novo
// (a ordem da resposta muda de uma série para outra)
const endereco = (n) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados/ultimos/2?formato=json`;
const pausa = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

export function taxasGuardadas() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}

async function consultar(serie) {
  const parar = new AbortController();
  const limite = setTimeout(() => parar.abort(), LIMITE);
  try {
    // no-store: a página de erro do BCB vem com "guarde por 15 minutos"
    const r = await fetch(endereco(serie), { signal: parar.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(`BCB ${r.status}`);
    const [item] = (await r.json()).sort((a, b) => lerDataBR(b.data) - lerDataBR(a.data));
    const v = Number(item?.valor);
    if (!item || !Number.isFinite(v)) throw new Error('BCB sem valor');
    // a meta Selic vem datada até a próxima reunião do Copom: mostra no máximo hoje
    const hoje = new Date();
    const data = lerDataBR(item.data) > hoje ? dataBR(hoje) : item.data;
    return { v, data };
  } finally { clearTimeout(limite); }
}

/** O BCB às vezes devolve uma página de erro no lugar do número; a consulta seguinte costuma vir certa. */
async function insistir(serie) {
  const inicio = Date.now();
  for (let n = 1; ; n++) {
    try { return await consultar(serie); } catch (e) {
      if (n >= TENTATIVAS || Date.now() - inicio > PRAZO) throw e;
      await pausa(400 * n);
    }
  }
}

/** `em` só anda quando as quatro respondem; `faltam` são as que não responderam agora. */
let estado = { ...taxasGuardadas(), consultando: false, faltam: [] };
const ouvintes = new Set();
const mudar = (novo) => { estado = { ...estado, ...novo }; ouvintes.forEach((f) => f(estado)); };

/** { selic, cdi, ipca, poupanca, em, consultando, faltam }, cada taxa como { v, data }. */
export const taxasAgora = () => estado;

/** Chama `f` a cada mudança; devolve a função que para de ouvir. */
export function aoMudarTaxas(f) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

let falhasSeguidas = 0;
let proxima = 0;

export async function atualizarTaxas() {
  if (estado.consultando) return;
  clearTimeout(proxima);
  mudar({ consultando: true });
  const respostas = await Promise.allSettled(NOMES.map((k) => insistir(SERIES[k])));
  const novas = {};
  const faltam = [];
  respostas.forEach((r, i) => { if (r.status === 'fulfilled') novas[NOMES[i]] = r.value; else faltam.push(NOMES[i]); });
  if (!faltam.length) novas.em = Date.now();
  falhasSeguidas = faltam.length ? falhasSeguidas + 1 : 0;
  try { localStorage.setItem(CHAVE, JSON.stringify({ ...taxasGuardadas(), ...novas })); } catch { /* sem espaço: segue só na tela */ }
  mudar({ ...novas, consultando: false, faltam });
  agendar();
}

const velhas = () => !estado.em || estado.faltam.length > 0 || Date.now() - estado.em > VALIDADE
  || new Date(estado.em).toDateString() !== new Date().toDateString();
/** Só gasta rede com o app à vista; escondido, a volta dele confere. */
const conferir = () => { if (!document.hidden && velhas()) atualizarTaxas(); else agendar(); };

function agendar() {
  clearTimeout(proxima);
  proxima = setTimeout(conferir, falhasSeguidas ? Math.min(RONDA, ESPERA * 2 ** (falhasSeguidas - 1)) : RONDA);
}

let ligadas = false;
/** Busca agora, sem segurar a abertura, e segue mantendo as taxas em dia. */
export function ligarTaxas() {
  if (ligadas) return; // sair e entrar de novo na conta passa por aqui outra vez
  ligadas = true;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(); });
  addEventListener('online', conferir);
  atualizarTaxas();
}
