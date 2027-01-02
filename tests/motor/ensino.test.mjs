// Ensinar o app: a pergunta sai sem nomes nem valores, o servidor não sabe de quem é e só o dono lê.
import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../../servidor/app.js';
import { mascarar } from '../../app/js/motor/mascarar.js';
import { POR_VEZ, LETRAS, POR_DIA } from '../../servidor/ensino.js';
import { ligarEnsino } from '../ensino-falso.mjs';

const DADOS = {
  contas: [{ id: 'c1', banco: 'itau', nome: 'Itaú' }], metas: [{ nome: 'Viagem para Ushuaia' }],
  lancamentos: [{ descricao: 'Terapia Cleusinha' }, { descricao: 'Mercado do mês' }],
  brutos: { raiz: { perfil: { nome: 'Zoroastro Teles', empresa: 'Metalpax', cidade: 'Iperó - SP' } }, contas: [], categorias: [], despesas: new Map([['1', { descricao: 'pensão do quico' }]]) },
};
test('nomes, bancos, marcas, valores, datas e contatos saem do texto', () => {
  for (const [de, para] of [
    ['Quanto paguei pro João em março?', 'Quanto paguei pro [nome] em março?'],
    ['quanto devo pro zezinho', 'quanto devo pro [nome]'],
    ['se eu vender o carro por vinte e cinco mil reais dá pra quitar o Itaú?', 'se eu vender o carro por [valor] dá pra quitar o [banco]?'],
    ['Zoroastro pode gastar R$ 1.234,56 no Netflix?', '[nome] pode gastar [valor] no [marca]?'],
    ['a cleusinha aumentou o preço da terapia', 'a [nome] aumentou o preço da terapia'],
    ['meu cpf é 123.456.789-00 e email ana@b.com ok?', 'meu cpf é [número] e email [contato] ok?'],
    ['metalpax paga quando?', '[nome] paga quando?'],
    ['a pensão do quico vale a pena?', 'a [nome] vale a pena?'],
    ['quanto o Marco me deve', 'quanto o [nome] me deve'],
    ['dá pra ir pra ushuaia em março', 'dá pra ir pra [nome] em março'],
    ['me liga no (11) 98765-4321 depois', null],
  ]) { const r = mascarar(de, DADOS); if (para) assert.equal(r, para); assert.ok(!/\d|@/.test(r), r); }
});
test('a pergunta sem nada da pessoa fica inteira, para ensinar', () => {
  for (const p of ['vale a pena trocar o streaming por um mais barato', 'Como organizar as contas da casa?', 'e se meu salário cair antes?']) assert.equal(mascarar(p, DADOS), p);
});
test('sem conteúdo ou comprida demais, não vai', () => {
  for (const p of ['', 'Maria', 'R$ 50', `quero ${'muito '.repeat(60)}`]) assert.equal(mascarar(p, DADOS), '');
});

const DONO = { sub: 'dono', email: 'dono@exemplo.com', email_verified: true };
const pessoa = (n) => ({ sub: `uid-${n}`, email: `${n}@exemplo.com`, email_verified: true });
const AGORA = Date.UTC(2027, 0, 2, 15), DIA = 864e5;
const ligar = () => ligarEnsino({ dono: DONO.email });

test('sem login ninguém manda nem lê', async () => {
  for (const [c, method] of [['', 'POST'], ['', 'GET'], ['/apagar', 'POST']]) assert.equal((await servidor.fetch(new Request(`https://x/ensino${c}`, { method }), {})).status, 401);
});
test('guarda só o texto e a semana, e tira número que escapou', async () => {
  const s = ligar();
  assert.equal((await s.pedir(pessoa('ana'), 'POST', { perguntas: ['como fica o dia 12', 'vale a pena'], nome: 'Ana' }, '', AGORA)).status, 200);
  assert.deepEqual(Object.keys(s.linhas()[0]).sort(), ['id', 'semana', 'texto']);
  assert.deepEqual(s.linhas().map((l) => l.texto).sort(), ['como fica o dia [número]', 'vale a pena']);
  assert.equal(s.linhas()[0].semana, '2026-12-28');
  assert.ok(!/uid|\bana\b|@/i.test(JSON.stringify([s.linhas(), s.pedidos])));
});
test('só o dono lê e apaga', async () => {
  const s = ligar(), c = pessoa('bia');
  await s.pedir(c, 'POST', { perguntas: ['uma pergunta', 'outra pergunta'] }, '', AGORA);
  for (const quem of [c, { ...DONO, email_verified: false }]) {
    assert.equal((await s.pedir(quem, 'GET')).status, 403);
    assert.equal((await s.pedir(quem, 'POST', { tudo: true }, '/apagar')).status, 403);
  }
  const { perguntas } = await (await s.pedir(DONO, 'GET', undefined, '', AGORA)).json();
  assert.equal(perguntas.length, 2);
  await s.pedir(DONO, 'POST', { id: perguntas[0].id }, '/apagar');
  assert.equal(s.linhas().length, 1);
  assert.equal((await s.pedir(DONO, 'POST', {}, '/apagar')).status, 400);
  await s.pedir(DONO, 'POST', { tudo: true }, '/apagar');
  assert.equal(s.linhas().length, 0);
});
test('some em até 90 dias, mesmo sem ninguém abrir a lista', async () => {
  const s = ligar();
  await s.pedir(pessoa('leo'), 'POST', { perguntas: ['uma pergunta'] }, '', AGORA);
  assert.ok(s.alarme());
  await s.caixa.alarm(AGORA + 80 * DIA);
  assert.equal(s.linhas().length, 1);
  await s.caixa.alarm(AGORA + 89 * DIA);
  assert.equal(s.linhas().length, 0);
});
test('recusa o que está errado ou demais', async () => {
  const s = ligar(), c = pessoa('caio');
  const status = async (perguntas) => (await s.pedir(c, 'POST', { perguntas }, '', AGORA)).status;
  for (const p of [undefined, [], [''], [5], ['a'.repeat(LETRAS + 1)], Array(POR_VEZ + 1).fill('oi')]) assert.equal(await status(p), 400);
  for (let i = 0; i < POR_DIA / POR_VEZ; i++) assert.equal(await status(Array(POR_VEZ).fill('é'.repeat(LETRAS))), 200);
  assert.equal(await status(['mais uma']), 429);
});
