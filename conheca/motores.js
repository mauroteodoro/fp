// Os motores do app que a página de divulgação usa de verdade: o que entende a
// fala e o que calcula INSS e IRRF. Carregados só quando a pessoa chega perto.
import { entenderFala } from '../app/js/motor/assistente.js';
import { detalharINSS, detalharIRRF, ULTIMO_ANO_TABELA } from '../app/js/motor/impostos.js';
import { FORMAS } from '../app/js/motor/cartoes.js';

export { TERMOS, PRIVACIDADE } from '../app/js/textos/legais.js';
export const ANO = ULTIMO_ANO_TABELA;

const EXEMPLO = {
  contas: [{ id: 'conta', nome: 'Conta principal', banco: 'outros', saldoInicial: 0 }],
  cartoes: [{ id: 'cartao', tipo: 'credito', contaId: 'conta', final: '4821', fechamento: 3, vencimento: 10 }],
  lancamentos: [], perfil: {}, categorias: [],
};

/** A frase como o app a entenderia, ou null. */
export function entender(frase) {
  const f = entenderFala(frase, EXEMPLO, new Date(), { parcial: true });
  if (!f) return null;
  const entra = f.natureza === 'Receita';
  return {
    entra, valor: f.valor, descricao: f.semDescricao ? '' : f.descricao, categoria: f.categoria, subcategoria: f.subcategoria, data: f.dataLancamento,
    como: entra ? 'Entrada' : f.parcelas > 1 ? `${FORMAS[f.forma]} em ${f.parcelas}x` : FORMAS[f.forma], todoMes: f.tipo === 'Recorrente',
  };
}

/** Quanto sobra do salário bruto de um mês comum, sem outros descontos. */
export function salario(bruto, dependentes) {
  const inss = detalharINSS(bruto).valor;
  const irrf = detalharIRRF({ rendimento: bruto, inss, dependentes }).valor;
  return { inss, irrf, liquido: Math.round((bruto - inss - irrf) * 100) / 100 };
}
