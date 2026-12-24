// Separa, num pedido falado, o que é observação do que é o lançamento.
// "Combustível 25 reais nas observações coloque que o pagamento será feito para
// minha mãe" → { resto: 'Combustível 25 reais', observacao: 'Pagar a minha mãe' }.
// Sem DOM e sem gravar nada.
const COMANDO = '(?:p[õo]e|p[ôo]r|ponha|colo(?:ca|car|que)|bot(?:a|ar|e)|escrev(?:a|e|er)|anot(?:a|ar|e)|adicion(?:a|ar|e)|acrescent(?:a|ar|e)|inclu(?:a|i|ir)|registr(?:a|ar|e)|deix(?:a|ar|e)|preench(?:a|e|er)|fal(?:a|ar|e)|diz|diga|quero|escrit[oa]|dizendo|falando|informando)';
const FIM = '(?![\\p{L}\\p{N}])';
const INI = '(?<![\\p{L}\\p{N}])';

// "(e coloca também) nas observações (coloque que)"
const MARCA = new RegExp(
  `[\\s,;.]*${INI}(?:e\\s+)?(?:por favor\\s+)?(?:${COMANDO}\\s+)?(?:(?:tamb[ée]m|isso|a[ií]|l[áa])\\s+)?(?:(?:n?as?|n?os?|n?uma?|em|como|de|com|campo)\\s+)*(?:observa[çc](?:[ãa]o|[õo]es)|obs)${FIM}[\\s:,.]*`, 'iu');
// sem dizer "observação": só vale depois de já ter dito o lançamento
const MARCA_SOLTA = new RegExp(`[\\s,;.]+(?:e\\s+)?(?:por favor\\s+)?(?:anot(?:a|e|ar)|colo(?:ca|car|que)|escrev(?:a|e|er)|lembr(?:a|e|ar|ando)|dizendo|detalhe)(?:\\s+(?:a[ií]|tamb[ée]m))?\\s*(?:que${FIM}|:)\\s*`, 'iu');
const ABERTURA = new RegExp(`^(?:(?:por favor|a[ií]|assim|tamb[ée]m|o seguinte|de que|que|[ée] que|${COMANDO})${FIM}[\\s:,]*)+`, 'iu');

/** "para minha mãe" → "a minha mãe"; "para o João" → "ao João". */
const paraQuem = (prep, nome) => {
  const x = nome.trim();
  if (/^(pro|ao)$/i.test(prep)) return `ao ${x}`;
  if (/^(pra|para|a)$/i.test(prep)) {
    if (/^o\s/i.test(x)) return `ao ${x.slice(2)}`;
    if (/^os\s/i.test(x)) return `aos ${x.slice(3)}`;
    if (/^a (?:minha|sua|nossa)\s/i.test(x)) return x;
    if (/^as?\s/i.test(x)) return x.replace(/^a(s?)\s/i, 'à$1 ');
    return `a ${x}`;
  }
  return `à ${x}`;
};

/** Deixa a observação curta, como a pessoa escreveria. */
export function resumirObservacao(texto) {
  let o = String(texto || '').replace(/\s+/g, ' ').trim().replace(ABERTURA, '')
    .replace(/(?:[\s,;.]+(?:por favor|obrigad[oa]|t[áa] bom|ok|e))?[\s,;.]*$/iu, '').trim();
  let x;
  const QUEM = '(para|pra|pro|ao|à|a)\\s+(.+)$';
  if ((x = o.match(new RegExp(`^(?:o |esse |este )?pagamento (?:(?:ser[áa]|vai ser|deve ser|tem que ser|precisa ser|[ée])(?: feito| realizado)?|vai) ${QUEM}`, 'iu')))) o = `Pagar ${paraQuem(x[1], x[2])}`;
  else if ((x = o.match(new RegExp(`^(?:o |esse |este )?pagamento foi(?: feito| realizado)? ${QUEM}`, 'iu')))) o = `Pago ${paraQuem(x[1], x[2])}`;
  else {
    // "eu vou / preciso / é para pagar…" → "Pagar…"
    o = o.replace(/^(?:eu )?(?:vou|preciso|devo|quero|tenho (?:que|de)|tem (?:que|de)|(?:isso )?[ée] (?:para|pra)|(?:para|pra)(?: eu)?) (?=\p{L}+[aei]r(?![\p{L}\p{N}]))/iu, '');
    if ((x = o.match(new RegExp(`^pagar (para|pra|pro|ao|à)\\s+(.+)$`, 'iu')))) o = `Pagar ${paraQuem(x[1], x[2])}`;
  }
  return o ? o.charAt(0).toUpperCase() + o.slice(1) : '';
}

/**
 * Devolve { resto, observacao }. `achaValor(texto)` diz onde está o valor (-1 se não há) e
 * `soDados(texto)` diz se um trecho só tem conta, forma, data ou valor: o que
 * vier depois da observação e for isso volta para o lançamento.
 */
export function separarObservacao(fala, { achaValor, soDados }) {
  const texto = String(fala || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const solta = texto.match(MARCA_SOLTA);
  const x = texto.match(MARCA) || (solta && achaValor(texto.slice(0, solta.index)) >= 0 ? solta : null);
  if (!x) return { resto: texto, observacao: '' };
  let antes = texto.slice(0, x.index).trim();
  let obs = texto.slice(x.index + x[0].length);
  // vírgula ou ponto seguido só de dados do lançamento: volta para ele
  const partes = obs.split(/([,;.](?=\s))/);
  const ficam = [partes[0]], voltam = [];
  for (let i = 1; i < partes.length; i += 2) (soDados(partes[i + 1]) ? voltam : ficam).push(partes[i + 1]);
  // a observação veio antes do valor: ela vai até a vírgula, ou até o valor
  if (achaValor(`${antes} ${voltam.join(' ')}`) < 0) {
    const i = ficam.findIndex((p) => achaValor(p) >= 0);
    if (i > 0) voltam.unshift(...ficam.splice(i));
    else if (i === 0) { const em = achaValor(ficam[0]); voltam.unshift(ficam[0].slice(em)); ficam[0] = ficam[0].slice(0, em); }
  }
  obs = ficam.map((p) => p.trim()).filter(Boolean).join(', ');
  antes = [antes, ...voltam.map((p) => p.trim())].filter(Boolean).join(', ');
  return { resto: antes, observacao: resumirObservacao(obs) };
}
