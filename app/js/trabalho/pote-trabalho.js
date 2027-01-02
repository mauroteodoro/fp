// Faz a conta do dinheiro caindo fora da tela (num Worker), para o app não engasgar: manda os quadros
// prontos, 30 por segundo, e espera a tela devolver cada um antes de encher a memória.
import { malhas } from '../motor/pote-dinheiro.js';

let chegou = null;
const livres = [];
const pegar = () => (livres.length ? Promise.resolve(livres.pop()) : new Promise((ok) => { chegou = ok; }));

async function comecar({ comp, semente, moedas, direto }) {
  const gravado = await (await fetch(moedas)).json(), m = malhas(comp, gravado, semente);
  const folgas = direto ? 1 : Math.max(10, Math.min(45, Math.floor(40e6 / (m.tot * 20 || 1))));
  for (let i = 0; i < folgas; i++) livres.push([new Float32Array(m.tot * 3), new Int16Array(m.tot * 4)]);
  const quadros = direto ? 1 : Math.ceil(m.fim * 30) + 1;
  postMessage({ tipo: 'malhas', uv: m.uv, idx: m.idx, tot: m.tot, fecha: m.fecha, quadros }, [m.uv.buffer, m.idx.buffer]);
  for (let q = 0; q < quadros; q++) {
    const [pos, nor] = await pegar();
    m.montar(direto ? Infinity : q / 30, pos, nor);
    postMessage({ tipo: 'quadro', q, pos, nor }, [pos.buffer, nor.buffer]);
    await new Promise((ok) => { setTimeout(ok); }); // deixa entrar os que a tela devolveu
  }
}
onmessage = ({ data }) => {
  if (data.tipo === 'comecar') { comecar(data).catch((e) => postMessage({ tipo: 'erro', motivo: String(e) })); return; }
  const par = [data.pos, data.nor];
  if (chegou) { const ok = chegou; chegou = null; ok(par); } else livres.push(par);
};
