// Mede o assistente: quantas perguntas o app responde certo, quantas manda para a IA e
// quantas erra. As frases estão nos .txt desta pasta; com --gerar, cada uma é dita com
// outros meses, assuntos, valores, começos e finais, até milhares.
// Uso: node tests/assistente/medir.mjs [--gerar 6000] [--ver] [arquivo.txt ...]
import fs from 'node:fs';
import { entender } from '../../app/js/motor/entender.js';
import { dados, hoje } from './dados-dois-anos.mjs';

const args = process.argv.slice(2);
const ver = args.includes('--ver');
const gerar = args.includes('--gerar') ? Number(args[args.indexOf('--gerar') + 1]) : 0;
const pasta = new URL('./', import.meta.url);
const arquivos = args.filter((a) => a.endsWith('.txt'));

/** Duas respostas são a mesma se dão os mesmos valores em reais. */
const valores = (t) => [...new Set(t.match(/R\$\s?-?[\d.]+,\d\d/g) || [])].sort().join(' ');
const perguntar = (t) => entender(t, dados, { hoje });

export function lerFrases(nomes = fs.readdirSync(pasta).filter((f) => f.endsWith('.txt'))) {
  return nomes.flatMap((f) => fs.readFileSync(new URL(f, pasta), 'utf8').split('\n')).filter((l) => l && l[0] !== '#').flatMap((l) => {
    const [conta, frases] = l.split(/ = /);
    return [...(/^(IA|CONVERSA)/.test(conta) ? [] : [conta]), ...frases.split('|')].map((f) => ({ conta, frase: f.trim() }));
  });
}

let semente = 11;
const sorte = (l) => { semente = (semente * 48271) % 2147483647; return l[semente % l.length]; };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro'];
const ASSUNTOS = { mercado: ['mercado', 'uber', 'gasolina', 'ifood', 'farmácia', 'cinema'], uber: ['uber', 'ifood', 'mercado'], ifood: ['ifood', 'uber', 'mercado'] };
const OLA = ['', '', 'oi, ', 'e aí, ', 'mano, ', 'olá! ', 'então, ', 'cara, ', 'bom dia, '], SOBRA = ['', '', '?', '!', '??', ' hein?', ', cara', ' mano'];
const COMECOS = ['', '', '', 'oi, ', 'mano, ', 'me diz aí, ', 'por favor, ', 'cara, ', 'e aí, ', 'então, ', 'nossa, ', 'olá, ', 'quero saber '];
const FINAIS = ['', '', '?', '?', '??', ' aí', ' por favor', ' hein?', ' pra mim', ', me fala', ' agora?'];
const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const CURTAS = [[/\bquanto\b/, 'qto'], [/\bvocê\b/, 'vc'], [/\bhoje\b/, 'hj'], [/\besse mês\b/, 'este mês'], [/\bgastei\b/, 'torrei'], [/\bdinheiro\b/, 'grana'], [/\bpra\b/, 'para'], [/\btô\b/, 'estou'], [/\btá\b/, 'está']];

/** A mesma pergunta com outro mês, assunto ou valor, e outro jeito de começar e acabar. */
export function variar({ conta, frase }) {
  const trocas = [];
  const citados = MESES.filter((m) => new RegExp(`\\b${m}`).test(`${conta} ${frase}`));
  if (conta !== 'IA' && !/ano|trimestre|semestre|bimestre|como fica|vence/.test(conta) && citados.length) {
    const novos = [...MESES].sort(() => (sorte([0, 1]) ? 1 : -1));
    citados.forEach((m, i) => trocas.push([m, novos[i]]));
  }
  for (const [a, l] of Object.entries(ASSUNTOS)) if (conta.includes(` ${a} `) && !/ ou com |vezes/.test(conta) && new RegExp(`\\b${a}\\b`, 'i').test(frase)) { trocas.push([a, sorte(l)]); break; }
  const preco = conta.match(/^posso comprar (\d+)/)?.[1];
  if (preco && frase.includes(preco)) trocas.push([preco, sorte(['90', '180', '350', '700', '1500', '2300'])]);
  const trocar = (t) => { let r = t; trocas.forEach(([a], i) => { r = r.replace(new RegExp(`(?<![\\wà-ú])${a}(?![\\wà-ú])`, 'gi'), `§${i}§`); }); return r.replace(/§(\d+)§/g, (_, i) => trocas[i][1]); };
  let f = trocar(frase).replace(/\?+$/, '');
  for (const [re, para] of CURTAS) if (conta !== 'IA' && sorte([0, 0, 0, 1])) f = f.replace(re, para);
  const papo = conta.startsWith('CONVERSA');
  f = sorte(papo ? OLA : COMECOS) + f + sorte(papo ? SOBRA : FINAIS);
  if (sorte([0, 1])) f = semAcento(f);
  if (sorte([0, 0, 1])) f = f.charAt(0).toUpperCase() + f.slice(1);
  return { conta: conta === 'IA' ? conta : trocar(conta), frase: f };
}

/** { certas, ia, erradas } das perguntas dadas. */
export function medir(casos) {
  const r = { certas: 0, ia: 0, erradas: [] , foiParaIA: [] };
  const espera = new Map();
  for (const { conta, frase } of casos) {
    const a = perguntar(frase);
    const respondeu = a.certo || a.rascunho;
    if (conta === 'IA') { if (respondeu) r.erradas.push([frase, conta, a.texto]); else r.ia += 1; continue; }
    if (conta.startsWith('CONVERSA')) { // só cumprimento e bate-papo: vale o tipo da conversa
      if (a.papo === conta.split(' ')[1]) r.certas += 1; else if (respondeu) r.erradas.push([frase, conta, a.texto]); else { r.ia += 1; r.foiParaIA.push([frase, conta]); }
      continue;
    }
    if (!respondeu) { r.ia += 1; r.foiParaIA.push([frase, conta]); continue; }
    if (!espera.has(conta)) espera.set(conta, perguntar(conta));
    const e = espera.get(conta);
    if (!a.rascunho && e.certo && valores(a.texto) === valores(e.texto)) r.certas += 1; else r.erradas.push([frase, conta, a.texto]);
  }
  return r;
}

if (process.argv[1]?.endsWith('medir.mjs')) {
  const base = lerFrases(arquivos.length ? arquivos : undefined);
  let casos = base;
  if (gerar) { const vistas = new Map(); for (let i = 0; vistas.size < gerar && i < gerar * 20; i++) { const v = variar(base[i % base.length]); vistas.set(v.frase, v); } casos = [...vistas.values()]; }
  const t = Date.now(), r = medir(casos), pct = (n) => `${((n / casos.length) * 100).toFixed(1)}%`;
  if (ver) { r.erradas.forEach(([f, c, x]) => console.log(`ERROU  ${f}  [${c}] => ${x.split('\n')[0].slice(0, 110)}`)); r.foiParaIA.forEach(([f, c]) => console.log(`IA     ${f}  [${c}]`)); }
  console.log(`${casos.length} perguntas: ${r.certas} certas (${pct(r.certas)}), ${r.ia} para a IA (${pct(r.ia)}), ${r.erradas.length} erradas (${pct(r.erradas.length)}). ${((Date.now() - t) / casos.length).toFixed(1)} ms cada.`);
}
