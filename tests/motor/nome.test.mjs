// O app se chama Vard. Em 25/12/2026 foi Varde por um dia, e o Mauro desistiu: o
// nome com E só fica para achar o atalho que alguém criou naquele dia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as marca from '../../app/js/ui/marca.js';

const raiz = new URL('../../', import.meta.url);
const ler = (p) => readFileSync(new URL(p, raiz), 'utf8');
const PODE = /\(ou Varde\)/g;

test('o nome com E não aparece nos textos', () => {
  const arquivos = ['app', 'conheca', 'servidor'].flatMap((p) => readdirSync(new URL(p, raiz), { recursive: true }).map((f) => `${p}/${f}`))
    .concat('index.html', 'README.md').filter((f) => /\.(m?js|html|css|svg|md|webmanifest)$/.test(f));
  assert.ok(arquivos.length > 100);
  assert.deepEqual(arquivos.filter((f) => /\bVarde\b/.test(ler(f).replace(PODE, ''))), []);
});

test('o logotipo escrito é o mesmo no app, no arquivo e na página de divulgação', () => {
  assert.equal(Object.keys(marca.LETRAS).join(''), 'ard');
  for (const p of ['app/marca/vard-logotipo.svg', 'conheca/index.html']) {
    const texto = ler(p);
    assert.ok(texto.includes(`0 0 ${marca.LOGOTIPO.largura} ${marca.LOGOTIPO.altura}`), p);
    for (const [letra, d] of Object.entries(marca.LETRAS)) assert.ok(texto.includes(d), `${p}: ${letra}`);
  }
});

test('o primeiro quadro (index.html) e a abertura usam as mesmas medidas da palavra', () => {
  const [, vw, px] = ler('app/js/ui/abertura.js').match(/vw \* 0\.(\d+), (\d+)/);
  const inicial = ler('app/index.html');
  assert.ok(inicial.includes(`min(${vw}vw, ${px}px)`));
  assert.ok(inicial.includes(`viewBox="0 0 ${marca.LOGOTIPO.largura} ${marca.LOGOTIPO.altura}"`));
});
