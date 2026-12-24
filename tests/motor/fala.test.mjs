// A fala do assistente: o som vira um WAV enxuto e o texto perde os vícios da
// fala sem perder nada do que foi dito.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TAXA, reamostrar, soAVoz, paraWav, paraBase64, arrumarFala } from '../../app/js/motor/fala.js';

const tom = (s, taxa, forca = 0.2) => Float32Array.from({ length: s * taxa }, (_, i) => forca * Math.sin((i / taxa) * 2 * Math.PI * 220));

test('reamostra para 16 kHz sem mudar a duração nem o volume', () => {
  for (const taxa of [48000, 44100, 24000, 16000]) {
    const s = tom(1, taxa), r = reamostrar([s.subarray(0, 5000), s.subarray(5000)], taxa);
    assert.ok(Math.abs(r.length - TAXA) <= 1, `${taxa}: ${r.length}`);
    assert.ok(Math.abs(Math.max(...r) - 0.2) < 0.01);
  }
});

test('corta o silêncio das pontas, guarda as pausas, e silêncio puro não vai', () => {
  const som = new Float32Array(TAXA * 7); // 2 s nada, 1 s voz, 1 s pausa, 1 s voz, 2 s nada
  som.set(tom(1, TAXA), TAXA * 2); som.set(tom(1, TAXA), TAXA * 4);
  assert.ok(Math.abs(soAVoz(som).length / TAXA - 3.5) < 0.11);
  assert.equal(soAVoz(new Float32Array(TAXA).fill(0.001)), null);
});

test('o WAV tem o cabeçalho certo e o base64 emenda os pedaços', () => {
  const w = paraWav(tom(1, TAXA)), b = Buffer.from(w);
  assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWAVE');
  assert.equal(b.readUInt32LE(24), TAXA); assert.equal(b.readUInt32LE(40), TAXA * 2);
  assert.equal(paraBase64(w), b.toString('base64'));
});

test('tira os vícios da fala e deixa o resto igual', () => {
  const casos = {
    'é, hã, quanto quanto eu gastei no mercado, né?': 'É, quanto eu gastei no mercado?',
    'Eu quero, eu quero saber do vale, sabe?': 'Eu quero saber do vale?',
    'gastei R$ 25,90 no mercado, né, e R$ 25,90 na padaria.': 'Gastei R$ 25,90 no mercado, e R$ 25,90 na padaria.',
    'Como tá? Você sabe?': 'Como tá? Você sabe?',
    'Não, não é muito muito caro.': 'Não, não é muito muito caro.',
    'A anuidade do Nubank, 10 10 de janeiro.': 'A anuidade do Nubank, 10 10 de janeiro.',
    'Hum.': '',
  };
  for (const [de, para] of Object.entries(casos)) assert.equal(arrumarFala(de), para);
});
