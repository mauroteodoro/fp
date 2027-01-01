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
  for (const p of ['app/marca/vard-logotipo.svg', 'conheca/index.html']) {
    const texto = ler(p);
    assert.ok(texto.includes(`viewBox="${marca.NOME.caixa}"`), p);
    assert.ok(texto.includes(marca.NOME.linha), p);
  }
});

test('o símbolo é o mesmo no app, no arquivo, no primeiro quadro e na página de divulgação', () => {
  for (const p of ['app/marca/vard-simbolo.svg', 'app/index.html', 'conheca/index.html']) {
    const texto = ler(p);
    assert.ok(texto.includes(`viewBox="${marca.SIMBOLO.caixa}"`), p);
    marca.PEDRAS.forEach((d, i) => assert.ok(texto.includes(d), `${p}: pedra ${i + 1}`));
  }
});
