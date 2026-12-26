// Excel sem biblioteca: .xlsx (um zip com XML), .xls antigo (o que Itaú e Santander
// baixam) e a página HTML que alguns bancos chamam de .xls. Só lê os valores. Sem DOM.
import { decodificar } from './valores.js';

const dois = (n) => String(n).padStart(2, '0');
/** Número de série do Excel → "DD/MM/AAAA". */
const doSerial = (n, em1904) => { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n + (em1904 ? 1462 : 0)) * 864e5); return `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
const FORMATO_DE_DATA = (id, texto) => (texto ? /[dy]/i.test(texto.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) : (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58));
const celula = (n, data, em1904) => (data && n > 20000 && n < 80000 ? doSerial(n, em1904) : n);

export const ehZip = (b) => b[0] === 0x50 && b[1] === 0x4b;
export const ehXlsAntigo = (b) => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;

// ---------- .xlsx ----------

const LIMITE = 60e6; // aberto, um extrato não chega perto disto
async function abrirZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fim = bytes.length - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('zip');
  const arquivos = new Map();
  let p = v.getUint32(fim + 16, true);
  for (let i = v.getUint16(fim + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const metodo = v.getUint16(p + 10, true), tamanho = v.getUint32(p + 20, true), aberto = v.getUint32(p + 24, true);
    const nNome = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), nota = v.getUint16(p + 32, true), onde = v.getUint32(p + 42, true);
    arquivos.set(new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nNome)), { metodo, tamanho, aberto, onde });
    p += 46 + nNome + extra + nota;
  }
  return async (nome) => {
    const a = arquivos.get(nome);
    if (!a) return '';
    if (a.aberto > LIMITE) throw new Error('grande');
    const inicio = a.onde + 30 + v.getUint16(a.onde + 26, true) + v.getUint16(a.onde + 28, true);
    const cru = bytes.subarray(inicio, inicio + a.tamanho);
    if (!a.metodo) return new TextDecoder().decode(cru);
    return new Response(new Blob([cru]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
}
// &oacute; é a letra mais o acento
const ACENTOS = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', cedil: '\u0327', uml: '\u0308' };
const comAcento = (nome) => { const m = nome.match(/^([a-z])(acute|grave|circ|tilde|cedil|uml)$/i); return m && (m[1] + ACENTOS[m[2].toLowerCase()]).normalize('NFC'); };
const semXml = (t) => t.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (x, h, n, nome) => (h || n ? String.fromCodePoint(h ? parseInt(h, 16) : Number(n)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ordm: 'º', ordf: 'ª' }[nome.toLowerCase()] ?? comAcento(nome) ?? x));
const textoDe = (x) => semXml([...x.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => m[1]).join(''));
const coluna = (ref) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function lerXlsx(bytes) {
  const abrir = await abrirZip(bytes);
  const livro = await abrir('xl/workbook.xml');
  if (!livro) throw new Error('nao-e-planilha');
  const ligacoes = await abrir('xl/_rels/workbook.xml.rels');
  const em1904 = /date1904="(?:1|true)"/.test(livro);
  const frases = [...(await abrir('xl/sharedStrings.xml')).matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => textoDe(m[1]));
  const estilos = await abrir('xl/styles.xml');
  const formatos = new Map([...estilos.matchAll(/<(?:\w+:)?numFmt\s[^>]*>/g)].map(([x]) => [Number(x.match(/numFmtId="(\d+)"/)?.[1]), semXml(x.match(/formatCode="([^"]*)"/)?.[1] || '')]));
  const datas = [...(estilos.match(/<(?:\w+:)?cellXfs[\s\S]*?<\/(?:\w+:)?cellXfs>/)?.[0] || '').matchAll(/<(?:\w+:)?xf\s[^>]*>/g)].map(([x]) => { const id = Number(x.match(/numFmtId="(\d+)"/)?.[1]); return FORMATO_DE_DATA(id, formatos.get(id)); });
  const abas = [];
  for (const [x] of livro.matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)) {
    const alvo = ligacoes.match(new RegExp(`<Relationship\\s(?=[^>]*Id="${x.match(/r:id="([^"]+)"/)?.[1]}")[^>]*Target="([^"]+)"`))?.[1];
    if (!alvo) continue;
    const folha = await abrir(alvo.startsWith('/') ? alvo.slice(1) : `xl/${alvo}`);
    const linhas = [];
    for (const [, l] of folha.matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const linha = [];
      let c = -1;
      for (const [, attrs, dentro = ''] of l.matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = attrs.match(/\br="([A-Z]+)\d+"/)?.[1], tipo = attrs.match(/\bt="(\w+)"/)?.[1];
        c = ref ? coluna(ref) : c + 1;
        if (c > 200) continue;
        const v = dentro.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1];
        linha[c] = tipo === 'inlineStr' ? textoDe(dentro).trim() : v === undefined ? '' : tipo === 's' ? (frases[Number(v)] || '').trim() : tipo === 'str' || tipo === 'd' ? semXml(v).trim() : tipo === 'b' || tipo === 'e' ? '' : celula(Number(v), datas[Number(attrs.match(/\bs="(\d+)"/)?.[1] || 0)], em1904);
      }
      linhas.push(Array.from(linha, (x2) => x2 ?? ''));
    }
    abas.push(linhas.filter((l) => l.some((x2) => x2 !== '')));
  }
  return abas;
}

// ---------- .xls (BIFF5 e BIFF8) ----------

/** O arquivo do Office antigo é um disco em miniatura: tira de dentro a parte da planilha. */
function tirarPlanilha(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const setor = 1 << v.getUint16(30, true), mini = 1 << v.getUint16(32, true), corte = v.getUint32(56, true);
  const LIVRE = 0xfffffffa, total = Math.ceil(b.length / setor);
  const onde = (s) => (s + 1) * setor;
  const fatias = [];
  for (let i = 0; i < 109; i++) { const s = v.getUint32(76 + i * 4, true); if (s < LIVRE) fatias.push(s); }
  for (let s = v.getUint32(68, true), n = 0; s < LIVRE && n++ < total;) {
    for (let i = 0; i < setor / 4 - 1; i++) { const x = v.getUint32(onde(s) + i * 4, true); if (x < LIVRE) fatias.push(x); }
    s = v.getUint32(onde(s) + setor - 4, true);
  }
  const fat = fatias.flatMap((s) => Array.from({ length: setor / 4 }, (_, i) => (onde(s) + i * 4 + 4 <= b.length ? v.getUint32(onde(s) + i * 4, true) : 0xffffffff)));
  const seguir = (s, tabela, ler) => { const partes = []; for (let n = 0; s < LIVRE && n++ <= tabela.length; s = tabela[s]) partes.push(ler(s)); return juntar(partes); };
  const grande = (s) => seguir(s, fat, (x) => b.subarray(onde(x), onde(x) + setor));
  const pasta = grande(v.getUint32(48, true)), dv = new DataView(pasta.buffer);
  let raiz = null, alvo = null;
  for (let p = 0; p + 128 <= pasta.length; p += 128) {
    const n = dv.getUint16(p + 64, true);
    const nome = new TextDecoder('utf-16le').decode(pasta.subarray(p, p + Math.max(0, n - 2)));
    const item = { tipo: pasta[p + 66], inicio: dv.getUint32(p + 116, true), tamanho: dv.getUint32(p + 120, true) };
    if (item.tipo === 5) raiz = item;
    if (item.tipo === 2 && /^(?:workbook|book)$/i.test(nome)) alvo = item;
  }
  if (!alvo) throw new Error('nao-e-planilha');
  if (alvo.tamanho >= corte) return grande(alvo.inicio).subarray(0, alvo.tamanho);
  const pequenos = grande(raiz.inicio), mfat = grande(v.getUint32(60, true)), mv = new DataView(mfat.buffer);
  const tabela = Array.from({ length: mfat.length / 4 }, (_, i) => mv.getUint32(i * 4, true));
  return seguir(alvo.inicio, tabela, (x) => pequenos.subarray(x * mini, x * mini + mini)).subarray(0, alvo.tamanho);
}
function juntar(partes) {
  const saida = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { saida.set(p, i); i += p.length; }
  return saida;
}

export function lerXls(bytes) {
  const b = tirarPlanilha(bytes), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const regs = [];
  for (let p = 0; p + 4 <= b.length;) { const n = v.getUint16(p + 2, true); if (p + 4 + n > b.length) break; regs.push([v.getUint16(p, true), p + 4, n]); p += 4 + n; }
  const novo = v.getUint16(regs[0][1], true) >= 0x0600; // BIFF8
  const cru = (de, n) => new TextDecoder('windows-1252').decode(b.subarray(de, de + n));
  const largo = (de, n) => new TextDecoder('utf-16le').decode(b.subarray(de, de + n * 2));
  const rk = (p) => { const x = v.getInt32(p, true); let n; if (x & 2) n = x >> 2; else { const d = new DataView(new ArrayBuffer(8)); d.setInt32(4, x & ~3); n = d.getFloat64(0); } return x & 1 ? n / 100 : n; };
  const frases = [], formatos = new Map(), xfs = [], abas = [];
  let em1904 = false, linhas = null, esperando = null;
  const por = (l, c, x) => { if (linhas && c < 256) (linhas[l] ||= [])[c] = x; };
  const num = (l, c, xf, n) => { const id = xfs[xf] ?? 0; por(l, c, celula(n, FORMATO_DE_DATA(id, formatos.get(id)), em1904)); };
  const texto = (p) => { const n = v.getUint16(p, true); return novo ? (b[p + 2] & 1 ? largo(p + 3, n) : cru(p + 3, n)) : cru(p + 2, n); };
  regs.forEach(([tipo, p, n], i) => {
    if (tipo === 0x809) { if (v.getUint16(p + 2, true) === 0x10) { linhas = []; abas.push(linhas); } else linhas = null; }
    else if (tipo === 0x22) em1904 = v.getUint16(p, true) === 1;
    else if (tipo === 0x41e) formatos.set(v.getUint16(p, true), novo ? texto(p + 2) : cru(p + 3, b[p + 2]));
    else if (tipo === 0xe0) xfs.push(v.getUint16(p + 2, true));
    else if (tipo === 0xfc) {
      const partes = [[p, p + n]];
      for (let k = i + 1; regs[k]?.[0] === 0x3c; k++) partes.push([regs[k][1], regs[k][1] + regs[k][2]]);
      frases.push(...lerFrases(partes));
    } else if (tipo === 0xfd) por(v.getUint16(p, true), v.getUint16(p + 2, true), (frases[v.getUint32(p + 6, true)] || '').trim());
    else if (tipo === 0x204 || tipo === 0xd6) por(v.getUint16(p, true), v.getUint16(p + 2, true), texto(p + 6).trim());
    else if (tipo === 0x203) num(v.getUint16(p, true), v.getUint16(p + 2, true), v.getUint16(p + 4, true), v.getFloat64(p + 6, true));
    else if (tipo === 0x27e) num(v.getUint16(p, true), v.getUint16(p + 2, true), v.getUint16(p + 4, true), rk(p + 6));
    else if (tipo === 0xbd) { const l = v.getUint16(p, true), c = v.getUint16(p + 2, true); for (let k = 0; 4 + k * 6 + 6 <= n - 2; k++) num(l, c + k, v.getUint16(p + 4 + k * 6, true), rk(p + 6 + k * 6)); }
    else if (tipo === 0x06) {
      const l = v.getUint16(p, true), c = v.getUint16(p + 2, true);
      if (v.getUint16(p + 12, true) === 0xffff) { if (b[p + 6] === 0) esperando = [l, c]; } else num(l, c, v.getUint16(p + 4, true), v.getFloat64(p + 6, true));
    } else if (tipo === 0x207 && esperando) { por(...esperando, texto(p).trim()); esperando = null; }
  });

  /** A lista de textos atravessa registros, e no meio de uma palavra a codificação pode mudar. */
  function lerFrases(partes) {
    let k = 0, [q, ate] = partes[0];
    const virar = () => { if (q >= ate && k + 1 < partes.length) { [q, ate] = partes[++k]; return true; } return false; };
    const pular = (m) => { while (m > 0) { virar(); const x = Math.min(m, ate - q); if (x <= 0) return; q += x; m -= x; } };
    q += 4;
    const quantas = v.getUint32(q, true); q += 4;
    const saida = [];
    for (let f = 0; f < quantas; f++) {
      virar();
      if (q + 3 > ate) break;
      let falta = v.getUint16(q, true), marcas = b[q + 2]; q += 3;
      const runs = marcas & 8 ? v.getUint16(q, true) : 0; if (marcas & 8) q += 2;
      const ext = marcas & 4 ? v.getUint32(q, true) : 0; if (marcas & 4) q += 4;
      let t = '';
      while (falta > 0) {
        if (virar()) { marcas = b[q]; q += 1; }
        const w = marcas & 1 ? 2 : 1, x = Math.min(falta, Math.floor((ate - q) / w));
        if (x <= 0) break;
        t += w === 2 ? largo(q, x) : cru(q, x);
        q += x * w; falta -= x;
      }
      pular(runs * 4 + ext);
      saida.push(t);
    }
    return saida;
  }
  return abas.map((a) => Array.from(a, (l) => Array.from(l || [], (x) => x ?? '')).filter((l) => l.some((x) => x !== '')));
}

// ---------- HTML com nome de planilha ----------

export const pareceHtml = (t) => /^\s*(?:<!doctype html|<html|<table|<meta|<style|<head|<body|<\?xml[^>]*\?>\s*<html)/i.test(t);
export const lerHtml = (t) => [[...t.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, l]) => [...l.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(([, c]) => semXml(c.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim())).filter((l) => l.some(Boolean))];

/** Bytes de uma planilha → abas, cada uma uma lista de linhas. */
export async function abrirPlanilha(bytes) {
  if (ehZip(bytes)) return lerXlsx(bytes);
  if (ehXlsAntigo(bytes)) return lerXls(bytes);
  return lerHtml(decodificar(bytes));
}
