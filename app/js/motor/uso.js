// Contagem de uso, anônima: só estes nomes saem do aparelho, cada um com um número.
// Não existe campo de texto: o que não está na lista é jogado fora, aqui e no servidor.

export const TELAS = {
  inicio: 'Carteira', extrato: 'Extrato', salario: 'Simulador', analise: 'Análise', calendario: 'Calendário',
  investimentos: 'Mercado financeiro', contas: 'Contas', cartoes: 'Cartões', metas: 'Metas', importar: 'Importar',
  conquistas: 'Conquistas', ajustes: 'Ajustes', comunidade: 'Comunidade', potes: 'Potes', assinaturas: 'Assinaturas',
  documentos: 'Documentos', viagem: 'Viagem', rateio: 'Rateio', casa: 'Casa', categorias: 'Categorias', backup: 'Backup', notificacoes: 'Notificações',
  ritmo: 'Dia a dia', perfil: 'Perfil', mais: 'Mais', assistente: 'Assistente', busca: 'Lupa',
};
export const PASSOS_DO_TOUR = 16;
export const EVENTOS = new Set([
  ...Object.keys(TELAS).map((t) => `tela.${t}`),
  'lanc.manual', 'lanc.falado', 'lanc.falado_corrigido', 'lanc.falado_abandonado', 'lanc.nota', 'lanc.transferencia', 'lanc.abandonado',
  'tempo.ate15', 'tempo.ate60', 'tempo.mais',
  'criar.conta', 'criar.cartao', 'criar.cofrinho', 'criar.meta',
  'acao.assistente', 'acao.importar', 'acao.backup',
  'primeiro.mesmo_dia', 'primeiro.ate7', 'primeiro.depois',
  'config.inicio', 'config.fim', 'tour.fim', 'tour.pulou',
  ...Array.from({ length: PASSOS_DO_TOUR }, (_, i) => `tour.passo${i + 1}`),
  'atrito.erro', 'atrito.clique_repetido',
  ...Array.from({ length: 7 }, (_, i) => `semana.dias${i + 1}`),
]);
export const MAXIMO_POR_ENVIO = 300; // de cada evento

/** Só nomes da lista, com número inteiro entre 1 e o teto. */
export function limparEventos(cru) {
  const limpo = {};
  for (const [nome, n] of Object.entries(cru && typeof cru === 'object' ? cru : {})) {
    if (EVENTOS.has(nome) && Number.isInteger(n) && n > 0) limpo[nome] = Math.min(n, MAXIMO_POR_ENVIO);
  }
  return limpo;
}
