// Sincronização com a nuvem (Firestore)
'use strict';

// ===================== SINCRONIZAÇÃO COM A NUVEM =====================
// 🎯 Antes, uma falha ao gravar só aparecia no console: a tela mostrava
//    a alteração como salva, e ela sumia ao reabrir o app. Agora o
//    usuário é avisado (no máximo um aviso a cada 5s, para não empilhar
//    dezenas de avisos quando várias gravações falham juntas).
let _ultimoAvisoFalhaNuvem = 0;
function avisarFalhaNuvem(contexto, e) {
    console.error(`Erro ao ${contexto} na nuvem:`, e);
    const agora = Date.now();
    if (agora - _ultimoAvisoFalhaNuvem < 5000) return;
    _ultimoAvisoFalhaNuvem = agora;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    window.mostrarAviso(offline
        ? 'Sem internet: a última alteração pode não ter sido salva. Confira ao reconectar.'
        : 'Não foi possível salvar na nuvem. Recarregue o app e confira a última alteração.', 'erro');
}
async function salvarDespesaFirestore(despesa) {
    if (!currentUserUID) return;
    cacheSaldoAcumulado = {}; // Invalida o cache
    try {
        await setDoc(doc(db, "userData", currentUserUID, "despesas", despesa.id.toString()), despesa);
    } catch (e) {
        avisarFalhaNuvem("salvar lançamento", e);
    }
}

async function apagarDespesaFirestore(idDespesa) {
    if (!currentUserUID) return;
    cacheSaldoAcumulado = {}; // Invalida o cache
    try {
        await deleteDoc(doc(db, "userData", currentUserUID, "despesas", idDespesa.toString()));
    } catch (e) {
        avisarFalhaNuvem("apagar lançamento", e);
    }
}

async function salvarCategoriaFirestore(categoria) {
    if (!currentUserUID) return;
    try { await setDoc(doc(db, "userData", currentUserUID, "categorias", categoria.id.toString()), categoria); } 
    catch (e) { avisarFalhaNuvem("salvar categoria", e); }
}

async function apagarCategoriaFirestore(idCategoria) {
    if (!currentUserUID) return;
    try { await deleteDoc(doc(db, "userData", currentUserUID, "categorias", idCategoria.toString())); } 
    catch (e) { avisarFalhaNuvem("apagar categoria", e); }
}

async function salvarContaFirestore(conta) {
    if (!currentUserUID) return;
    try { await setDoc(doc(db, "userData", currentUserUID, "contas", conta.id.toString()), conta); } 
    catch (e) { avisarFalhaNuvem("salvar conta", e); }
}

async function apagarContaFirestore(idConta) {
    if (!currentUserUID) return;
    try { await deleteDoc(doc(db, "userData", currentUserUID, "contas", idConta.toString())); } 
    catch (e) { avisarFalhaNuvem("apagar conta", e); }
}

async function syncToFirebase() {
    if (!currentUserUID) return;
    cacheSaldoAcumulado = {}; // Invalida o cache (pois altera holerite ou base mensal)
    try {
        // 🎯 `merge: true` é ESSENCIAL aqui. Sem ele, o setDoc
        // SUBSTITUI o documento inteiro e apaga campos gravados
        // por outras funções — o mais crítico é o `tema`
        // (gravado por `aplicarTema` com merge). Resultado do
        // bug antigo: toda vez que o usuário salvava o perfil
        // ou uma simulação, o tema era DELETADO do Firestore
        // e o próximo dispositivo abria no tema padrão.
        await setDoc(doc(db, "userData", currentUserUID), {
            perfil: meuPerfil,
            configHolerite: configHoleriteGlobal,
            saldoBaseMensal: saldoBaseMensalGlobal,
            orcamentos: orcamentosGlobais
        }, { merge: true });
    } catch (e) {
        avisarFalhaNuvem("salvar configurações", e);
    }
}
