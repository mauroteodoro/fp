// As regras do Firestore (../../firestore.rules) no emulador: a conta B não lê, não muda e
// não apaga nada da conta A; sem login não entra; não dá para criar no lugar de outra pessoa.
// Rodar: npm install && npm test (precisa de Java).
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, collectionGroup } from 'firebase/firestore';

const CHAVE = 'k'.repeat(32);
let env, ana, bia, fora;

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-vard', firestore: { rules: fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') } });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'userData/ana'), { caixaNotificacoes: CHAVE, saldo: 1 });
    for (const col of ['despesas', 'contas', 'categorias', 'anexos', 'backups']) await setDoc(doc(db, 'userData/ana', col, 'um'), { valor: 10 });
    await setDoc(doc(db, 'caixa/ana', CHAVE, 'aviso'), { texto: 'Compra de R$ 10' });
  });
  ana = env.authenticatedContext('ana').firestore();
  bia = env.authenticatedContext('bia').firestore();
  fora = env.unauthenticatedContext().firestore();
});
after(() => env.cleanup());

const DA_ANA = ['userData/ana', ...['despesas', 'contas', 'categorias', 'anexos', 'backups'].map((c) => `userData/ana/${c}/um`), `caixa/ana/${CHAVE}/aviso`];
const LISTAS = [...['despesas', 'contas', 'categorias', 'anexos', 'backups'].map((c) => `userData/ana/${c}`), `caixa/ana/${CHAVE}`];

test('a dona lê, muda e apaga o que é dela', async () => {
  for (const p of DA_ANA) await assertSucceeds(getDoc(doc(ana, p)));
  for (const p of LISTAS) await assertSucceeds(getDocs(collection(ana, p)));
  await assertSucceeds(setDoc(doc(ana, 'userData/ana/despesas/dois'), { valor: 1 }));
  await assertSucceeds(updateDoc(doc(ana, 'userData/ana/despesas/dois'), { valor: 2 }));
  await assertSucceeds(deleteDoc(doc(ana, 'userData/ana/despesas/dois')));
});

for (const [nome, quem] of [['a conta B', () => bia], ['quem não fez login', () => fora]]) {
  test(`${nome} não lê, não lista, não muda e não apaga nada da conta A`, async () => {
    const db = quem();
    for (const p of DA_ANA) {
      await assertFails(getDoc(doc(db, p)));
      await assertFails(updateDoc(doc(db, p), { valor: 999 }));
      await assertFails(deleteDoc(doc(db, p)));
    }
    for (const p of LISTAS) await assertFails(getDocs(collection(db, p)));
    await assertFails(getDocs(collection(db, 'userData')));
    await assertFails(getDocs(collectionGroup(db, 'despesas')));
  });

  test(`${nome} não cria registro no lugar da conta A (dono forjado)`, async () => {
    const db = quem();
    await assertFails(setDoc(doc(db, 'userData/ana/despesas/forjado'), { valor: 1, uid: 'ana' }));
    await assertFails(setDoc(doc(db, 'userData/ana'), { uid: 'ana' }));
    await assertFails(setDoc(doc(db, 'userData/nova-pessoa'), { uid: 'nova-pessoa' }));
  });
}

test('fora dos caminhos do app, tudo é negado, até para quem está logado', async () => {
  await assertFails(setDoc(doc(bia, 'qualquer/coisa'), { a: 1 }));
  await assertFails(getDoc(doc(bia, 'qualquer/coisa')));
  await assertFails(setDoc(doc(bia, 'userData/bia/outra/um'), { a: 1 }));
  await assertFails(setDoc(doc(bia, 'userData/bia/despesas/um/fundo/x'), { a: 1 }));
});

test('o aviso do banco: só com a chave certa e só um texto curto', async () => {
  await assertSucceeds(setDoc(doc(fora, 'caixa/ana', CHAVE, 'novo'), { texto: 'Pix recebido' }));
  await assertFails(setDoc(doc(fora, 'caixa/ana', 'x'.repeat(32), 'novo'), { texto: 'oi' }));
  await assertFails(setDoc(doc(fora, 'caixa/bia', CHAVE, 'novo'), { texto: 'oi' }));
  await assertFails(setDoc(doc(fora, 'caixa/ana', CHAVE, 'grande'), { texto: 'a'.repeat(601) }));
  await assertFails(setDoc(doc(fora, 'caixa/ana', CHAVE, 'campo'), { texto: 'oi', outro: 1 }));
  await assertFails(setDoc(doc(fora, 'caixa/ana', CHAVE, 'novo'), { texto: 'troca' }));
});
