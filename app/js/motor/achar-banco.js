// A lupinha da escolha do banco: acha pelo nome, pelo número ("260"), pela loja ou pelo
// nome do app, sem ligar para acento, espaço ou maiúscula. Sem DOM.
import { BANCOS } from '../dados/bancos.js';
import { semAcento } from './busca.js';

const palavras = (t) => semAcento(t).split(/[^a-z0-9]+/).filter(Boolean);

/** O banco `id` responde a `busca`? Busca vazia responde sempre. */
export function bancoAchado(id, busca) {
  const pedido = palavras(busca).filter((p) => !['banco', 'do', 'da', 'de'].includes(p));
  if (!pedido.length) return true;
  const b = BANCOS[id];
  const dele = palavras(`${b.nome} ${b.busca || ''}`);
  return pedido.every((p) => dele.some((d) => d.startsWith(p))) || palavras(b.nome).join('').startsWith(pedido.join(''));
}
