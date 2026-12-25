// O nome de cada cartão ("Itaú Platinum") e a bandeira desenhada nele.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ESTILOS, nomeDoModelo } from '../../app/js/ui/cartao-visual.js';
import { BANCOS } from '../../app/js/dados/bancos.js';

test('nenhum cartão repete o nome do banco nem uma palavra', () => {
  for (const [banco, estilos] of Object.entries(ESTILOS)) {
    for (const [id] of estilos) {
      const nome = `${BANCOS[banco].nome} ${nomeDoModelo(banco, id, 'credito')}`.trim();
      const palavras = nome.toLowerCase().split(' ');
      assert.equal(new Set(palavras).size, palavras.length, nome);
    }
  }
});

test('o débito do Itaú não leva o nível do crédito', () => {
  assert.equal(nomeDoModelo('itau', '', 'credito'), 'Platinum');
  assert.equal(nomeDoModelo('itau', '', 'debito'), '');
  assert.equal(nomeDoModelo('nubank', '', 'debito'), 'Roxinho');
});

test('toda aparência com arte tem o arquivo no lugar', () => {
  for (const [banco, estilos] of Object.entries(ESTILOS)) {
    for (const [, , d] of estilos) if (d?.arte) assert.ok(fs.existsSync(new URL(`../../assets/cartoes/arte/${banco}-${d.arte}.svg`, import.meta.url)), `${banco}-${d.arte}`);
  }
});
