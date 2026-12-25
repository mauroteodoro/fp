// O aviso do servidor (servidor/aviso.js): a cifra confere com o exemplo da norma, a
// assinatura vale e só conta o que o app também conta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cifrar, assinar, novaChave, avisoDe, ehMovimento, corpoDaCaixa } from '../../servidor/aviso.js';
import { lerNotificacao } from '../../app/js/motor/notificacao.js';

const de = (s) => new Uint8Array(Buffer.from(s, 'base64url'));

test('cifra igual à do exemplo da RFC 8291', async () => {
  const publica = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const b = Buffer.from(publica, 'base64url');
  const jwk = { kty: 'EC', crv: 'P-256', x: b.subarray(1, 33).toString('base64url'), y: b.subarray(33).toString('base64url') };
  const alg = { name: 'ECDH', namedCurve: 'P-256' };
  const par = {
    publicKey: await crypto.subtle.importKey('raw', b, alg, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, alg, false, ['deriveBits']),
  };
  const r = await cifrar('When I grow up, I want to be a watermelon', {
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  }, { par, sal: de('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(Buffer.from(r).toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('assinatura válida, para o servidor certo', async () => {
  const chaves = await novaChave();
  const [, t, k] = (await assinar('https://web.push.apple.com/abc', chaves)).match(/^vapid t=(.+), k=(.+)$/);
  const [cab, corpo, ass] = t.split('.');
  const pub = await crypto.subtle.importKey('raw', de(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, de(ass), new TextEncoder().encode(`${cab}.${corpo}`)));
  const { aud, exp } = JSON.parse(Buffer.from(corpo, 'base64url'));
  assert.equal(aud, 'https://web.push.apple.com');
  assert.ok(exp - Date.now() / 1000 < 24 * 3600);
});

test('conta o mesmo que o app', () => {
  const dados = { contas: [], cartoes: [], lancamentos: [], perfil: {}, brutos: { raiz: {} } };
  for (const t of ['Itaú | Compra aprovada | Compra no débito de R$ 45,90 em POSTO SHELL', 'Itaú | Pix recebido | Você recebeu um Pix de R$ 0,01 de ANA',
    'Inter | Oferta | Ganhe até R$ 50,00 de cashback', 'Itaú | Compra não autorizada | R$ 30,00 em LOJA', ' |  | ', 'Vard | Teste | Teste do Varde', 'Nubank | Fatura | Sua fatura de R$ 300,00 fechou']) {
    assert.equal(ehMovimento(t), ['movimento', 'duvida'].includes(lerNotificacao(t, dados)?.tipo), t);
  }
});

test('o corpo é acertado antes de ir para a caixa', () => {
  const texto = (corpo) => JSON.parse(corpoDaCaixa(corpo)).fields.texto.stringValue;
  const com = (t) => JSON.stringify({ fields: { texto: { stringValue: t } } });
  const pix = 'BTG Pactual | Pix recebido | Você recebeu R$ 1,00 de Ana';
  assert.equal(texto(com(pix)), pix);
  // montado à mão, com aspas e quebra de linha soltas
  assert.equal(texto('{"fields":{"texto":{"stringValue":"BTG | Pix "recebido" | Você recebeu\nR$ 1,00 de Ana"}}}'), 'BTG | Pix "recebido" | Você recebeu R$ 1,00 de Ana');
  assert.equal(texto(com(`${pix} ${'x'.repeat(900)}`)).length, 600);
  // o código de segurança não é guardado; o teste do Varde e o que não dá para entender seguem como vieram
  assert.equal(texto(com('Itaú | Código | Seu código de segurança é 123456')), ' |  | ');
  assert.equal(texto(com('Vard | Teste | Teste do Varde')), 'Vard | Teste | Teste do Varde');
  assert.equal(corpoDaCaixa('{"outra":1}'), '{"outra":1}');
});

test('o aviso leva o número', () => {
  const a = avisoDe(3);
  assert.equal(a.web_push, 8030);
  assert.equal(a.app_badge, '3');
  assert.match(a.notification.title, /^3 movimentos/);
  assert.match(avisoDe(1).notification.title, /^1 movimento /);
});
