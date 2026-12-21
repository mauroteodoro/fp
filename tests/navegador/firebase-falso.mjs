// Firebase falso em memória, para ver o Norte no navegador sem tocar nos dados reais.
// O script de prints troca os módulos do SDK (gstatic) por este arquivo.
// Também registra qualquer tentativa de gravação em window.__gravacoes.

// Anexo no formato antigo (uma URL só), desenhado aqui para não depender de rede.
const RECIBO_ANTIGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#f4f1ea"/><text x="30" y="60" font-family="monospace" font-size="20">SUPERMERCADO</text><text x="30" y="110" font-family="monospace" font-size="14">ARROZ 5KG ..... 28,90</text><text x="30" y="135" font-family="monospace" font-size="14">CAFE .......... 19,50</text><text x="30" y="350" font-family="monospace" font-size="20">TOTAL 438,02</text></svg>')}`;
window.__reciboAntigo = RECIBO_ANTIGO;

const DADOS = {
  'userData/teste': {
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
export async function getDoc(ref) {
  const p = ref.caminho.split('/');
  const d = DADOS[ref.caminho] ?? (DADOS[p.slice(0, -1).join('/')] || []).find?.((x) => String(x.id) === p[p.length - 1]);
  return { exists: () => !!d, data: () => structuredClone(d) };
}
export async function getDocs(ref) { const l = DADOS[ref.caminho] || []; return { forEach: (fn) => l.forEach((d) => fn({ data: () => structuredClone(d) })) }; }
const pai = (caminho) => caminho.split('/').slice(0, -1).join('/');
const idDe = (caminho) => caminho.split('/').pop();
export async function setDoc(ref, dados, opcoes) {
  if (sessionStorage.getItem('falso:falhar')) throw new Error('falha simulada');
  window.__gravacoes.push(['setDoc', ref.caminho, structuredClone(dados), opcoes ? structuredClone(opcoes) : undefined]);
  if (opcoes?.mergeFields) {
    // Documento raiz (userData/{uid}): troca só os campos pedidos, inteiros.
    const atual = (DADOS[ref.caminho] ||= {});
    for (const k of opcoes.mergeFields) atual[k] = structuredClone(dados[k]);
    return;
  }
  const lista = (DADOS[pai(ref.caminho)] ||= []);
  const i = lista.findIndex((d) => String(d.id) === idDe(ref.caminho));
  if (i >= 0) lista[i] = structuredClone(dados); else lista.push(structuredClone(dados));
}
export async function deleteDoc(ref) {
  window.__gravacoes.push(['deleteDoc', ref.caminho]);
  const lista = DADOS[pai(ref.caminho)] || [];
  const i = lista.findIndex((d) => String(d.id) === idDe(ref.caminho));
  if (i >= 0) lista.splice(i, 1);
}
// firebase-storage
export const getStorage = () => ({});
export const ref = (_s, caminho) => ({ caminho });
const arquivos = {};
export async function uploadString(r, dataUrl) {
  if (sessionStorage.getItem('falso:falhar')) throw new Error('falha simulada');
  window.__envios = (window.__envios || []).concat([{ caminho: r.caminho, tamanho: dataUrl.length, tipo: dataUrl.slice(5, dataUrl.indexOf(';')) }]);
  arquivos[r.caminho] = dataUrl;
}
export async function getDownloadURL(r) { return arquivos[r.caminho]; }
