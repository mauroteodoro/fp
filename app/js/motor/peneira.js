// A peneira das notificações: diz se o texto do banco conta uma movimentação que já
// aconteceu. O app e o servidor de avisos (servidor/aviso.js) usam esta mesma. Regra
// do Mauro: antes deixar passar uma propaganda do que barrar uma movimentação. Só é
// barrado o que não conta nada que aconteceu E tem cara clara de propaganda; na
// dúvida aparece, sem o botão Lançar.
const simples = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const VALOR = /(?:r\$|brl)\s*(?:\d[\d.]*)?(?:,\d{2})?/g;
const temValor = (t) => (t.match(VALOR) || []).some((v) => /[1-9]/.test(v));

// contam algo que já aconteceu
const VERBO = /\bvoce (?:ja )?(?:recebeu|enviou|pagou|transferiu|comprou|gastou|sacou|depositou|vendeu|fez (?:um|uma) (?:pix|compra|transferencia|pagamento|saque|deposito))\b|\b(?:te|lhe) (?:enviou|mandou|transferiu|pagou)\b|\b(?:enviou|mandou|transferiu) .{0,40}para voce\b|\brecebemos (?:o |a |um |uma |seu |sua )?(?:pix|transferencia|deposito)|\b(?:debitad|creditad|estornad|reembolsad)[oa]s?\b|\bcaiu (?:na|em) (?:sua )?conta|\bfoi (?:pag[oa]|recebido|enviado|transferido|depositado)\b/;
const NOME = 'compra|pagamento|pix|transferencia|transacao|debito|saque|deposito|estorno|reembolso|ted|boleto|venda|cobranca|recarga|valor';
const FIM = '(?:aprovad|realizad|efetuad|recebid|enviad|confirmad|concluid|efetivad|feit|autorizad|processad|devolvid)[oa]s?|pag[oa]|caiu';
const PASSADO = new RegExp(`\\b(?:${NOME})\\b.{0,90}?\\b(?:${FIM})\\b|\\b(?:recebid|enviad|realizad|efetuad)[oa] .{0,30}\\b(?:pix|transferencia|ted|pagamento)\\b`);
const COMPRA = /\bcompra (?:de |no valor de |: ?)?r\$|\bcompra (?:no|com|em) .{0,40}r\$|\b(?:estorno|reembolso|saque) de r\$|\bpix de r\$ ?[\d.,]+ (?:de|para) /;

// não se concretizou: vale mais que "compra de R$"
const NAO_FOI = /\brecusad|\bnegad[oa]|\bnao (?:foi |pode ser |foi possivel )?(?:autorizad|aprovad|realizad|concluid|efetuad)|\bfalhou|\bcancelad|\bsaldo insuficiente|\bagendad[oa]s?\b(?!.{0,60}(?<!sera )\b(?:realizad|enviad|efetuad|pag[oa]\b|concluid))/;
const CODIGO = /\b(?:codigo|token|senha) (?:de|para|do) (?:seguranca|verificacao|confirmacao|acesso|autoriza|confirmar|validar)|\b(?:seu|o) (?:codigo|token) (?:e\b|:)|\bnao (?:compartilhe|informe) (?:este|esse|o|seu) codigo/;
const DA_FATURA = /\bpagamento (?:da |de |do )?(?:sua |seu )?fatura\b|\bfatura\b.{0,60}\b(?:fech|venc|dispon|pag[ao]|aberta|atual|total|chegou)|\b(?:fech|venc|chegou|valor|total)\S* .{0,30}\bfatura\b/;

// sem o valor, só estes contam dinheiro que andou ("você recebeu uma mensagem" não)
const DE_DINHEIRO = /\b(?:pix|ted|transferencia|pagamento|compra|deposito|boleto|saque|estorno|reembolso|venda)\b|\b(?:debitad|creditad|estornad|reembolsad)/;

// promessa ou convite no lugar de um fato
const FALSO = /\brecebeu (?:um |uma |o |a |seu |sua |mais )?(?:nov[oa] |super )?(?:cupo[mn]|oferta|convite|proposta|desconto|beneficio|presente|limite|aumento)|\b(?:a cada|cada|toda|proxim[oa]s?|qualquer) (?:nova )?(?:compra|pix|transferencia|pagamento|venda|recarga)\b.{0,30}|\bpre-? ?aprovad[oa]s?/g;
const CONVITE = /\bnao (?:perca|deixe|fique de fora)|\bganh(?:e|ar|em)\b|\baproveit(?:e|ar)\b|\bainda da tempo|\bultim[oa]s? (?:dias?|chances?|horas?)|\bso (?:hoje|ate)\b|\bconvid(?:e|ar)\b|\bindi(?:que|car)\b|\bsimul(?:e|ar)\b|\bcontrat(?:e|ar)\b|\bpeca (?:ja|agora|o seu|seu)|\bconcorr(?:a|er)\b|\bparticip(?:e|ar)\b|\bgarant(?:a|ir)\b|\bconheca\b|\bque tal\b|\bcorr(?:e|a) (?:que|para|pra)|\bcadastr(?:e|ar) (?:sua|seu|uma|a|o)\b|\binvista\b|\bantecip(?:e|ar)\b|\bparcel(?:e|ar) (?:sua|seu|em|a|o)\b|\bate r\$/;
// "recebeu", mas não dinheiro
const NAO_E_DINHEIRO = /\b(?:recebeu|liberamos|tem|ganhou) .{0,40}\b(?:de|em) (?:seu )?(?:limite|desconto|credito pre)|\brecebeu (?:um |uma |seu |sua )?(?:nov[oa] )?(?:cupo[mn]|oferta|convite|proposta)/;
const ASSUNTO = [/\bcashback/, /\bofertas?\b/, /\bpromoca?o|\bpromocoes/, /\bdescontos?\b/, /\bcupo(?:m|ns)\b/, /\bdesafio/, /\bemprestimo/, /\bconsorcio/, /\bpre-? ?aprovad/, /\bsorteio/, /\bcampanha/, /\blimite (?:de|do|extra).*(?:aument|dispon)|\baumento de limite/, /\bbonus\b/, /\brende|\brendimento|\bcdi\b|\bcdb\b/, /\bpontos\b|\bmilhas\b/, /\bexclusiv[oa]/, /\bjuros\b/];
const RESUMO = /\b(?:este|neste|nesse|no|do|esta|nesta|na|da) (?:mes|semana|ultim[oa] (?:mes|semana))\b|\bresumo\b/;
// só "R$ 19,90 SUPER OFERTAS": pode ser a loja
const SO_VALOR_E_NOME = /(?:^|\| )r\$ ?[\d.,]+ [^.!?|]{2,40}$/;

const frases = (t) => t.split(/\s*\|\s*|[.!?;]+(?=\s|$)|\n+/).map((f) => f.trim()).filter(Boolean);
const aconteceu = (f) => VERBO.test(f) || PASSADO.test(f);
/** O convite vem antes do fato ("Ganhe com Pix enviado")? Depois dele, pode ser o nome da loja. */
const convidaAntes = (f) => { const m = f.match(VERBO) || f.match(PASSADO); return CONVITE.test(f.slice(0, m.index + m[0].length)) || NAO_E_DINHEIRO.test(f); };
const convida = (t) => (CONVITE.test(t) || NAO_E_DINHEIRO.test(t) ? 2 : 0) + ASSUNTO.filter((r) => r.test(t)).length;

/**
 * `texto`: título e mensagem, sem o nome do app. Devolve { tipo, motivo }:
 * 'movimento' (certeza), 'duvida' (mostra, mas sem Lançar), 'barrada' (guardada à
 * parte por uns dias) ou 'nada' (sem valor nem movimento, código de segurança).
 */
export function peneirar(texto) {
  const t = simples(texto).replace(/[“”"*_]/g, ' ').replace(/ +/g, ' ').trim();
  const partes = frases(t);
  const fatos = partes.map((f) => f.replace(FALSO, ' '));
  // "Se não foi você, ela pode ser cancelada" não diz que foi cancelada
  const negada = (f) => NAO_FOI.test(f) && !/^(?:se|caso)\b|\b(?:pode|podera|poderia|quer|quiser)\b/.test(f.replace(/\bnao pode/, ''));
  const naoFoi = partes.some(negada);
  const positiva = fatos.some((f, i) => aconteceu(f) && !negada(partes[i]));
  const fato = fatos.some((f) => aconteceu(f) || COMPRA.test(f));
  // uma frase inteira conta o fato, com o valor, sem negar nem convidar
  const certa = fatos.some((f, i) => aconteceu(f) && temValor(f) && !negada(partes[i]) && !convidaAntes(f));
  if (CODIGO.test(t) && !certa) return { tipo: 'nada' };
  if (!temValor(t)) return positiva && !naoFoi && DE_DINHEIRO.test(t) && !convida(t) && !/\bfatura\b/.test(t) ? { tipo: 'duvida', motivo: 'Veio sem o valor' } : { tipo: 'nada' };

  if (naoFoi && !certa) return positiva ? { tipo: 'duvida', motivo: 'Confira se foi concluída' } : { tipo: 'barrada', motivo: 'Não foi concluída' };
  if (DA_FATURA.test(t) && !/\bcompra\b/.test(t)) {
    if (!fato && !/\brecebemos\b/.test(t)) return { tipo: 'barrada', motivo: 'Aviso de fatura' };
    if (!certa || /\bpagamento (?:da |de |do )?(?:sua )?fatura|\bfatura (?:foi )?pag|\brecebemos\b|\brecebid/.test(t)) return { tipo: 'duvida', motivo: 'Parece pagamento de fatura' };
  }
  if (fato && RESUMO.test(t) && /\b(?:gastou|recebeu|resumo|entrou|saiu)\b/.test(t)) return { tipo: 'duvida', motivo: 'Parece um resumo, não um movimento' };
  if (certa) return { tipo: 'movimento' };
  const propaganda = convida(t) >= 2;
  if (fato) return propaganda ? { tipo: 'duvida', motivo: 'Pode ser propaganda' } : { tipo: 'movimento' };
  if (propaganda && !SO_VALOR_E_NOME.test(t)) return { tipo: 'barrada', motivo: 'Propaganda' };
  return { tipo: 'duvida', motivo: propaganda ? 'Pode ser propaganda' : 'Não reconheci esta notificação' };
}

/** "App | Título | Mensagem" → o nome do app e o resto. */
export function separarApp(bruto) {
  const partes = String(bruto || '').normalize('NFC').split(/\s*\|\s*/).map((p) => p.trim());
  return { app: partes.length > 1 ? partes[0] : '', texto: (partes.length > 1 ? partes.slice(1) : partes).filter(Boolean).join(' | ') };
}

/** Entra na lista de movimentos para confirmar (e na conta do número no ícone)? */
export const ehMovimento = (bruto) => ['movimento', 'duvida'].includes(peneirar(separarApp(bruto).texto).tipo);
