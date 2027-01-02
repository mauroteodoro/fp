// A conversa com o assistente como lista de falas: qual é o assunto da mesa, o que
// vai para a IA e como ela fica guardada para voltar depois. Sem DOM.
import { semAcento } from './assistente.js';

const FALAS = 8;        // quantas voltam para a IA
const FALA = 700;       // quanto das últimas
const PERTO = 3;        // quantas são as últimas
const LONGE = 280;      // e quanto das de antes
const GUARDADAS = 20;   // conversas no aparelho
const DE_CADA = 60;     // falas de cada conversa
const RECENTE = 4;      // depois disso, só se fala do lançamento dizendo qual é

const EM_ABERTO = (f) => !f.estado;

/**
 * O lançamento de que se está falando: { i, rascunho } ou { i, transferencia } à espera
 * de confirmar, ou { i, id } do que já está no extrato (com `pendente`, a mudança proposta).
 * null se não há. `longe`: já se falou de outra coisa depois.
 */
export function assuntoDaMesa(falas) {
  for (let i = falas.length - 1; i >= 0; i--) {
    const f = falas[i], longe = falas.length - 1 - i >= RECENTE;
    if (EM_ABERTO(f) && f.rascunho) return { i, longe, rascunho: f.rascunho };
    if (EM_ABERTO(f) && f.proposta?.acao === 'transferir') return { i, longe, transferencia: f.proposta.f };
    if (EM_ABERTO(f) && f.proposta) return { i, longe, id: f.proposta.id, pendente: f.proposta };
    if (f.estado === 'salvo') return f.id ? { i, longe, id: f.id } : null; // apagado: não há mais do que falar
  }
  return null;
}

const ESTADOS = { salvo: 'confirmado e salvo no extrato', cancelado: 'a pessoa cancelou', trocado: 'trocado pelo seguinte' };

/** O que vai para a IA: as falas e, junto da resposta, o que a pessoa viu na tela. */
export function mensagensDe(falas) {
  const ditas = falas.filter((f) => f.texto).slice(-FALAS);
  const cabe = (i) => (i >= ditas.length - PERTO ? FALA : LONGE);
  const lista = ditas.map((f, i) => (f.de === 'voce' ? { role: 'user', content: i >= ditas.length - PERTO ? f.texto : f.texto.slice(0, LONGE) }
    : { role: 'assistant', content: `${f.texto.slice(0, cabe(i))}${f.resumo ? `\n[Na tela: ${f.resumo.slice(0, 400)}. ${f.estado ? ESTADOS[f.estado] : 'esperando a pessoa confirmar'}${f.estado === 'salvo' && f.id ? `, id ${f.id}` : ''}]` : ''}` }));
  while (lista.length && lista[0].role !== 'user') lista.shift(); // começa por quem perguntou
  return lista;
}

/** O nome da conversa na lista: a primeira coisa que a pessoa disse. */
export const tituloDaConversa = (falas) => {
  const t = (falas.find((f) => f.de === 'voce')?.texto || '').replace(/\s+/g, ' ').trim();
  return t.length > 60 ? `${t.slice(0, 57).replace(/\s\S*$/, '')}…` : t;
};

/** Só o que serve para reler e continuar: do que já foi decidido fica o resumo. */
const enxugar = (f) => {
  const { de, texto, resumo, estado, acao, qual, id, tom } = f;
  return { de, texto, ...(f.marca ? { marca: f.marca } : {}), ...(f.ia ? { ia: true, ...(tom ? { tom } : {}) } : {}), ...(resumo ? { resumo } : {}), ...(estado ? { estado, ...(acao ? { acao } : {}), ...(qual ? { qual } : {}) } : {}), ...(id ? { id } : {}), ...(!estado && f.rascunho ? { rascunho: f.rascunho } : {}), ...(!estado && f.proposta ? { proposta: f.proposta } : {}), ...(f.escolher ? { escolher: f.escolher } : {}) };
};

/** A lista guardada com esta conversa no alto; a que não teve nenhuma pergunta não entra. */
export function guardarConversa(lista, { id, falas }, agora = Date.now()) {
  if (!falas.some((f) => f.de === 'voce')) return lista;
  return [{ id, em: agora, titulo: tituloDaConversa(falas), falas: falas.slice(-DE_CADA).map(enxugar) }, ...lista.filter((c) => c.id !== id)].slice(0, GUARDADAS);
}

const igual = (t) => semAcento(t).replace(/[^a-z0-9%]+/g, ' ').trim();
/** "E em março?", "explica isso": a resposta depende do que veio antes. */
const DEPENDE = /^(e|mas|entao|sim|nao|ok|certo|quero|pode)\b|\b(isso|isto|disso|nisso|aquilo|ele|ela|eles|elas|dele|dela|outr[oa])\b/;
/**
 * A IA já respondeu esta mesma pergunta em outra conversa, no mesmo dia, com os mesmos
 * números (`marca`, motor/emdia.js) e no mesmo tom? Então a resposta serve, sem gastar de
 * novo. Só vale a que abriu a conversa: no meio, ela dependia do que veio antes.
 */
export function respostaGuardada(lista, pergunta, { marca, tom, atual }) {
  const q = igual(pergunta);
  if (q.split(' ').length < 3 || DEPENDE.test(q)) return '';
  for (const c of lista) {
    if (c.id === atual) continue;
    const i = c.falas.findIndex((f) => f.de === 'voce'), r = c.falas[i + 1];
    if (i < 0 || igual(c.falas[i].texto) !== q || !r?.ia || r.marca !== marca || r.tom !== tom || r.resumo || r.estado || r.rascunho || r.proposta) continue;
    return r.texto;
  }
  return '';
}
