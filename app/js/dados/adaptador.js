// Adaptador: converte o que vem do Firebase no formato que as telas usam,
// SEM alterar o documento original. Na Fase 2 em diante, as gravações voltam
// pelo caminho inverso, no mesmo formato de hoje, para o app atual continuar
// lendo tudo normalmente.

import { paraNumero } from '../motor/dinheiro.js';
import { lerDataBR } from '../motor/datas.js';
import { normalizarRecorrenteLegado, ehReceita, CONTA_PADRAO } from '../motor/saldos.js';

export const PERFIL_PADRAO = { nome: '', email: '', salario: '', horas: '220', dependentes: '0', regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP' };

/** Lançamento como as telas veem. Campos com "_" são calculados, nunca gravados. */
export function adaptarLancamento(bruto) {
  const l = normalizarRecorrenteLegado(bruto);
  return {
    ...l,
    contaId: l.contaId || CONTA_PADRAO,
    _valor: paraNumero(l.valor),
    _receita: ehReceita(l),
    _vencimento: lerDataBR(l.vencimento || l.vencimentoOriginal),
    // O app atual guarda um anexo por lançamento em `anexo`. O Norte usa uma
    // lista; o antigo entra como o primeiro item (Fase 4).
    _anexos: Array.isArray(l.anexos) ? l.anexos : (l.anexo ? [{ url: l.anexo, nome: 'Comprovante', legado: true }] : []),
  };
}

export function adaptarConta(bruta) {
  return { ...bruta, _saldoInicial: paraNumero(bruta.saldoInicial), _ordem: bruta.ordem ?? 0 };
}

/** Ordena como o app atual: pela ordem salva; sem ordem, pelo nome. */
export function ordenarContas(contas) {
  const semOrdem = contas.some((c) => c.ordem === undefined);
  return [...contas].sort((a, b) => (semOrdem ? a.nome.localeCompare(b.nome) : a._ordem - b._ordem));
}
