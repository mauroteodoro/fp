// A ordem em que o assistente tenta entender, antes de chamar a IA:
//   1. a pergunta como veio; 2. o que a IA já ensinou para esta mesma pergunta;
//   3. o pedido desmontado em peças (pedidos.js); 4. a pergunta com as gírias e abreviações trocadas (traduzir.js);
//   5. as regras aprendidas e as de fábrica, pelo sentido (aprender.js).
// Só vale quando o app tem a conta exata; senão, `certo` vem falso e a IA entra.
import { responder, semAcento } from './assistente.js';
import { recordar, ehRecusada } from './aprender.js';
import { traduzir } from './traduzir.js';
import { lerPedido, passaDoApp } from './pedidos.js';
import { falaDele, semConversa } from './conversa.js';

/** Tem valor, mas é pergunta: não vira lançamento. */
const PERGUNTA = /^\W*(?:quero saber (?:se )?|\w+,? )?(da (?:pra|para)|posso|quant[oa]s?|qual|quais|consigo|cabe|aguento|sera)\b/;
const FRASE_INTEIRA = /^(conceito|app|cuidado|quem|vard|privacidade|conta|juntando|recorte)$/;

export function entender(texto, dados, { hoje = new Date(), tom = 'acolhedor', ctx = {}, memoria = new Map() } = {}) {
  const r = responder(texto, dados, { hoje, tom, ctx });
  if (ctx.espera || r.ctx?.duvida) return r;
  const pergunta = !r.papo && !r.rascunho && semConversa(texto);
  if (pergunta) return entender(pergunta, dados, { hoje, tom, ctx, memoria });
  if (!r.conversa && falaDele(semAcento(texto))) return { ...r, texto: 'Essa eu não entendi.', certo: false };
  const tentar = (forma) => { const x = responder(forma, dados, { hoje, tom, ctx }); return x.certo && !x.rascunho && !x.conversa ? x : null; };
  const pedido = r.conversa && !r.rascunho ? '' : lerPedido(texto, dados);
  // "dá pra torrar 500" é pergunta, não gasto
  if (r.rascunho) return (pedido && tentar(pedido)) || (PERGUNTA.test(semAcento(texto)) ? { ...r, rascunho: undefined, texto: 'Essa eu não entendi.', certo: false } : r);
  if (ehRecusada(memoria, texto)) return { ...r, certo: false };
  const daIA = recordar(memoria, texto, tom);
  if (daIA?.texto) return { texto: daIA.texto, certo: true, ctx: {} };
  if (daIA && !daIA.parecida) { const x = tentar(daIA.forma); if (x) return x; }
  if (r.conversa) return r;
  const peloPedido = pedido && tentar(pedido);
  if (peloPedido) return peloPedido;
  // as que o app reconhece pela frase inteira valem mesmo com palavra a mais; as outras, não
  if (!FRASE_INTEIRA.test(r.assunto || '') && passaDoApp(texto, dados, r.assunto)) return { ...r, certo: false };
  if (r.certo) return r;
  const outra = traduzir(texto);
  const pelaTraducao = outra && tentar(outra);
  if (pelaTraducao) return pelaTraducao;
  const regra = daIA?.parecida ? daIA : outra && recordar(memoria, outra, tom);
  return (regra?.forma && tentar(regra.forma)) || r;
}
