// Que empresa é a deste lançamento? Primeiro a descrição, depois a observação ("Geladeira",
// observação "Casas Bahia"). Fabricante não conta: o logo é de quem vende ou presta o serviço,
// não da marca do produto. Sem DOM.
import { acharMarca } from './marcas.js';

const guardadas = new Map(); // as listas redesenham muito; a mesma frase dá sempre a mesma marca
export function marcaDoLancamento(l) {
  const descricao = String(l.descricaoOriginal || l.descricao || ''), observacao = String(l.observacao || ''), loja = String(l.loja || '');
  const chave = `${loja}\n${descricao}\n${observacao}`;
  if (!guardadas.has(chave)) {
    if (guardadas.size > 3000) guardadas.clear();
    guardadas.set(chave, acharMarca(loja, { tipo: 'empresa' }) || acharMarca(descricao, { tipo: 'empresa' }) || acharMarca(observacao, { tipo: 'empresa' }) || null);
  }
  return guardadas.get(chave);
}
