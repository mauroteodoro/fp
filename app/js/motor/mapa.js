// Onde fica cada coisa do app, para o assistente responder com um link que leva lá.
// `re`: como a pessoa chama a tela (sem acento). `acha`: como a resposta a cita.

export const TELAS = [
  { hash: '#/comunidade', nome: 'Comunidade', caminho: 'Mais, Comunidade', re: /comunidade|quantas pessoas (usam|tem)|convid/, acha: /Comunidade/, diz: 'quantas pessoas usam o Vard e o convite para chamar alguém' },
  { hash: '#/categorias', nome: 'Categorias', caminho: 'Mais, Ajustes, Categorias', re: /categoria/, acha: /Categorias/, diz: 'criar e editar categorias, subcategorias e ícones' },
  { hash: '#/cartoes', nome: 'Cartões', caminho: 'Mais, Cartões', re: /carto(es|ao)|fatura/, acha: /Cartões/, diz: 'os cartões, o limite e as faturas' },
  { hash: '#/assinaturas', nome: 'Assinaturas', caminho: 'Mais, Assinaturas', re: /assinatura/, acha: /Assinaturas/, diz: 'o que cobra todo mês e quanto dá no ano' },
  { hash: '#/documentos', nome: 'Documentos', caminho: 'Mais, Documentos', re: /documento|garantia|contrato|nota fiscal|comprovante/, acha: /Documentos/, diz: 'os arquivos anexados aos lançamentos' },
  { hash: '#/potes', nome: 'Potes', caminho: 'Mais, Potes', re: /\bpotes?\b/, acha: /Potes/, diz: 'a entrada do mês dividida em essenciais, lazer, reserva e independência' },
  { hash: '#/viagem', nome: 'Viagem e rateio', caminho: 'Mais, Viagem e rateio', re: /viagem|viajar|cambio|ratei|rachar o|dividir com/, acha: /Viagem e rateio|Modo viagem/, diz: 'orçamento da viagem ou evento, quanto dá por dia e a divisão com o grupo' },
  { hash: '#/contas', nome: 'Contas', caminho: 'Mais, Contas', re: /\bcontas\b|cofrinho|\bbancos?\b/, acha: /Contas\b/, diz: 'as contas e os cofrinhos' },
  { hash: '#/metas', nome: 'Metas', caminho: 'Mais, Metas', re: /\bmetas?\b|reserva pessoal/, acha: /Metas/, diz: 'as metas e a reserva pessoal' },
  { hash: '#/calendario', nome: 'Calendário', caminho: 'Mais, Calendário', re: /calendario/, acha: /Calendário/, diz: 'o que entra e sai em cada dia' },
  { hash: '#/analise', nome: 'Análise', caminho: 'Mais, Análise', re: /analise|grafico|limite (de|por|da|na|numa?) ?categoria|teto|orcamento/, acha: /Análise/, diz: 'os gastos por categoria e o limite de cada uma' },
  { hash: '#/investimentos', nome: 'Mercado financeiro', caminho: 'Mais, Mercado financeiro', re: /investi|mercado financeiro|bolsa/, acha: /Mercado financeiro/, diz: 'a simulação de rendimento e a Bolsa' },
  { hash: '#/importar', nome: 'Importar', caminho: 'Mais, Importar', re: /importa/, acha: /Importar/, diz: 'trazer o extrato do banco' },
  { hash: '#/conquistas', nome: 'Conquistas', caminho: 'Mais, Conquistas', re: /conquista|medalha|pontos|nivel/, acha: /Conquistas/, diz: 'pontos, níveis e medalhas' },
  { hash: '#/backup', nome: 'Backup', caminho: 'Mais, Ajustes, Backup', re: /backup|copia de seguranca/, acha: /Backup/, diz: 'cópia dos dados' },
  { hash: '#/ajustes', nome: 'Ajustes', caminho: 'Mais, Ajustes', re: /ajustes|configura|\btema\b|\bpin\b|face ?id|notifica/, acha: /Ajustes/, diz: 'tema, segurança, tom do assistente e notificações' },
  { hash: '#/salario', nome: 'Simulador', caminho: 'a aba Simulador', re: /simulador|holerite/, acha: /Simulador/, diz: 'quanto cai em cada mês' },
  { hash: '#/perfil', nome: 'Perfil', caminho: 'sua foto, no alto', re: /perfil/, acha: /Perfil/, diz: 'salário, dia de pagamento e seus dados' },
  { hash: '#/extrato', nome: 'Extrato', caminho: 'a aba Extrato', re: /extrato/, acha: /Extrato/, diz: 'os lançamentos do mês' },
];

/** A tela que a resposta cita (a última citada é o destino do caminho), ou null. */
export function telaDaResposta(texto) {
  const achadas = TELAS.map((t) => ({ t, i: [...String(texto || '').matchAll(new RegExp(t.acha, 'g'))].at(-1)?.index ?? -1 })).filter((x) => x.i >= 0);
  // "Em Mais, toque em Ajustes e depois em Categorias": vale a mais funda
  return achadas.sort((a, b) => b.i - a.i)[0]?.t || null;
}

/** "onde fica a comunidade?", "cadê as metas", "abre os cartões": a tela pedida, ou null. */
export function telaPedida(t) {
  if (!/\b(onde|cade|como (eu )?(vejo|acho|abro|entro|chego)|(me )?(leva|abre|abrir|mostra a tela)|nao (acho|encontro)|tem (uma? )?(tela|aba|area))\b/.test(t)) return null;
  return TELAS.find((x) => x.re.test(t)) || null;
}
