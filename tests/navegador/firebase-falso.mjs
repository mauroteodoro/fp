// Firebase falso em memória, para ver o Norte no navegador sem tocar nos dados reais.
// O script de prints troca os módulos do SDK (gstatic) por este arquivo.
// Também registra qualquer tentativa de gravação em window.__gravacoes.

// Anexo no formato antigo (uma URL só), desenhado aqui para não depender de rede.
const RECIBO_ANTIGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#f4f1ea"/><text x="30" y="60" font-family="monospace" font-size="20">SUPERMERCADO</text><text x="30" y="110" font-family="monospace" font-size="14">ARROZ 5KG ..... 28,90</text><text x="30" y="135" font-family="monospace" font-size="14">CAFE .......... 19,50</text><text x="30" y="350" font-family="monospace" font-size="20">TOTAL 438,02</text></svg>')}`;
window.__reciboAntigo = RECIBO_ANTIGO;

const DADOS = {
  'userData/teste': {
    termos: { versao: '9999-12-31' }, // já aceitou qualquer versão
    perfil: { nome: 'Mauro Teodoro', regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', dependentes: '0', salario: '7.800,00', horas: '220' },
    configHolerite: {
      '11/2026': { salarioLiquido: 4100, valeAdiantamento: 2400, valor13: 0, bruto: 7800 },
      '12/2026': { salarioLiquido: 4250.4, valeAdiantamento: 2400, valor13: 3100, bruto: 7800, horasMensais: 220, convMed: 180, convOdo: 25, fretadoPct: 6, ext50: 0, ext100: 0, bonusNome: '', bonusVal: 0, descNome1: 'Farmácia', descVal1: 64.9 },
      // Volta de férias: janeiro e fevereiro com menos dinheiro; março normaliza.
      '01/2027': { salarioLiquido: 1900, valeAdiantamento: 800, valor13: 0 },
      '02/2027': { salarioLiquido: 3000, valeAdiantamento: 1200, valor13: 0 },
      '03/2027': { salarioLiquido: 4250.4, valeAdiantamento: 2400, valor13: 0 },
    },
    metas: [{ id: 'meta_1', nome: 'Viagem de fim de ano com a família', valor: 16890.75, mes: '2027-03', separacoes: [{ contaId: 'conta_6', valor: 5000 }, { contaId: 'conta_1', valor: 1000 }] }],
    reservaPessoal: { valor: 400 },
    orcamentos: { 'Alimentação': 1200, 'Transporte': 450, 'Lazer': 300, 'Casa': 1600, _total: 4000 },
  },
  'userData/teste/contas': [
    { id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 9000, ordem: 0 },
    { id: 'conta_2', nome: 'Nubank', banco: 'nubank', saldoInicial: 1200, ordem: 1 },
    { id: 'conta_3', nome: 'Inter', banco: 'inter', saldoInicial: 905.5, ordem: 2 },
    { id: 'conta_4', nome: 'Mercado Pago', banco: 'mp', saldoInicial: 310.9, ordem: 3 },
    { id: 'c_padrao', nome: 'Carteira', saldoInicial: 148.18, ordem: 4 },
    { id: 'conta_5', nome: 'Revolut', banco: 'revolut', saldoInicial: 420, ordem: 5 },
    { id: 'conta_6', nome: 'Reserva', banco: 'itau', saldoInicial: 5000, ordem: 6, cofrinho: true },
    { id: 'conta_7', nome: 'Viagem', banco: 'itau', saldoInicial: 1800, ordem: 7, cofrinho: true },
  ],
  'userData/teste/despesas': [
    { id: 1, descricao: 'Salário', valor: '4250.40', tipo: 'Receita', natureza: 'Receita', contaId: 'conta_1', pago: true, vencimento: '07/12/2026' },
    { id: 2, descricao: 'Aluguel', valor: '1450.00', natureza: 'Despesa', categoria: 'Casa', contaId: 'conta_1', isRecorrente: true, vencimentoOriginal: '15/10/2026', pagamentos: { 202610: 'x', 202611: 'x' } },
    { id: 3, descricao: 'Supermercado', valor: '438.02', natureza: 'Despesa', categoria: 'Alimentação', contaId: 'conta_2', pago: true, vencimento: '11/12/2026', anexo: RECIBO_ANTIGO },
    { id: 4, descricao: 'Padaria', valor: '28.18', natureza: 'Despesa', categoria: 'Alimentação', pago: true, vencimento: '12/12/2026' },
    { id: 5, descricao: 'Notebook', valor: '389.90', natureza: 'Despesa', categoria: 'Compras', contaId: 'conta_1', pago: false, parcelaAtual: 3, totalParcelas: 10, vencimento: '10/12/2026' },
    { id: 6, descricao: 'Internet', valor: '119.90', natureza: 'Despesa', categoria: 'Casa', contaId: 'conta_1', isRecorrente: true, vencimentoOriginal: '18/09/2026', pagamentos: { 202609: 'x', 202610: 'x', 202611: 'x' } },
    { id: 7, descricao: 'Combustível', valor: '250.00', natureza: 'Despesa', categoria: 'Transporte', contaId: 'conta_2', pago: true, vencimento: '05/12/2026' },
    { id: 8, descricao: 'Cinema', valor: '96.00', natureza: 'Despesa', categoria: 'Lazer', contaId: 'conta_2', pago: true, vencimento: '09/12/2026' },
    { id: 9, descricao: 'Mercado do mês', valor: '690.00', natureza: 'Despesa', categoria: 'Alimentação', contaId: 'conta_1', pago: true, vencimento: '02/12/2026' },
    { id: 10, descricao: 'Academia', valor: '129.90', natureza: 'Despesa', categoria: 'Saúde', contaId: 'conta_3', pago: false, vencimento: '16/12/2026' },
    { id: 11, descricao: 'Freela site', valor: '800.00', tipo: 'Receita', natureza: 'Receita', contaId: 'conta_3', pago: false, vencimento: '17/12/2026', compoeResumo: true },
    { id: 13, descricao: 'Fatura do cartão', valor: '2100.00', natureza: 'Despesa', categoria: 'Compras', contaId: 'conta_1', pago: false, vencimento: '10/01/2027' },
    { id: 14, descricao: 'IPVA', valor: '1600.00', natureza: 'Despesa', categoria: 'Transporte', contaId: 'conta_1', pago: false, vencimento: '20/02/2027' },
    { id: 15, descricao: 'Material escolar', valor: '650.00', natureza: 'Despesa', categoria: 'Casa', contaId: 'conta_3', pago: false, vencimento: '05/02/2027' },
    { id: 12, descricao: 'Uber', valor: '42.70', natureza: 'Despesa', categoria: 'Transporte', contaId: 'conta_2', pago: true, vencimento: '12/12/2026' },
  ],
  'userData/teste/categorias': [],
};

window.__gravacoes = [];
window.__dados = DADOS;
const ouvintes = [];
// Foto da conta: um desenho, para não depender de rede.
const FOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#7a8f7a"/><circle cx="48" cy="38" r="18" fill="#e8d5c0"/><path d="M12 96a36 34 0 0 1 72 0z" fill="#2f3b46"/></svg>')}`;
const PROVS = {
  password: { providerId: 'password', email: 'mauro@exemplo.com', photoURL: null },
  'google.com': { providerId: 'google.com', email: 'mauro@exemplo.com', displayName: 'Mauro Teodoro', photoURL: FOTO },
};
const criar = (uid, provs) => ({ uid, email: 'mauro@exemplo.com', emailVerified: true, reload: async () => {}, providerData: provs.map((p) => PROVS[p]), metadata: { creationTime: new Date().toUTCString() }, getIdToken: async () => 'token-falso', getIdTokenResult: async () => ({ signInProvider: provs[0] }) });
const auth = { currentUser: null };
const entrarComo = (u) => { auth.currentUser = u; if (u) sessionStorage.setItem('falso:logado', u.uid); else sessionStorage.removeItem('falso:logado'); ouvintes.forEach((f) => f(u)); };
if (sessionStorage.getItem('falso:logado')) auth.currentUser = criar('teste', ['password']);

// firebase-app
export const initializeApp = (_o, nome) => ({ nome });
export const deleteApp = async () => {};
// firebase-auth
export const getAuth = () => auth;
export const onAuthStateChanged = (_a, fn) => { ouvintes.push(fn); setTimeout(() => fn(auth.currentUser), 50); return () => {}; };
const erro = (code, mais = {}) => Object.assign(new Error(code), { code, ...mais });
export async function signInWithEmailAndPassword(_a, _email, senha) {
  if (senha !== 'certa') throw erro('auth/invalid-credential');
  const u = criar('teste', ['password']);
  entrarComo(u);
  return { user: u };
}
export async function createUserWithEmailAndPassword(_a, email) {
  if (sessionStorage.getItem('falso:popup') === 'desligado') throw erro('auth/admin-restricted-operation');
  if (email === 'mauro@exemplo.com') throw erro('auth/email-already-in-use');
  const u = { ...criar('novo', []), email, emailVerified: false, providerData: [{ providerId: 'password', email }], getIdTokenResult: async () => ({ signInProvider: 'password' }) };
  u.reload = async () => { u.emailVerified = !!window.__confirmouEmail; };
  entrarComo(u);
  return { user: u };
}
export async function updateProfile(u, { displayName }) { await new Promise((ok) => setTimeout(ok, 300)); u.displayName = displayName; }
export async function sendEmailVerification(u) { (window.__confirmacoes ||= []).push(u.email); }
class Provedor { constructor(id = 'google.com') { this.providerId = id; } setCustomParameters() {} addScope() {} static credentialFromResult(r) { return { id: r.providerId }; } static credentialFromError(e) { return { id: e.prov }; } }
export { Provedor as GoogleAuthProvider };
// 'falso:popup' escolhe o que a janela faz: 'nova' (conta sem dados), 'existe' (e-mail com senha), 'desligado' ou a conta de sempre.
export async function signInWithPopup(_a, prov) {
  const modo = sessionStorage.getItem('falso:popup');
  if (modo === 'desligado') throw erro('auth/operation-not-allowed');
  if (modo === 'existe') throw erro('auth/account-exists-with-different-credential', { prov: prov.providerId, customData: { email: 'mauro@exemplo.com' } });
  const u = criar(modo === 'nova' ? 'novo' : 'teste', [prov.providerId]);
  entrarComo(u);
  return { user: u, providerId: prov.providerId };
}
export async function linkWithPopup(u, prov) {
  if (sessionStorage.getItem('falso:popup') === 'desligado') throw erro('auth/operation-not-allowed');
  if (/^ocupada/.test(sessionStorage.getItem('falso:popup')) && window.__apagouAcesso !== 'novo') throw erro('auth/credential-already-in-use', { prov: prov.providerId });
  u.providerData.push(PROVS[prov.providerId]); return { user: u }; }
export async function linkWithCredential(u, cred) { window.__conectou = cred.id; u.providerData.push(PROVS[cred.id]); return { user: u }; }
export class EmailAuthProvider { static credential(email, senha) { return { email, senha }; } }
export async function reauthenticateWithCredential(u, { senha }) { if (senha !== 'certa') throw erro('auth/invalid-credential'); window.__confirmou = 'senha'; }
export async function reauthenticateWithPopup() { if (sessionStorage.getItem('falso:popup') === 'outra') throw erro('auth/user-mismatch'); window.__confirmou = 'google'; }
export async function deleteUser(u) {
  if (u.uid === 'teste' && !window.__confirmou) throw erro('auth/requires-recent-login'); window.__apagouAcesso = u.uid; if (!u.aParte) entrarComo(null); }
export async function signOut() { entrarComo(null); }
export async function sendPasswordResetEmail() {}
// 'falso:popup' = 'ocupada' (o acesso do Google está vazio) ou 'ocupada-com-dados': ao conectar, o Google já é de outro acesso.
export const inMemoryPersistence = {};
export const initializeAuth = () => ({});
export async function signInWithCredential(_a, cred) { const u = criar('novo', [cred.id]); u.aParte = true; return { user: u }; }
// firebase-firestore
export const getFirestore = () => ({});
export const doc = (_db, ...p) => ({ caminho: p.join('/') });
export const collection = (_db, ...p) => ({ caminho: p.join('/') });
export async function getDoc(ref) {
  const p = ref.caminho.split('/');
  const d = DADOS[ref.caminho] ?? (DADOS[p.slice(0, -1).join('/')] || []).find?.((x) => nomeDoc(x) === p[p.length - 1]);
  return { exists: () => !!d, data: () => { const { __doc, ...x } = structuredClone(d); return x; } };
}
export async function getDocs(ref) { const l = DADOS[ref.caminho] || []; return { empty: !l.length, forEach: (fn) => l.forEach((d) => fn({ id: nomeDoc(d), data: () => { const { __doc, ...x } = structuredClone(d); return x; } })) }; }
export { getDoc as getDocFromServer, getDocs as getDocsFromServer };
export const getCountFromServer = async (ref) => ({ data: () => ({ count: (DADOS[ref.caminho] || []).length }) });
/** O valor num caminho com pontos ('mudancas.lista.x'), lido ou trocado. */
const noCaminho = (o, k) => k.split('.').reduce((a, p) => a?.[p], o);
function trocarNoCaminho(o, k, v) { const ps = k.split('.'), fim = ps.pop(); ps.reduce((a, p) => (a[p] ||= {}), o)[fim] = structuredClone(v); }
export function writeBatch() {
  const passos = [];
  return {
    set: (...a) => { passos.push(() => setDoc(...a)); },
    delete: (ref) => { passos.push(() => deleteDoc(ref)); },
    commit: () => Promise.all(passos.map((p) => p())),
  };
}
// A lista de backups vem pela REST, só com a ficha de cada um (os pedidos com `resumo`).
const buscarDeVerdade = window.fetch.bind(window);
const paraRest = (v) => (v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, paraRest(x)])) } } : Number.isInteger(v) ? { integerValue: String(v) } : { stringValue: String(v) });
window.fetch = async (alvo, opcoes) => {
  const u = String(alvo?.url || alvo);
  if (!u.startsWith('https://firestore.googleapis.com/') || !u.includes('/backups?') || !u.includes('fieldPaths=resumo')) return buscarDeVerdade(alvo, opcoes);
  const lista = await getDocs({ caminho: u.split('/documents/')[1].split('?')[0] });
  const documents = [];
  lista.forEach((d) => { const { dados, ...ficha } = d.data(); documents.push({ name: `x/${d.id}`, fields: paraRest(ficha).mapValue.fields }); });
  return new Response(JSON.stringify({ documents }));
};
// `__doc`: nome do documento quando é diferente do `id` de dentro (lançamentos antigos)
const nomeDoc = (d) => d.__doc ?? String(d.id);
const pai = (caminho) => caminho.split('/').slice(0, -1).join('/');
const idDe = (caminho) => caminho.split('/').pop();
export async function setDoc(ref, dados, opcoes) {
  if (sessionStorage.getItem('falso:falhar')) throw new Error('falha simulada');
  // o registro do que mudou (dados/registro.js) vai junto de cada gravação; não conta como mais uma,
  // nem as preferências (dados/preferencias.js), que sobem sozinhas
  if (!opcoes?.mergeFields?.every((k) => k.startsWith('mudancas') || k === 'preferencias')) window.__gravacoes.push(['setDoc', ref.caminho, structuredClone(dados), opcoes ? structuredClone(opcoes) : undefined]);
  if (opcoes?.mergeFields) {
    // Documento raiz (userData/{uid}): troca só os campos pedidos, inteiros.
    const atual = (DADOS[ref.caminho] ||= {});
    for (const k of opcoes.mergeFields) trocarNoCaminho(atual, k, noCaminho(dados, k));
    return;
  }
  const lista = (DADOS[pai(ref.caminho)] ||= []);
  const i = lista.findIndex((d) => nomeDoc(d) === idDe(ref.caminho));
  if (i >= 0) lista[i] = structuredClone(dados); else lista.push(structuredClone(dados));
}
export async function deleteDoc(ref) {
  if (sessionStorage.getItem('falso:falhar')) throw new Error('falha simulada');
  window.__gravacoes.push(['deleteDoc', ref.caminho]);
  if (!Array.isArray(DADOS[ref.caminho])) delete DADOS[ref.caminho]; // o documento raiz (userData/{uid})
  const lista = DADOS[pai(ref.caminho)] || [];
  const i = lista.findIndex((d) => nomeDoc(d) === idDe(ref.caminho));
  if (i >= 0) lista.splice(i, 1);
}
