// O endereço do servidor de avisos (servidor/worker.js, na Cloudflare). Vazio: o
// atalho fala direto com o Firestore e o app não mostra o número no ícone.
export const SERVIDOR = 'https://avisos.vard-app.workers.dev';
/** A porta do Android (servidor/app.js): aceita texto puro e repassa para o servidor de avisos. */
export const PORTA_TEXTO = 'https://app.vard-app.workers.dev/avisos';
