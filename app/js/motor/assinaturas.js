// Radar de assinaturas (arquivo 04, item 7): as contas fixas que têm cara de
// assinatura, quanto pesam no mês e no ano, a próxima cobrança e se subiu.
import { lancamentosDoMes, contaComoDespesa } from './mes.js';
import { paraNumero, arredondar } from './dinheiro.js';
import { lerDataBR } from './datas.js';
import { semAcento } from './busca.js';

const MARCAS = /netflix|spotify|prime video|amazon prime|disney|hbo|\bmax\b|globoplay|youtube|deezer|apple (tv|music|one)|icloud|google (one|drive)|chatgpt|openai|claude|canva|office|microsoft|game ?pass|xbox|playstation|ps plus|nintendo|paramount|crunchyroll|telecine|premiere|gympass|wellhub|totalpass|smart ?fit|meli\+|ifood clube|clube|assinatura|mensalidade do app|dropbox|adobe|duolingo|kindle|audible|tidal|twitch|patreon/;

export const ehAssinatura = (l) => l.isRecorrente && contaComoDespesa(l)
  && (/assinatura|streaming/.test(semAcento(`${l.categoria} ${l.subcategoria}`)) || MARCAS.test(semAcento(l.descricao)));

/** { itens: [{ id, nome, mes, ano, proxima, aumento: { de, em } | null }], porMes, porAno }. */
export function assinaturas(lancamentos = [], hoje = new Date()) {
  const zero = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const achadas = new Map();
  for (const k of [0, 1]) {
    const r = new Date(hoje.getFullYear(), hoje.getMonth() + k, 1);
    for (const l of lancamentosDoMes(lancamentos, r.getFullYear(), r.getMonth())) {
      if (!ehAssinatura(l)) continue;
      const data = lerDataBR(l.vencimento);
      const tem = achadas.get(l.id);
      if (tem) { if (tem.proxima < zero && data) tem.proxima = data; continue; }
      const valor = paraNumero(l.valor);
      const de = paraNumero(l.reajuste?.de);
      achadas.set(l.id, { id: l.id, nome: l.descricao || 'Sem descrição', mes: valor, ano: arredondar(valor * 12), proxima: data, aumento: de > 0 && valor > de ? { de, em: l.reajuste.em } : null });
    }
  }
  const itens = [...achadas.values()].sort((a, b) => b.mes - a.mes);
  const porMes = arredondar(itens.reduce((s, x) => s + x.mes, 0));
  return { itens, porMes, porAno: arredondar(porMes * 12) };
}

const DIA = 864e5;
/**
 * Qual assinatura perguntar agora ("você ainda usa?"): no máximo uma pergunta a
 * cada 14 dias, e cada assinatura de novo só depois de 90. `memoria` = { ultima, de: { id: quando } }.
 */
export function perguntaDeUso(itens, memoria = {}, agora = Date.now()) {
  if (memoria.ultima && agora - memoria.ultima < 14 * DIA) return null;
  return itens.find((x) => !memoria.de?.[x.id] || agora - memoria.de[x.id] > 90 * DIA) || null;
}
