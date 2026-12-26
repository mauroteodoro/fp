// A porta de entrada: recebe os bytes de um arquivo, descobre o que ele é (o nome e a
// extensão enganam), chama o leitor certo e deixa tudo igual: na conta, saída é negativa;
// no cartão, compra é negativa. Sem DOM e sem mandar nada para fora.
import { simples, decodificar, centavos } from './valores.js';
import { pareceOfx, lerOfx } from './ofx.js';
import { abrirPlanilha, ehZip, ehXlsAntigo, pareceHtml } from './planilha.js';
import { lerCsv, lerLinhas } from './tabela.js';
import { lerPdf } from './pdf.js';

export const ERROS = {
  vazio: 'Este arquivo está vazio.',
  imagem: 'Este PDF é uma foto ou digitalização, sem texto para ler. Baixe o extrato pelo app ou site do banco.',
  formato: 'Não reconheci este arquivo. Use o extrato ou a fatura em OFX, CSV, Excel ou PDF.',
  semLancamentos: 'Abri o arquivo, mas não encontrei lançamentos nele. Tente baixar em outro formato (OFX é o melhor).',
};

export const ehPagamentoDaFatura = (d) => /^(?:inclusao de )?(?:pagamento|pagto|pgto|pag)\b(?! ?\*)(?!.*\b(?:boleto|conta de)\b)|pagamento (?:recebido|efetuado|da fatura|fatura|antecipado|em \d)|^obrigado pelo pagamento|^pagamento$|saldo (?:anterior|da fatura anterior)|^credito de pagamento/.test(simples(d));

/** No cartão, uns põem a compra positiva e outros negativa: vale o lado da maioria. */
function arrumarCartao(e) {
  const votos = e.movimentos.reduce((s, m) => s + Math.sign(m.valor) * (ehPagamentoDaFatura(m.descricao) || /estorno|cancelad|credito/.test(simples(m.descricao)) ? -1 : 1), 0);
  const compraPositiva = votos ? votos > 0 : e.formato !== 'OFX';
  for (const m of e.movimentos) {
    if (compraPositiva) m.valor = -m.valor;
    if (m.parcela === undefined) {
      const p = m.descricao.match(/(?:\bparc(?:ela)?\.?\s*)?\(?\b(\d{1,2})\s?(?:\/|de)\s?(\d{1,2})\)?\s*$/i) || m.descricao.match(/\bparc(?:ela)?\.?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})/i) || m.descricao.match(/\s(\d{2})\/(\d{2})(?=\s)/);
      if (p && Number(p[1]) >= 1 && Number(p[1]) <= Number(p[2]) && Number(p[2]) > 1) { m.parcela = Number(p[1]); m.parcelas = Number(p[2]); m.descricao = m.descricao.replace(p[0], ' ').replace(/[\s-]+$/, '').replace(/\s+/g, ' ').trim() || m.descricao; }
    }
    if (m.parcelas === 1) { delete m.parcela; delete m.parcelas; }
  }
}

/**
 * Devolve { extratos } ou { erro } (texto para a pessoa). `abrirPdf(bytes)` vem da tela
 * e devolve as páginas em palavras; se ele pedir senha, o erro dele passa direto.
 */
export async function lerArquivo({ nome = '', bytes }, { abrirPdf, hoje = new Date() } = {}) {
  if (!bytes?.length) return { erro: ERROS.vazio };
  let extratos = [];
  const cabeca = String.fromCharCode(...bytes.subarray(0, 1024));
  if (cabeca.includes('%PDF-')) {
    const e = lerPdf(await abrirPdf(bytes), { nome, hoje });
    if (e.imagem) return { erro: ERROS.imagem };
    extratos = [e];
  } else if (ehZip(bytes) || ehXlsAntigo(bytes)) {
    let abas;
    try { abas = await abrirPlanilha(bytes); } catch { return { erro: ERROS.formato }; }
    extratos = abas.map((l) => lerLinhas(l, { nome, formato: 'Excel' })).filter(Boolean);
  } else {
    const texto = decodificar(bytes);
    if (texto.includes('\u0000')) return { erro: ERROS.formato };
    if (pareceOfx(texto)) extratos = lerOfx(texto);
    else if (pareceHtml(texto)) extratos = (await abrirPlanilha(bytes)).map((l) => lerLinhas(l, { nome, formato: 'Excel' })).filter(Boolean);
    else { const e = lerCsv(texto, { nome }); if (!e) return { erro: ERROS.formato }; extratos = [e]; }
  }
  extratos = extratos.filter((e) => e.movimentos.length);
  if (!extratos.length) return { erro: ERROS.semLancamentos };
  for (const e of extratos) if (e.tipo === 'cartao') arrumarCartao(e);
  for (const e of extratos) {
    const n = (d) => d.split('/').reverse().join('');
    const datas = e.movimentos.map((m) => m.data).sort((a, b) => n(a).localeCompare(n(b)));
    Object.assign(e, { nome, de: datas[0], ate: datas.at(-1), vencimento: e.vencimento || null, finais: e.finais || (e.final ? [e.final] : []) });
    e.movimentos = e.movimentos.filter((m) => centavos(m.valor)).sort((a, b) => n(a.data).localeCompare(n(b.data)));
  }
  return { extratos };
}
