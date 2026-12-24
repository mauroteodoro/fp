// A pesquisa de público: só o que é resposta entra, nada identifica a pessoa, grupo
// pequeno não aparece e quem respondeu consegue mudar e retirar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { limparRespostas, chaveDaResposta, montarTotais, MINIMO, TAMANHO } from '../../app/js/motor/pesquisa.js';
import servidor from '../../servidor/app.js';
import { ligarPesquisa } from '../pesquisa-falsa.mjs';

const pessoa = (n, mais = {}) => ({ sub: `uid-${n}`, email: `p${n}@exemplo.com`, email_verified: true, ...mais });
const RESPOSTAS = { trabalho: 'clt', empresa: 'Acme Ltda.', cargo: 'Operador', idade: '25', cidade: 'Sorocaba - SP' };

test('só entram perguntas conhecidas, e nada que identifique', () => {
  assert.deepEqual(limparRespostas({ ...RESPOSTAS, salario: 5000, nome: 'Ana', idade: '33' }), { trabalho: 'clt', empresa: 'Acme Ltda.', cargo: 'Operador', cidade: 'Sorocaba - SP' });
  assert.deepEqual(limparRespostas({ trabalho: 'pj', empresa: 'Acme', cargo: 'Dono', ramo: 'comercio' }), { trabalho: 'pj', ramo: 'comercio' }, 'empresa e cargo são só de CLT');
  assert.deepEqual(limparRespostas({ cidade: 'ana@exemplo.com' }), {});
  assert.deepEqual(limparRespostas({ cidade: '15 99999-1234' }), {});
  assert.equal(limparRespostas({ cidade: 'x'.repeat(200) }).cidade.length, TAMANHO);
  assert.deepEqual(limparRespostas(null), {});
});

test('grafias da mesma resposta se juntam', () => {
  for (const c of ['Sorocaba - SP', 'sorocaba/sp', ' SOROCABA ']) assert.equal(chaveDaResposta('cidade', c), 'sorocaba');
  for (const e of ['Acme Ltda.', 'ACME', 'Acme S/A', 'acme s.a.']) assert.equal(chaveDaResposta('empresa', e), 'acme');
  assert.equal(chaveDaResposta('cidade', 'São Paulo'), 'sao paulo');
});

test('grupo pequeno nunca aparece pelo nome, nem o tamanho dele', () => {
  const linha = (valor, n) => ({ campo: 'empresa', chave: valor.toLowerCase(), valor, n });
  assert.deepEqual(montarTotais(MINIMO - 1, [linha('Acme', 4)]).perguntas, []);
  const empresa = (linhas) => montarTotais(20, linhas).perguntas.find((p) => p.campo === 'empresa');
  assert.deepEqual(empresa([linha('Acme', 5), linha('Beta', 4)]), { campo: 'empresa', nome: 'Empresa', grupos: [{ texto: 'Acme', n: 5 }], outras: 'poucas' });
  assert.equal(empresa([linha('Acme', 5), linha('Beta', 4), linha('Gama', 3)]).outras, 7);
  assert.ok(!JSON.stringify(empresa([linha('Acme', 5), linha('Beta', 4)])).includes('Beta'));
});

test('guarda sem id nem e-mail, e a pessoa muda e retira', async () => {
  const p = ligarPesquisa();
  assert.equal((await p.pedir(pessoa(1), 'PUT', { respostas: RESPOSTAS })).status, 400, 'aceitou sem o aceite');
  assert.equal(p.linhas().length, 0);
  assert.equal((await p.pedir(pessoa(1), 'PUT', { aceito: true, respostas: { ...RESPOSTAS, salario: 9000 } })).status, 200);
  await p.pedir(pessoa(2), 'PUT', { aceito: true, respostas: { idade: '45' } });
  const guardado = JSON.stringify(p.linhas());
  assert.doesNotMatch(guardado, /uid-|@|9000/);
  assert.equal(new Set(p.linhas().map((l) => l.codigo)).size, p.linhas().length, 'um código por resposta: elas não se ligam');
  assert.deepEqual(await (await p.pedir(pessoa(1), 'GET')).json(), { respostas: RESPOSTAS, dono: false });
  await p.pedir(pessoa(1), 'PUT', { aceito: true, respostas: { idade: '35' } });
  assert.deepEqual((await (await p.pedir(pessoa(1), 'GET')).json()).respostas, { idade: '35' });
  await p.pedir(pessoa(1), 'DELETE');
  await p.pedir(pessoa(1), 'DELETE'); // de novo não é erro
  assert.equal((await (await p.pedir(pessoa(1), 'GET')).json()).respostas, null);
  assert.equal(p.linhas().length, 2, 'mexeu nas respostas de outra pessoa');
});

test('os totais são só do dono, com o e-mail confirmado', async () => {
  const p = ligarPesquisa({ dono: 'dono@exemplo.com' });
  for (let n = 0; n < 6; n++) await p.pedir(pessoa(n), 'PUT', { aceito: true, respostas: { ...RESPOSTAS, empresa: n ? 'ACME' : 'Outra' } });
  const ver = (c) => p.pedir(c, 'GET', null, '/totais');
  assert.equal((await ver(pessoa(1))).status, 403);
  assert.equal((await ver(pessoa(1, { email: 'dono@exemplo.com', email_verified: false }))).status, 403);
  assert.equal((await ligarPesquisa().pedir(pessoa(1, { email: '' }), 'GET', null, '/totais')).status, 403, 'sem dono definido, ninguém vê');
  const t = await (await ver(pessoa(9, { email: 'Dono@exemplo.com' }))).json();
  assert.equal(t.participantes, 6);
  assert.deepEqual(t.perguntas.find((x) => x.campo === 'empresa').grupos, [{ texto: 'ACME', n: 5 }]);
  assert.ok(!JSON.stringify(t).includes('Outra"'));
});

test('sem crachá, a pesquisa não responde', async () => {
  for (const c of ['/pesquisa', '/pesquisa/totais']) assert.equal((await servidor.fetch(new Request(`https://x${c}`), {})).status, 401);
});
