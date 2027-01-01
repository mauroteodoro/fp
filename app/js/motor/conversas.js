// A conversa com o assistente como lista de falas: qual é o assunto da mesa, o que
// vai para a IA e como ela fica guardada para voltar depois. Sem DOM.

const FALAS = 10;       // quantas voltam para a IA
const FALA = 700;       // e quanto de cada uma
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
  const lista = falas.filter((f) => f.texto).map((f) => (f.de === 'voce' ? { role: 'user', content: f.texto }
    : { role: 'assistant', content: `${f.texto.slice(0, FALA)}${f.resumo ? `\n[Na tela: ${f.resumo.slice(0, 400)}. ${f.estado ? ESTADOS[f.estado] : 'esperando a pessoa confirmar'}${f.estado === 'salvo' && f.id ? `, id ${f.id}` : ''}]` : ''}` }))
    .slice(-FALAS);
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
  const { de, texto, resumo, estado, acao, qual, id } = f;
  return { de, texto, ...(f.marca ? { marca: f.marca } : {}), ...(f.ia ? { ia: true } : {}), ...(resumo ? { resumo } : {}), ...(estado ? { estado, ...(acao ? { acao } : {}), ...(qual ? { qual } : {}) } : {}), ...(id ? { id } : {}), ...(!estado && f.rascunho ? { rascunho: f.rascunho } : {}), ...(!estado && f.proposta ? { proposta: f.proposta } : {}), ...(f.escolher ? { escolher: f.escolher } : {}) };
};

/** A lista guardada com esta conversa no alto; a que não teve nenhuma pergunta não entra. */
export function guardarConversa(lista, { id, falas }, agora = Date.now()) {
  if (!falas.some((f) => f.de === 'voce')) return lista;
  return [{ id, em: agora, titulo: tituloDaConversa(falas), falas: falas.slice(-DE_CADA).map(enxugar) }, ...lista.filter((c) => c.id !== id)].slice(0, GUARDADAS);
}
