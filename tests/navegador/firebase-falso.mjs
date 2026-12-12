// Firebase falso em memória, para ver o Norte no navegador sem tocar nos dados reais.
// O script de prints troca os módulos do SDK (gstatic) por este arquivo.
// Também registra qualquer tentativa de gravação em window.__gravacoes.

const DADOS = {
  'userData/teste': { perfil: { nome: 'Mauro Teodoro', regime: 'CLT', temVale: 'Sim', cidade: 'Iperó - SP', dependentes: '0' } },
  'userData/teste/contas': [
    { id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 9000, ordem: 0 },
    { id: 'conta_2', nome: 'Nubank', banco: 'nubank', saldoInicial: 1200, ordem: 1 },
    { id: 'conta_3', nome: 'Inter', banco: 'inter', saldoInicial: 905.5, ordem: 2 },
    { id: 'conta_4', nome: 'Mercado Pago', banco: 'mp', saldoInicial: 310.9, ordem: 3 },
    { id: 'c_padrao', nome: 'Carteira', saldoInicial: 148.18, ordem: 4 },
  ],
  'userData/teste/despesas': [
    { id: 1, descricao: 'Salário', valor: '5500.70', tipo: 'Receita', natureza: 'Receita', contaId: 'conta_1', pago: true, vencimento: '08/12/2026' },
    { id: 2, descricao: 'Aluguel', valor: '1450.00', natureza: 'Despesa', contaId: 'conta_1', isRecorrente: true, vencimentoOriginal: '15/10/2026', pagamentos: { 202610: 'x', 202611: 'x' } },
    { id: 3, descricao: 'Supermercado', valor: '138.02', natureza: 'Despesa', contaId: 'conta_2', pago: true, vencimento: '12/12/2026', anexo: 'https://exemplo/recibo.jpg' },
    { id: 4, descricao: 'Padaria', valor: '28.18', natureza: 'Despesa', pago: true, vencimento: '12/12/2026' },
    { id: 5, descricao: 'Notebook', valor: '389.90', natureza: 'Despesa', contaId: 'conta_1', pago: false, parcelaAtual: 3, totalParcelas: 10, vencimento: '10/12/2026' },
  ],
  'userData/teste/categorias': [],
};

window.__gravacoes = [];
const ouvintes = [];
let usuario = sessionStorage.getItem('falso:logado') ? { uid: 'teste', email: 'mauro@exemplo.com' } : null;

// firebase-app
export const initializeApp = () => ({});
// firebase-auth
export const getAuth = () => ({});
export const onAuthStateChanged = (_a, fn) => { ouvintes.push(fn); setTimeout(() => fn(usuario), 50); return () => {}; };
export async function signInWithEmailAndPassword(_a, email, senha) {
  if (senha !== 'certa') throw Object.assign(new Error('x'), { code: 'auth/invalid-credential' });
  usuario = { uid: 'teste', email }; sessionStorage.setItem('falso:logado', '1');
  ouvintes.forEach((f) => f(usuario));
}
export async function signOut() { usuario = null; sessionStorage.removeItem('falso:logado'); ouvintes.forEach((f) => f(null)); }
export async function sendPasswordResetEmail() {}
// firebase-firestore
export const getFirestore = () => ({});
export const doc = (_db, ...p) => ({ caminho: p.join('/') });
export const collection = (_db, ...p) => ({ caminho: p.join('/') });
export async function getDoc(ref) { const d = DADOS[ref.caminho]; return { exists: () => !!d, data: () => structuredClone(d) }; }
export async function getDocs(ref) { const l = DADOS[ref.caminho] || []; return { forEach: (fn) => l.forEach((d) => fn({ data: () => structuredClone(d) })) }; }
export async function setDoc(...a) { window.__gravacoes.push(['setDoc', a]); }
export async function deleteDoc(...a) { window.__gravacoes.push(['deleteDoc', a]); }
