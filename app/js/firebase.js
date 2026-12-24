// Firebase do Norte: mesmo projeto e mesmos dados do app atual.
// Leitura livre. Gravação só por app/js/dados/gravacao.js, que faz backup
// antes da primeira gravação e grava no mesmo formato do app atual.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  GoogleAuthProvider, signInWithPopup, linkWithPopup, linkWithCredential, deleteUser,
  EmailAuthProvider, reauthenticateWithPopup, reauthenticateWithCredential,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, collection, getDocs, setDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyAGMWr0bZyNhiuquF1RKS-OnP_-76n1cjo',
  authDomain: 'financas-pessoais-mauro.firebaseapp.com',
  projectId: 'financas-pessoais-mauro',
  messagingSenderId: '186869635998',
  appId: '1:186869635998:web:b903b899944a98853d148f',
});

export const auth = getAuth(app);
export const db = getFirestore(app);

auth.languageCode = 'pt';

// ---------- Entrar ----------
// O Google abre numa janela (o redirecionamento não funciona fora do
// domínio do Firebase nos navegadores de hoje). Precisa estar ligado em
// Firebase > Authentication > Método de login.
const PROVEDORES = {
  google: () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; },
};
const ID_PROVEDOR = { google: 'google.com' };
const CLASSE = { google: GoogleAuthProvider };

/** Credencial do Google esperando a pessoa entrar com o e-mail para ser conectada. */
let pendente = null;
export const conexaoPendente = () => pendente?.provedor || null;

export const aoMudarSessao = (fn) => onAuthStateChanged(auth, fn);
export const sair = () => { pendente = null; return signOut(auth); };
export const recuperarSenha = (email) => sendPasswordResetEmail(auth, email);

/** Entra com e-mail e, se havia uma conta Google esperando, conecta as duas. */
export async function entrar(email, senha) {
  const r = await signInWithEmailAndPassword(auth, email, senha);
  if (!pendente) return { conectou: null };
  const { provedor, credencial } = pendente;
  pendente = null;
  try { await linkWithCredential(r.user, credencial); return { conectou: provedor }; } catch (e) {
    console.warn('Norte: conta não conectada', e?.code);
    return { conectou: false };
  }
}

export async function entrarCom(provedor) {
  try {
    const r = await signInWithPopup(auth, PROVEDORES[provedor]());
    const credencial = CLASSE[provedor].credentialFromResult(r);
    pendente = credencial ? { provedor, credencial, uid: r.user.uid } : null;
  } catch (e) {
    // O e-mail já tem conta com senha: guarda a credencial para conectar depois.
    if (e?.code === 'auth/account-exists-with-different-credential') {
      const credencial = CLASSE[provedor].credentialFromError(e);
      if (credencial) pendente = { provedor, credencial };
      e.email = e.customData?.email || '';
    }
    throw e;
  }
}

/** Conecta Google à conta que já está aberta: os dados continuam os mesmos. */
export async function conectar(provedor) {
  await linkWithPopup(auth.currentUser, PROVEDORES[provedor]());
}

/**
 * Entrou com Google, mas os dados estão na conta de e-mail: desfaz o
 * acesso vazio que acabou de nascer (senão ele impede de conectar as duas) e
 * volta ao login, com a credencial guardada. Só apaga um acesso criado agora.
 */
export async function trocarPelaContaDeEmail() {
  const u = auth.currentUser;
  const nasceuAgora = u && Date.now() - new Date(u.metadata?.creationTime || 0) < 30 * 60 * 1000;
  const senha = u?.providerData?.some((p) => p.providerId === 'password');
  if (nasceuAgora && !senha) await deleteUser(u);
  else { pendente = null; await signOut(auth); }
}

/**
 * Prova de novo quem é, antes de apagar a conta: 'google' (chamar direto do toque,
 * porque abre janela) ou 'senha'. O Firebase só apaga um acesso confirmado há pouco.
 */
export async function confirmarAcesso(jeito, senha) {
  const u = auth.currentUser;
  if (jeito === 'senha') { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, senha)); return; }
  const p = PROVEDORES[jeito]();
  const { email } = dadosDaConta(u);
  if (email) p.setCustomParameters({ login_hint: email });
  await reauthenticateWithPopup(u, p);
}
/** Apaga o acesso em si (o login). Os dados precisam ter saído antes: depois disso ninguém mais alcança. */
export const apagarAcesso = () => { pendente = null; return deleteUser(auth.currentUser); };

/** O que o Norte mostra de quem entrou: nome, e-mail, foto e contas conectadas. */
export function dadosDaConta(u) {
  const provs = u?.providerData || [];
  const google = provs.find((p) => p.providerId === 'google.com');
  const foto = google?.photoURL || u?.photoURL || provs.find((p) => p.photoURL)?.photoURL || '';
  return {
    nome: u?.displayName || provs.find((p) => p.displayName)?.displayName || '',
    email: u?.email || provs.find((p) => p.email)?.email || '',
    // O Google manda a miniatura de 96 px; pede uma nítida para telas retina.
    foto: foto.replace(/=s\d+(-c)?$/, '=s256-c'),
    conectadas: Object.keys(ID_PROVEDOR).filter((k) => provs.some((p) => p.providerId === ID_PROVEDOR[k])),
    senha: provs.some((p) => p.providerId === 'password'),
  };
}
/** O jeito que a pessoa usou para entrar desta vez: 'google', 'senha' ou '' (não deu para saber). */
export async function acessoUsado(u = auth.currentUser) {
  try {
    const { signInProvider } = await u.getIdTokenResult();
    return signInProvider === 'password' ? 'senha' : Object.keys(ID_PROVEDOR).find((k) => ID_PROVEDOR[k] === signInProvider) || '';
  } catch { return ''; }
}
export const usuarioAtual = () => auth.currentUser;

/** Endereço dos documentos na API REST (usada pela caixa das notificações, dados/caixa.js). */
export const enderecoDocumentos = `https://firestore.googleapis.com/v1/projects/${app.options?.projectId || 'financas-pessoais-mauro'}/databases/(default)/documents`;

/** Leitura do Firestore, nada além disso. */
export const ler = {
  documento: (...caminho) => getDoc(doc(db, ...caminho)),
  colecao: (...caminho) => getDocs(collection(db, ...caminho)),
};

/** Quantas gravações estão a caminho: a atualização automática espera por elas. */
let aCaminho = 0;
export const gravando = () => aCaminho > 0;
const contar = (promessa) => { aCaminho += 1; return promessa.finally(() => { aCaminho -= 1; }); };

/** Gravação de documento inteiro (como o app atual faz). Use via dados/gravacao.js. */
export const escrever = {
  documento: (caminho, dados) => contar(setDoc(doc(db, ...caminho), dados)),
  apagar: (caminho) => contar(deleteDoc(doc(db, ...caminho))),
  /** Troca só os campos dados (cada um inteiro) e mantém o resto do documento. */
  campos: (caminho, campos) => contar(setDoc(doc(db, ...caminho), campos, { mergeFields: Object.keys(campos) })),
};
