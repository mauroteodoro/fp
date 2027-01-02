import test from 'node:test';
import assert from 'node:assert/strict';
import { compor, juntar, raio } from '../../app/js/motor/pote-dinheiro.js';

test('as notas e moedas somam o valor no centavo, só com as que existem', () => {
  for (let c = 1; c <= 1500000; c = c < 3000 ? c + 1 : c + 613) {
    const { notas, moedas, soma, fora } = compor(c / 100);
    assert.equal(notas.reduce((s, n) => s + n * 100, 0) + moedas.reduce((s, m) => s + m, 0), soma);
    assert.equal(soma + fora, c, `R$ ${c / 100}`);
    assert.ok(moedas.length <= 26 && notas.length <= 90, `cabem: ${c / 100}`);
    assert.ok(notas.every((n) => [2, 5, 10, 20, 50, 100, 200].includes(n)) && moedas.every((m) => [1, 5, 10, 25, 50, 100].includes(m)));
  }
  assert.deepEqual(compor(0), { notas: [], moedas: [], soma: 0, fora: 0 });
  assert.equal(compor(-5).soma, 0);
  assert.equal(compor(12000).fora, 0);
  assert.ok(compor(60000).fora > 0);
});

for (const valor of [46.35, 1350.45, 6200]) test(`nenhuma nota atravessa outra, nem caindo: R$ ${valor}`, () => {
  const s = juntar(compor(valor).notas, 5), C = s.folhas;
  for (let q = 30; q <= s.fim * 30 + 1; q++) {
    s.ate(q / 30); if (q % 3) continue;
    for (let m = 1; m < C.length; m++) {
      const c = C[m], g = c.t + c.vira, cg = Math.cos(g), sg = Math.sin(g); if (c.z > 40 || c.ar) continue;
      for (let x = -c.L / 2; x <= c.L / 2; x += c.L / 10) for (let y = -c.A / 2; y <= c.A / 2; y += c.A / 6) {
        const a = c.a + (x * cg - y * sg) / c.arco, z = c.z + x * sg + y * cg, r = raio(c, a, z);
        if (q / 30 > s.fim) assert.ok(z < 12.25, 'a nota passa da tampa');
        for (let n = 0; n < m; n++) {
          const b = C[n]; let d = a - b.a; d -= Math.round(d / 6.283185) * 6.283185;
          const u = d * b.arco, w = z - b.z, h = b.t + b.vira, ch = Math.cos(h), sh = Math.sin(h);
          if (b.ar || Math.abs(u * ch + w * sh) > b.L / 2 || Math.abs(w * ch - u * sh) > b.A / 2) continue;
          assert.ok(raio(b, a, z) > r, `nota ${m} atravessa a ${n} em ${q / 30} s`);
        }
      }
    }
  }
});
