// Linhas que aparecem no extrato e não são lançamento. Sem DOM.
import { simples } from './valores.js';

const SALDO = /^(?:s ?a ?l ?d ?o|sdo)\b(?! (?:devedor|de salario|rescis))|^(?:total|subtotal|valor total)\b(?: (?:de|das?|dos?|geral|desta|nacional|internacional|\d|r\$|$)|$)|^(?:lancamentos|entradas|saidas) do (?:dia|periodo)|^limite\b|^(?:saldo|total) .*\b(?:disponivel|bloqueado)/;
export const ehSaldo = (descricao) => SALDO.test(simples(descricao).replace(/^[^a-z0-9]+/, ''));
