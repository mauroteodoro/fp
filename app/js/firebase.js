// Firebase do Norte: mesmo projeto e mesmos dados do app atual.
// Leitura livre. Gravação só por app/js/dados/gravacao.js, que faz backup
// antes da primeira gravação e grava no mesmo formato do app atual.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, collection, getDocs, setDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getStorage, ref, uploadString, getDownloadURL } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';

const app = initializeApp({
  apiKey: 'AIzaSyAGMWr0bZyNhiuquF1RKS-OnP_-76n1cjo',
  authDomain: 'financas-pessoais-mauro.firebaseapp.com',
  projectId: 'financas-pessoais-mauro',
  storageBucket: 'financas-pessoais-mauro.firebasestorage.app',
  messagingSenderId: '186869635998',
  appId: '1:186869635998:web:b903b899944a98853d148f',
});

export const auth = getAuth(app);
export const db = getFirestore(app);
const storage = getStorage(app);

export const aoMudarSessao = (fn) => onAuthStateChanged(auth, fn);
export const entrar = (email, senha) => signInWithEmailAndPassword(auth, email, senha);
export const sair = () => signOut(auth);
export const recuperarSenha = (email) => sendPasswordResetEmail(auth, email);

/** Leitura do Firestore, nada além disso. */
export const ler = {
  documento: (...caminho) => getDoc(doc(db, ...caminho)),
  colecao: (...caminho) => getDocs(collection(db, ...caminho)),
};

/** Gravação de documento inteiro (como o app atual faz). Use via dados/gravacao.js. */
export const escrever = {
  documento: (caminho, dados) => setDoc(doc(db, ...caminho), dados),
  apagar: (caminho) => deleteDoc(doc(db, ...caminho)),
  /** Troca só os campos dados (cada um inteiro) e mantém o resto do documento. */
  campos: (caminho, campos) => setDoc(doc(db, ...caminho), campos, { mergeFields: Object.keys(campos) }),
};

/** Envia um arquivo (data URL) para o Storage e devolve a URL pública. Mesma pasta do app atual. */
export async function enviarArquivo(caminho, dataUrl) {
  const r = ref(storage, caminho);
  await uploadString(r, dataUrl, 'data_url');
  return getDownloadURL(r);
}
