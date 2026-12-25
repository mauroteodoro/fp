// Nomes que o ditado escreve do jeito dele ("arte facto", "artefato") voltam a
// ser escritos como a pessoa já escreveu nos lançamentos ("Artefacto"). Só troca
// quando o som é o mesmo; sem histórico, o texto fica como veio. Sem DOM.
import { bancosCitaveis } from '../dados/bancos.js';

const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MINIMO = 5; // letras: palavra curta soa igual a muita coisa

/** O som da palavra, sem as letras que não se ouvem. */
const som = (p) => semAcento(p).replace(/ph/g, 'f').replace(/[cp]t/g, 't').replace(/th/g, 't').replace(/qu(?=[ei])|ck/g, 'k').replace(/c(?=[ei])/g, 's')
  .replace(/[cq]/g, 'k').replace(/y/g, 'i').replace(/w/g, 'v').replace(/z/g, 's').replace(/h/g, '').replace(/(.)\1+/g, '$1');

function nomesDe(dados) {
  const nomes = new Map(); // som → { escrita, nome próprio? }
  for (const [, b] of bancosCitaveis(dados.contas)) if (b.nome.length >= MINIMO && !b.nome.includes(' ')) nomes.set(som(b.nome), { escrita: b.nome, proprio: false });
  for (const l of dados.lancamentos || []) {
    const palavras = String(l.descricaoOriginal || l.descricao || '').match(/[\p{L}\p{N}]+/gu) || [];
    palavras.forEach((p, i) => { if (p.length >= MINIMO && /^\p{L}+$/u.test(p)) nomes.set(som(p), { escrita: p, proprio: i > 0 && /^\p{Lu}/u.test(p) }); });
  }
  return nomes;
}

export function corrigirNomes(texto, dados) {
  const nomes = nomesDe(dados);
  const partes = String(texto || '').normalize('NFC').split(/([^\p{L}\p{N}]+)/u); // palavra, separador, palavra…
  const saida = [];
  for (let i = 0; i < partes.length; i += 2) {
    const p = partes[i], junto = partes[i + 1] === ' ' && partes[i + 2] ? p + partes[i + 2] : '';
    // "arte facto": duas palavras que juntas são um nome conhecido
    const par = junto.length > MINIMO && p.length > 1 && partes[i + 2].length > 1 && nomes.get(som(junto));
    if (par) { saida.push(par.escrita, partes[i + 3] ?? ''); i += 2; continue; }
    const um = p.length >= MINIMO && nomes.get(som(p));
    saida.push(um && (um.proprio || semAcento(um.escrita) !== semAcento(p)) ? um.escrita : p, partes[i + 1] ?? '');
  }
  return saida.join('');
}
