# Servidor de avisos do Varde

Põe no ícone do app quantos movimentos do banco faltam confirmar. Roda no plano
grátis da Cloudflare (Workers + Durable Objects com SQLite); passou do limite do
dia, os envios falham, mas nada é cobrado.

- `worker.js`: recebe a notificação do app Atalhos, guarda na caixa do Firestore e avisa os aparelhos.
- No Android, quem lê a notificação é o MacroDroid, que manda texto puro para `/avisos/{uid}/{chave}` do Worker "app" (`app.js`). Ele repassa para cá pela ligação AVISOS do `wrangler.toml` da raiz.
- `aviso.js`: o texto do aviso, a cifra e a assinatura do Web Push. Testes: `tests/motor/aviso.test.mjs`.
- O que conta como movimento vem de `app/js/motor/peneira.js`, a mesma peneira do app: mudou lá, publicar este servidor de novo.
- As chaves de assinatura nascem no próprio servidor na primeira chamada e nunca saem dele. Apagar o Worker apaga as chaves: o app cadastra os aparelhos de novo quando for aberto.

O endereço publicado fica em `app/js/dados/servidor.js`. Vazio, o atalho fala direto com o Firestore e o número não aparece.
