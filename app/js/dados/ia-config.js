// IA do assistente (Gemini, pelo Firebase AI Logic). Vazio = desligada, e o
// assistente responde só com as contas feitas no aparelho. Para ligar: no
// Console do Firebase, ativar AI Logic (Gemini Developer API), registrar o app
// web no App Check com reCAPTCHA Enterprise e pôr aqui a chave DE SITE (ela é
// pública, feita para ficar no app; nenhuma chave secreta entra no código).
export const CHAVE_APP_CHECK = '';
export const MODELO = 'gemini-3.8-flash';
