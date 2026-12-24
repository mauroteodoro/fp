// As regras de fábrica do assistente: [a conta que o app sabe fazer, ...jeitos de pedi-la].
// São o ponto de partida; o resto cada aparelho aprende com a IA (aprender.js). Cada
// frase vale também para outro mês, outro valor e outra ordem ou palavra de mesmo
// sentido (sentido.js). Uma conta nova não entra aqui: entra em consultas.js.
export const DE_FABRICA = [
  ['como fica março', 'vou me ferrar em março', 'vai sobrar em março', 'vou ficar de boa em março', 'vai faltar em março', 'consigo pagar tudo em março', 'vou ter folga em março'],
  ['como fica este mes', 'estou ferrado este mes', 'vou me ferrar', 'estou de boa', 'estou de boa este mes'],
  ['posso comprar 200', 'posso gastar 200', 'se eu gastar 200 vou me ferrar', 'vou me ferrar se eu comprar 200', 'posso pagar 200', 'se eu gastar 200 vou ficar de boa'],
  ['quanto posso gastar', 'posso gastar', 'posso gastar este mes', 'posso gastar mais', 'posso comprar mais', 'posso gastar mais este mes'],
  ['quanto gastei em março', 'gastei em março'],
  ['quanto gastei com mercado em março', 'gastei com mercado em março'],
  ['quanto gastei com mercado', 'gastei com mercado'],
  ['quanto entrou em março', 'ganhei em março', 'recebi em março'],
  ['o que vence em março', 'preciso pagar em março', 'o que tenho conta para pagar em março'],
];
