// OFX (também chamado de "Money"): o formato feito para isto. Os bancos daqui escrevem
// cada um de um jeito: tags sem fechar, vírgula nos valores, FITID vazio ou repetido,
// linhas de saldo no meio dos lançamentos. Sem DOM.
import { lerData, lerValor, simples } from './valores.js';
import { bancoDoNumero, bancoNoTexto } from './banco.js';
import { ehSaldo } from './linhas.js';

export const pareceOfx = (texto) => /OFXHEADER|<OFX>/i.test(texto.slice(0, 4000));

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const solto = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(?:#(\d+)|(\w+));/g, (x, n, nome) => (n ? String.fromCodePoint(Number(n)) : ENTIDADES[nome.toLowerCase()] ?? x)).replace(/\s+/g, ' ').trim();
const campo = (bloco, nome) => solto(bloco.match(new RegExp(`<${nome}>((?:<!\\[CDATA\\[[\\s\\S]*?\\]\\]>|[^<\\r\\n])*)`, 'i'))?.[1] || '');

/** Devolve uma lista: o arquivo pode ter mais de uma conta. */
export function lerOfx(texto) {
  const geral = texto.slice(0, texto.search(/<(?:CC)?STMTTRNRS>|<(?:CC)?STMTRS>/i) >>> 0);
  const blocos = texto.split(/(?=<(?:CC)?STMTRS>)/i).filter((b) => /^<(?:CC)?STMTRS>/i.test(b));
  return (blocos.length ? blocos : [texto]).map((b) => {
    const cartao = /^<CCSTMTRS>/i.test(b);
    const crus = b.split(/<STMTTRN>/i).slice(1).map((x) => x.split(/<\/STMTTRN>|<\/BANKTRANLIST>|<LEDGERBAL>/i)[0]);
    const movimentos = [];
    let ignorados = 0;
    for (const x of crus) {
      const valor = lerValor(campo(x, 'TRNAMT'));
      const nome = campo(x, 'NAME'), memo = campo(x, 'MEMO');
      // o mais completo dos dois; quando um não repete o outro, os dois
      const a = simples(nome), m = simples(memo);
      const descricao = !a ? memo : !m || a.includes(m) ? nome : m.includes(a) ? memo : `${nome} - ${memo}`;
      if (ehSaldo(descricao)) continue;
      const data = lerData(campo(x, 'DTPOSTED'));
      if (!valor) { if (valor === null) ignorados++; continue; }
      if (!data) { ignorados++; continue; }
      movimentos.push({ data, descricao: descricao || campo(x, 'CHECKNUM') || 'Sem descrição', valor, id: campo(x, 'FITID'), tipo: campo(x, 'TRNTYPE').toUpperCase() });
    }
    // sem nenhum negativo, o sinal está só no tipo
    if (movimentos.length && !movimentos.some((x) => x.valor < 0)) for (const x of movimentos) if (/DEBIT|PAYMENT|ATM|POS|CHECK|FEE|SRVCHG|DIRECTDEBIT/.test(x.tipo)) x.valor = -x.valor;
    const saldo = b.match(/<LEDGERBAL>([\s\S]*?)(?:<\/LEDGERBAL>|<AVAILBAL>|<\/(?:CC)?STMTRS>|$)/i)?.[1] || '';
    const quanto = lerValor(campo(saldo, 'BALAMT')), quando = lerData(campo(saldo, 'DTASOF')) || lerData(campo(b, 'DTEND'));
    return {
      formato: 'OFX', tipo: cartao ? 'cartao' : 'conta',
      banco: bancoDoNumero(campo(b, 'BANKID')) || bancoDoNumero(campo(geral, 'FID')) || bancoNoTexto(campo(geral, 'ORG')),
      numero: campo(b, 'ACCTID'), final: cartao ? campo(b, 'ACCTID').match(/(\d{4})\D*$/)?.[1] || '' : '',
      saldo: !cartao && quanto !== null && quando ? { valor: quanto, data: quando } : null,
      movimentos, ignorados,
    };
  }).filter((e) => e.movimentos.length || blocos.length < 2);
}
