// O app se chama Varde desde 25/12/2026. O nome antigo (Vard) só pode ficar em
// endereços, chaves de dados e nestes dois lugares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as marca from '../../app/js/ui/marca.js';

const raiz = new URL('../../', import.meta.url);
const ler = (p) => readFileSync(new URL(p, raiz), 'utf8');
const PODE = /'Vard \| Teste \| '|\(ou Vard, se for antigo\)/g; // o marcador que o servidor reconhece; o atalho criado antes da troca

test('o nome antigo não aparece nos textos', () => {
  const arquivos = ['app', 'conheca', 'servidor'].flatMap((p) => readdirSync(new URL(p, raiz), { recursive: true }).map((f) => `${p}/${f}`))
    .concat('index.html', 'README.md').filter((f) => /\.(m?js|html|css|svg|md|webmanifest)$/.test(f));
  assert.ok(arquivos.length > 100);
  assert.deepEqual(arquivos.filter((f) => /\bVard\b/.test(ler(f).replace(PODE, ''))), []);
});

test('o logotipo escrito é o mesmo no app, no arquivo e na página de divulgação', () => {
  assert.equal(Object.keys(marca.LETRAS).join(''), 'arde');
  for (const p of ['app/marca/vard-logotipo.svg', 'conheca/index.html']) {
    const texto = ler(p);
    assert.ok(texto.includes(`0 0 ${marca.LOGOTIPO.largura} ${marca.LOGOTIPO.altura}`), p);
    for (const [letra, d] of Object.entries(marca.LETRAS)) assert.ok(texto.includes(d), `${p}: ${letra}`);
  }
});
