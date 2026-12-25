// Firebase do Norte: mesmo projeto e mesmos dados do app atual.
// Leitura livre. Gravação só por app/js/dados/gravacao.js, que faz backup
// antes da primeira gravação e grava no mesmo formato do app atual.

import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  GoogleAuthProvider, signInWithPopup, linkWithPopup, linkWithCredential, deleteUser,
  EmailAuthProvider, reauthenticateWithPopup, reauthenticateWithCredential,
  createUserWithEmailAndPassword, updateProfile, sendEmailVerification,
  signInWithCredential, initializeAuth, inMemoryPersistence,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, getDocFromServer, collection, getDocs, getDocsFromServer, getCountFromServer, setDoc, deleteDoc, writeBatch } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { PROJETO } from './dados/projeto.js';

const app = initializeApp(PROJETO);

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
export const sair = () => { pendente = null; nomeNovo = ''; return signOut(auth); };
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

/** O nome digitado ao criar a conta, até o Firebase guardar (a tela abre antes disso). */
let nomeNovo = '';

/** Cria a conta com e-mail e senha e manda o e-mail de confirmação. Devolve se ele foi enviado. */
export async function criarConta(nome, email, senha) {
  pendente = null;
  nomeNovo = nome;
  let r;
  try { r = await createUserWithEmailAndPassword(auth, email, senha); } catch (e) { nomeNovo = ''; throw e; }
  const [guardou, enviou] = await Promise.allSettled([updateProfile(r.user, { displayName: nome }), sendEmailVerification(r.user)]);
  if (guardou.status === 'fulfilled') nomeNovo = '';
  for (const x of [guardou, enviou]) if (x.status === 'rejected') console.warn('Varde: conta criada, faltou um passo', x.reason?.code);
  return enviou.status === 'fulfilled';
}
export const reenviarConfirmacao = () => sendEmailVerification(auth.currentUser);
/** Pergunta ao Firebase se o e-mail já foi confirmado (o clique acontece fora do app). */
export async function emailConfirmado() {
  await auth.currentUser.reload();
  return auth.currentUser.emailVerified;
}

export async function entrarCom(provedor) {
  try {
    await signInWithPopup(auth, PROVEDORES[provedor]());
    pendente = null;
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
  try { await linkWithPopup(auth.currentUser, PROVEDORES[provedor]()); } catch (e) {
    if (e?.code !== 'auth/credential-already-in-use') throw e;
    // Tocou no Google antes de achar o e-mail: ficou um acesso vazio no caminho.
    const credencial = CLASSE[provedor].credentialFromError(e);
    if (!credencial || !await tirarAcessoVazio(credencial)) throw e;
    try { await linkWithCredential(auth.currentUser, credencial); } catch (erro) {
      console.warn('Varde: ligar depois de tirar o acesso vazio', erro?.code);
      throw Object.assign(new Error('tente de novo'), { code: 'vard/tocar-de-novo' });
    }
  }
}

/** Onde ficam os dados de cada pessoa, além do documento userData/{uid}. */
export const SUBCOLECOES = ['despesas', 'contas', 'categorias', 'anexos', 'backups'];

/**
 * Apaga o acesso dono da credencial, só se ele não tem nada salvo (lido do servidor;
 * sem conexão dá erro e nada sai). Entra nele à parte, sem mexer na conta aberta.
 */
async function tirarAcessoVazio(credencial) {
  const aParte = initializeApp(app.options, 'a-parte');
  try {
    const { user } = await signInWithCredential(initializeAuth(aParte, { persistence: inMemoryPersistence }), credencial);
    if (user.uid === auth.currentUser.uid || user.providerData.some((p) => p.providerId === 'password')) return false;
    const banco = getFirestore(aParte);
    const [raiz, ...listas] = await Promise.all([
      getDocFromServer(doc(banco, 'userData', user.uid)),
      ...SUBCOLECOES.map((c) => getDocsFromServer(collection(banco, 'userData', user.uid, c))),
    ]);
    const temAlgo = raiz.exists() && Object.keys(raiz.data()).some((k) => !['termos', 'preferencias'].includes(k)); // gravados só de entrar
    if (temAlgo || listas.some((l) => !l.empty)) return false;
    if (raiz.exists()) await deleteDoc(doc(banco, 'userData', user.uid));
    await deleteUser(user);
    return true;
  } finally { await deleteApp(aParte); }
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
    nome: u?.displayName || nomeNovo || provs.find((p) => p.displayName)?.displayName || '',
    email: u?.email || provs.find((p) => p.email)?.email || '',
    // O Google manda a miniatura de 96 px; pede uma nítida para telas retina.
    foto: foto.replace(/=s\d+(-c)?$/, '=s256-c'),
    conectadas: Object.keys(ID_PROVEDOR).filter((k) => provs.some((p) => p.providerId === ID_PROVEDOR[k])),
    confirmado: !!u?.emailVerified,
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
/** O uid de quem está na conta, depois que o Firebase terminou de conferir ('' = ninguém). O app pode abrir antes disso. */
export async function donoConferido() { await auth.authStateReady?.(); return auth.currentUser?.uid || ''; }

/** Endereço dos documentos na API REST (usada pela caixa das notificações, dados/caixa.js). */
export const enderecoDocumentos = `https://firestore.googleapis.com/v1/projects/${app.options?.projectId || 'financas-pessoais-mauro'}/databases/(default)/documents`;

/** Leitura do Firestore, nada além disso. */
export const ler = {
  documento: (...caminho) => getDoc(doc(db, ...caminho)),
  colecao: (...caminho) => getDocs(collection(db, ...caminho)),
};
/** Sempre do servidor: sem conexão dá erro, em vez de uma lista vazia. */
export const lerDoServidor = {
  documento: (...caminho) => getDocFromServer(doc(db, ...caminho)),
  colecao: (...caminho) => getDocsFromServer(collection(db, ...caminho)),
  /** Quantos documentos há na coleção (conta como uma leitura a cada mil). */
  quantos: async (...caminho) => (await getCountFromServer(collection(db, ...caminho))).data().count,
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
  /** Vários de uma vez: ou chegam todos, ou nenhum. `so`: caminhos a trocar num passo de campos. */
  juntos: (passos) => {
    const lote = writeBatch(db);
    for (const { tipo, caminho, dados, so } of passos) {
      const ref = doc(db, ...caminho);
      if (tipo === 'apagar') lote.delete(ref);
      else if (tipo === 'campos') lote.set(ref, dados, { mergeFields: so || Object.keys(dados) });
      else lote.set(ref, dados);
    }
    return contar(lote.commit());
  },
};
