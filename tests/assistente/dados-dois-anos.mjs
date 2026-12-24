// Dois anos de movimento inventado (jan/2025 a dez/2026), para conferir as contas do
// assistente que olham para trás. Sempre os mesmos números: a "sorte" tem semente.
import fs from 'node:fs';

const fonte = fs.readFileSync(new URL('../navegador/firebase-falso.mjs', import.meta.url), 'utf8');
const D = new Function('window', `${fonte.slice(0, fonte.indexOf('window.__gravacoes = ['))};return DADOS`)({});
export const hoje = new Date(2026, 11, 21, 10);

let semente = 7;
const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
const dois = (n) => String(n).padStart(2, '0');
const CADA_MES = [ // descrição, categoria, quantas vezes, de, até, conta, forma
  ['Mercado', 'Alimentação', 4, 90, 420, 'conta_1', 'debito'], ['iFood', 'Alimentação', 3, 28, 95, 'conta_2', 'credito'],
  ['Uber', 'Transporte', 4, 12, 48, 'conta_2', 'credito'], ['Gasolina', 'Transporte', 2, 90, 210, 'conta_1', 'pix'],
  ['Farmácia', 'Saúde', 1, 25, 180, 'conta_1', 'pix'], ['Cinema', 'Lazer', 1, 40, 130, 'conta_2', 'credito'],
  ['Conta de luz', 'Casa', 1, 110, 260, 'conta_1', 'pix'], ['Netflix', 'Assinaturas', 1, 44.9, 44.9, 'conta_2', 'credito'],
];
const passado = [];
let id = 10000;
for (let k = 0; k < 23; k++) {
  const ano = 2025 + Math.floor(k / 12), mes = (k % 12) + 1;
  passado.push({ id: id++, descricao: 'Salário', valor: String(3900 + (k > 11 ? 350 : 0)), tipo: 'Receita', natureza: 'Receita', contaId: 'conta_1', pago: true, vencimento: `07/${dois(mes)}/${ano}`, dataLancamento: `07/${dois(mes)}/${ano}` });
  for (const [descricao, categoria, vezes, de, ate, contaId, forma] of CADA_MES) for (let n = 0; n < vezes; n++) {
    const data = `${dois(1 + Math.floor(sorte() * 28))}/${dois(mes)}/${ano}`;
    passado.push({ id: id++, descricao, categoria, valor: (de + sorte() * (ate - de)).toFixed(2), natureza: 'Despesa', contaId, forma, pago: true, vencimento: data, dataLancamento: data });
  }
}
export const dados = { ...D['userData/teste'], contas: D['userData/teste/contas'], lancamentos: [...D['userData/teste/despesas'], ...passado], categorias: [], cartoes: [] };
