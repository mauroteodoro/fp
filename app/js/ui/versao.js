// Versão do app: o Norte (atual) ou o app clássico (o app de finanças de antes,
// em /classico/), para consultar as informações antigas sem sair do Norte.
// A escolha fica salva neste aparelho (localStorage norte:versao).
const CHAVE = 'norte:versao';
export const VERSOES = { norte: 'Norte', classico: 'Versão antiga' };

export function versaoAtual() {
  let v = null;
  try { v = localStorage.getItem(CHAVE); } catch { /* modo privado */ }
  return v === 'classico' ? 'classico' : 'norte';
}

export function salvarVersao(v) {
  try { localStorage.setItem(CHAVE, v === 'classico' ? 'classico' : 'norte'); } catch { /* vale só agora */ }
}
