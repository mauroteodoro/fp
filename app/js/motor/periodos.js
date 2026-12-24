// Períodos além do dia, da semana e do mês: bimestre, trimestre, quadrimestre,
// semestre, quinzena, fim de semana, "abril do ano passado", "mês retrasado"; e a
// leitura de dois ou mais períodos na mesma frase, para comparar. Texto já sem acento.
import { lerPeriodo } from './assistente.js';
import { nomeMes, diasNoMes } from './datas.js';

const MESES = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
const LISTA = MESES.split('|');
const BLOCOS = { bimestre: 2, trimestre: 3, quadrimestre: 4, semestre: 6 };
const ORDEM = { primeir: 1, segund: 2, terceir: 3, quart: 4, quint: 5, sext: 6 };
const RE_ORDEM = '(?:([1-6]) ?(?:o|a|º|ª|°)?|(primeir|segund|terceir|quart|quint|sext)[oa])';
const RE_ANO = '(?: (?:de |do |deste |desse |em |no )?(?:ano de )?(20\\d{2}|ano passado|ano anterior|ano retrasado|(?:este |esse )?ano(?: atual)?))?';
const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const anoDito = (x, a) => (!x ? null : /^20/.test(x) ? Number(x) : /retrasado/.test(x) ? a - 2 : /passado|anterior/.test(x) ? a - 1 : a);

/** Meses inteiros, de `ano`/`mes` por `n` meses. */
export const mesesInteiros = (ano, mes, n, nome) => {
  const de = new Date(ano, mes, 1), u = new Date(ano, mes + n - 1, 1);
  return { de, ate: new Date(u.getFullYear(), u.getMonth(), diasNoMes(u.getFullYear(), u.getMonth())), nome, tipo: 'mes' };
};
const nomeBloco = (n, tipo, ano, mes, a) => `no ${n}º ${tipo}${ano !== a ? ` de ${ano}` : ''} (${nomeMes(mes)} a ${nomeMes(mes + BLOCOS[tipo] - 1)})`;
const bloco = (tipo, k, a) => { // k: blocos contados desde o ano 0
  const n = 12 / BLOCOS[tipo], ano = Math.floor(k / n), i = ((k % n) + n) % n;
  return { ...mesesInteiros(ano, i * BLOCOS[tipo], BLOCOS[tipo], nomeBloco(i + 1, tipo, ano, i * BLOCOS[tipo], a)), bloco: { tipo, k } };
};

export function lerPeriodoLongo(t, hoje) {
  const h = dia(hoje), a = h.getFullYear(), m = h.getMonth();
  let x;
  if ((x = t.match(new RegExp(`\\b(?:${RE_ORDEM} )?(bimestre|trimestre|quadrimestre|semestre)(?: (passad|anterior|retrasad|que vem|seguinte|atual)[oa]?)?${RE_ANO}`)))) {
    const tipo = x[3], n = 12 / BLOCOS[tipo];
    const atual = a * n + Math.floor(m / BLOCOS[tipo]);
    const ordem = Number(x[1]) || ORDEM[x[2]];
    if (ordem) {
      if (ordem > n) return null;
      const ano = anoDito(x[5], a);
      const k = (ano ?? a) * n + ordem - 1;
      return bloco(tipo, ano === null && k > atual && !/\b(vou|vai|vao)\b/.test(t) ? k - n : k, a);
    }
    if (/passad|anterior/.test(x[4] || '') || new RegExp(`ultimo ${tipo}`).test(t)) return bloco(tipo, atual - 1, a);
    if (/retrasad/.test(x[4] || '')) return bloco(tipo, atual - 2, a);
    if (/que vem|seguinte/.test(x[4] || '') || new RegExp(`proximo ${tipo}`).test(t)) return bloco(tipo, atual + 1, a);
    if (/passado|anterior|retrasado|20\d{2}/.test(x[5] || '')) return bloco(tipo, atual - (a - anoDito(x[5], a)) * n, a);
    return bloco(tipo, atual, a);
  }
  if ((x = t.match(new RegExp(`\\b(?:${RE_ORDEM} )?quinzena(?: (?:de|do|deste|desse) (${MESES}|mes passado|mes))?`)))) {
    const segunda = (Number(x[1]) || ORDEM[x[2]] || (h.getDate() > 15 ? 2 : 1)) === 2;
    let ano = a, mes = m;
    if (x[3] === 'mes passado') mes = m - 1;
    else if (x[3] && x[3] !== 'mes') { mes = LISTA.indexOf(x[3]); if (mes > m) ano = a - 1; }
    const d = new Date(ano, mes, 1); ano = d.getFullYear(); mes = d.getMonth();
    return { de: new Date(ano, mes, segunda ? 16 : 1), ate: new Date(ano, mes, segunda ? diasNoMes(ano, mes) : 15), nome: `na ${segunda ? 2 : 1}ª quinzena de ${nomeMes(mes)}${ano !== a ? ` de ${ano}` : ''}`, tipo: 'dias' };
  }
  if (/\b(fim|final|fins|finais) de semana\b/.test(t)) {
    // o sábado e o domingo mais recentes; "passado", num fim de semana, é o anterior
    const desde = (h.getDay() + 1) % 7; // dias desde o sábado
    const sabado = new Date(a, m, h.getDate() - desde - (/passado|ultimo|anterior/.test(t) && desde < 2 ? 7 : 0));
    const domingo = new Date(sabado.getFullYear(), sabado.getMonth(), sabado.getDate() + 1);
    return { de: sabado, ate: domingo, nome: `no fim de semana de ${sabado.getDate()} e ${domingo.getDate()} de ${nomeMes(domingo.getMonth())}`, tipo: 'dias' };
  }
  if (/\bsemana retrasada\b/.test(t)) {
    const seg = new Date(a, m, h.getDate() - ((h.getDay() + 6) % 7) - 14);
    return { de: seg, ate: new Date(seg.getFullYear(), seg.getMonth(), seg.getDate() + 6), nome: 'na semana retrasada', tipo: 'dias' };
  }
  const longe = t.match(/\bmes retrasado\b|\b(\d{1,2}|dois|tres|quatro|cinco|seis) meses atras\b/);
  if (longe) {
    const n = Number(longe[1]) || { dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 }[longe[1]] || 2;
    const d = new Date(a, m - n, 1);
    return mesesInteiros(d.getFullYear(), d.getMonth(), 1, `em ${nomeMes(d.getMonth())}${d.getFullYear() !== a ? ` de ${d.getFullYear()}` : ''}`);
  }
  if ((x = t.match(new RegExp(`\\b(${MESES}) (?:de |do |deste |desse |no )(ano passado|ano anterior|ano retrasado|(?:este |esse )?ano(?: atual)?)\\b`))) || (x = t.match(new RegExp(`\\b(${MESES}) ?/ ?(\\d{2}|20\\d{2})\\b`)))) {
    const ano = /^\d{2}$/.test(x[2]) ? 2000 + Number(x[2]) : anoDito(x[2], a), mes = LISTA.indexOf(x[1]);
    return mesesInteiros(ano, mes, 1, `em ${nomeMes(mes)}${ano !== a ? ` de ${ano}` : ''}`);
  }
  if (/\bano retrasado\b/.test(t)) return mesesInteiros(a - 2, 0, 12, `em ${a - 2}`);
  if (/\b(desde|do) (o )?(comeco|inicio) do ano\b|\bno ano ate (agora|hoje)\b/.test(t)) return { de: new Date(a, 0, 1), ate: h, nome: 'desde o começo do ano', tipo: 'dias' };
  if (/\b(desde|do) (o )?(comeco|inicio) do mes\b/.test(t)) return { de: new Date(a, m, 1), ate: h, nome: 'desde o começo do mês', tipo: 'dias' };
  return null;
}

// ---------- Mais de um período na mesma frase ----------

export const RE_PERIODOS = new RegExp([
  `mesm[oa] (?:mes|periodo|epoca|semana|bimestre|trimestre|quadrimestre|semestre)(?: (?:de|do|no|em))? (?:ano passado|ano anterior|ano retrasado|mes passado|mes anterior|20\\d{2})`,
  `(?:ultimos|ultimas) \\d+ (?:dias?|semanas?|mes(?:es)?)`,
  `(?:(?:ultimo|proximo|este|esse|neste|nesse|${RE_ORDEM.replace(/\((?!\?)/g, '(?:')}) )?(?:bimestre|trimestre|quadrimestre|semestre)(?: (?:passado|anterior|retrasado|atual|que vem|seguinte))?${RE_ANO.replace(/\((?!\?)/g, '(?:')}`,
  `(?:${RE_ORDEM.replace(/\((?!\?)/g, '(?:')} )?quinzena(?: (?:de|do) (?:${MESES}|mes passado|mes))?`,
  `(?:${MESES})(?: ?/ ?\\d{2,4}| (?:de |do |deste |desse )(?:20\\d{2}|ano passado|ano anterior|ano retrasado|(?:este |esse )?ano(?: atual)?))?`,
  '(?:ultimo |este |esse |neste |nesse )?(?:fim|final) de semana(?: passado| anterior)?',
  '(?:semana|mes|ano) (?:passad[oa]|retrasad[oa]|anterior|atual)', '(?:ultim[oa]|proxim[oa]|este|esse|esta|essa|neste|nesse|nesta|nessa) (?:mes|semana|ano)', '(?:mes|semana|ano) que vem',
  '20\\d{2}', 'anteontem', 'ontem', 'hoje', 'amanha',
].map((p) => `(?:${p})`).join('|').replace(/^/, '\\b(?:').concat(')\\b'), 'g');

const umAnoAntes = (p, ano, a) => {
  const volta = (d) => new Date(ano - (p.de.getFullYear() - d.getFullYear()), d.getMonth(), Math.min(d.getDate(), diasNoMes(ano - (p.de.getFullYear() - d.getFullYear()), d.getMonth())));
  const nome = p.bloco ? null : /\bde \d{4}\b/.test(p.nome) ? p.nome.replace(/\d{4}/, ano) : null;
  if (p.bloco) return bloco(p.bloco.tipo, p.bloco.k - (p.de.getFullYear() - ano) * (12 / BLOCOS[p.bloco.tipo]), a);
  const de = volta(p.de), ate = p.tipo === 'mes' ? new Date(ano + (p.ate.getFullYear() - p.de.getFullYear()), p.ate.getMonth() + 1, 0) : volta(p.ate);
  const umMes = p.tipo === 'mes' && de.getMonth() === ate.getMonth();
  return { de, ate, tipo: p.tipo, nome: nome || (umMes ? `em ${nomeMes(de.getMonth())}${ano !== a ? ` de ${ano}` : ''}` : `no mesmo período de ${ano}`) };
};
const ehAno = (p) => p.tipo === 'mes' && p.de.getMonth() === 0 && p.ate.getMonth() === 11 && p.de.getFullYear() === p.ate.getFullYear();

/**
 * Todos os períodos da frase, na ordem: { periodos: [{ p, antes }], resto }. `antes`
 * é o que vem logo antes ("com", "que"), que diz se ele é a base da comparação;
 * `resto` é a frase sem eles.
 */
export function lerPeriodos(t, hoje) {
  const a = hoje.getFullYear();
  const periodos = [];
  const resto = t.replace(RE_PERIODOS, (dito, ...r) => {
    const onde = r.find((v) => typeof v === 'number');
    const antes = t.slice(0, onde).trim().split(' ').slice(-3).join(' ');
    let p = null;
    const base = periodos[0]?.p;
    const mesmo = dito.match(/^mesm[oa] (\w+)(?: (?:de|do|no|em))? (.+)$/);
    if (mesmo) {
      const ref = base || lerPeriodo(/semana/.test(mesmo[1]) ? 'esta semana' : /bi|tri|quadri|semes/.test(mesmo[1]) ? `este ${mesmo[1]}` : 'este mes', hoje);
      p = /mes/.test(mesmo[2]) ? lerPeriodo('mes passado', hoje) : umAnoAntes(ref, anoDito(mesmo[2], a), a);
      if (!base) periodos.push({ p: ref, antes: '', suposto: true });
    } else {
      p = lerPeriodo(/que vem|proxim|seguinte/.test(dito) ? dito : /^20\d{2}$/.test(dito) ? `em ${dito}` : `gastei em ${dito.replace(/^(neste|nesse)/, 'este')}`, hoje);
      // "abril com o do ano passado": o mesmo mês, um ano antes
      if (p && base && ehAno(p) && !ehAno(base)) p = umAnoAntes(base, p.de.getFullYear(), a);
    }
    if (!p) return dito;
    periodos.push({ p, antes });
    return ' ';
  }).replace(/\s+/g, ' ').trim();
  return { periodos, resto };
}
/** O período de mesmo tamanho logo antes de `p`, com nome. */
export function periodoAntes(p, hoje) {
  const a = hoje.getFullYear();
  if (p.bloco) return bloco(p.bloco.tipo, p.bloco.k - 1, a);
  if (p.tipo === 'mes') {
    const n = (p.ate.getFullYear() - p.de.getFullYear()) * 12 + p.ate.getMonth() - p.de.getMonth() + 1;
    const d = new Date(p.de.getFullYear(), p.de.getMonth() - n, 1);
    const nome = n === 1 ? `em ${nomeMes(d.getMonth())}${d.getFullYear() !== a ? ` de ${d.getFullYear()}` : ''}` : n === 12 && d.getMonth() === 0 ? `em ${d.getFullYear()}` : `nos ${n} meses anteriores`;
    return mesesInteiros(d.getFullYear(), d.getMonth(), n, nome);
  }
  const n = Math.round((p.ate - p.de) / 864e5) + 1;
  const volta = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
  return { de: volta(p.de), ate: volta(p.ate), nome: n === 1 ? 'no dia anterior' : `nos ${n} dias anteriores`, tipo: 'dias' };
}
