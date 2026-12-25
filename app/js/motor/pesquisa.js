// A pesquisa de público: as perguntas, o que vale como resposta e a conta dos totais.
// O app (telas/pesquisa.js) e o servidor (servidor/pesquisa.js) usam as mesmas regras.
// Nada aqui pergunta valor, e tudo pode ficar em branco.

/** Muda quando muda o que é perguntado ou para que se usa: o aceite guarda qual foi. */
export const VERSAO_PESQUISA = 1;
/** Uma resposta só aparece nos totais quando pelo menos tantas pessoas a deram. */
export const MINIMO = 5;

/** Perguntas de lista: [id, texto]. O id é o que fica guardado: não mudar. */
export const LISTAS = {
  trabalho: [['clt', 'CLT'], ['pj', 'PJ, MEI ou autônomo'], ['publico', 'Servidor público'], ['estudante', 'Estudante'], ['aposentado', 'Aposentado'], ['outro', 'Outra situação']],
  ramo: [['industria', 'Indústria'], ['comercio', 'Comércio'], ['alimentacao', 'Alimentação'], ['construcao', 'Construção'], ['transporte', 'Transporte e logística'], ['tecnologia', 'Tecnologia'], ['saude', 'Saúde'], ['educacao', 'Educação'], ['beleza', 'Beleza e bem-estar'], ['financas', 'Finanças e contabilidade'], ['agro', 'Agro'], ['governo', 'Governo'], ['servicos', 'Outros serviços'], ['outro', 'Outro ramo']],
  idade: [['18', '18 a 24 anos'], ['25', '25 a 34 anos'], ['35', '35 a 44 anos'], ['45', '45 a 54 anos'], ['55', '55 a 64 anos'], ['65', '65 anos ou mais']],
  conheceu: [['indicacao', 'Alguém me indicou'], ['trabalho', 'No trabalho'], ['redes', 'Redes sociais'], ['busca', 'Busca na internet'], ['outro', 'De outro jeito']],
  objetivo: [['organizar', 'Organizar os gastos'], ['salario', 'Entender meu salário'], ['guardar', 'Guardar dinheiro'], ['planejar', 'Planejar os próximos meses'], ['outro', 'Outro motivo']],
  antes: [['nada', 'Não controlava'], ['papel', 'Papel ou caderno'], ['planilha', 'Planilha'], ['banco', 'App do banco'], ['outro-app', 'Outro app de finanças']],
};
/** Perguntas de escrever, e quem responde a cada uma. */
const DE_ESCREVER = { empresa: (r) => r.trabalho === 'clt', cargo: (r) => r.trabalho === 'clt', cidade: () => true };
export const PERGUNTAS = { trabalho: 'Situação de trabalho', empresa: 'Empresa', cargo: 'Cargo', ramo: 'Ramo', idade: 'Faixa de idade', cidade: 'Cidade', conheceu: 'Como conheceu o Varde', objetivo: 'Principal motivo', antes: 'Como controlava antes' };
export const TAMANHO = 60;

const arrumar = (t) => String(t ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TAMANHO);
/** E-mail, telefone ou documento não são resposta de nenhuma pergunta. */
const identifica = (t) => t.includes('@') || t.replace(/\D/g, '').length > 5;

/** Só o que é pergunta conhecida, com resposta que vale. */
export function limparRespostas(cru) {
  const r = {};
  for (const [campo, opcoes] of Object.entries(LISTAS)) if (opcoes.some(([id]) => id === cru?.[campo])) r[campo] = cru[campo];
  for (const [campo, cabe] of Object.entries(DE_ESCREVER)) {
    const t = arrumar(cru?.[campo]);
    if (t && cabe(r) && !identifica(t)) r[campo] = t;
  }
  return r;
}

const UF = / (ac|al|ap|am|ba|ce|df|es|go|ma|mt|ms|mg|pa|pb|pr|pe|pi|rj|rn|rs|ro|rr|sc|sp|se|to)$/;
/** O que junta grafias da mesma resposta: "Sorocaba/SP" e "sorocaba"; "Acme Ltda." e "ACME". */
export function chaveDaResposta(campo, valor) {
  if (LISTAS[campo]) return valor;
  const t = valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bs[./]a\b\.?/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const curto = campo === 'cidade' ? t.replace(UF, '') : campo === 'empresa' ? t.replace(/( (ltda|me|epp|eireli|sa))+$/, '') : t;
  return curto || t || valor.toLowerCase();
}

/**
 * Os totais, a partir de quantas pessoas há por grafia: linhas { campo, chave, valor, n }.
 * Grupo menor que MINIMO nunca aparece pelo nome; e o tamanho do resto só é dito
 * quando ele próprio passa do mínimo.
 */
export function montarTotais(participantes, linhas) {
  if (participantes < MINIMO) return { participantes, minimo: MINIMO, perguntas: [] };
  const perguntas = Object.entries(PERGUNTAS).map(([campo, nome]) => {
    const grupos = new Map();
    for (const l of linhas.filter((x) => x.campo === campo)) {
      const g = grupos.get(l.chave) || { n: 0, maior: 0, texto: '' };
      g.n += l.n;
      if (l.n > g.maior) { g.maior = l.n; g.texto = LISTAS[campo]?.find(([id]) => id === l.chave)?.[1] || l.valor; }
      grupos.set(l.chave, g);
    }
    const todos = [...grupos.values()];
    const resto = todos.filter((g) => g.n < MINIMO).reduce((s, g) => s + g.n, 0);
    return {
      campo, nome, grupos: todos.filter((g) => g.n >= MINIMO).sort((a, b) => b.n - a.n).map(({ texto, n }) => ({ texto, n })),
      outras: resto >= MINIMO ? resto : resto ? 'poucas' : 0,
    };
  });
  return { participantes, minimo: MINIMO, perguntas };
}
