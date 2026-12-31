# Vard

App web (PWA) de finanças pessoais: saldos, extrato, salário, cartões, metas e um assistente. Dados no Firebase. Fica em [`app/`](app/); a raiz do site só redireciona para lá.

## Rodar localmente

Para trabalhar não há build. Basta servir a pasta com qualquer servidor estático, por exemplo `python3 -m http.server 8080`, e abrir `/app/`.

## Publicar

Cada merge na `main` vai para o ar pela Cloudflare (`wrangler.toml`), em https://app.vard-app.workers.dev. `npm run publicar` monta a pasta `publicado/` com o código junto e encurtado; só ela é enviada. `RAIZ=publicado node tests/navegador/fluxos.cjs` confere essa versão.

## Organização

- `conheca/`: a página de divulgação (https://app.vard-app.workers.dev/conheca/). As telas e a imagem do link saem do próprio app, com uma pessoa e bancos inventados: `node tools/gerar-telas-conheca.cjs`. A voz e o salário usam os motores do app (`motores.js`). Conferência: `tests/navegador/conheca.cjs`.
- `app/js/motor/`: cálculos sem tela (dinheiro, datas, saldos, INSS/IRRF, calendário).
- `app/js/dados/`: leitura do Firestore e adaptação dos dados. Toda gravação passa por `gravacao.js`, que faz um backup antes da primeira gravação da sessão. As três coleções ficam guardadas no aparelho (`copia.js`, IndexedDB); cada gravação registra no documento principal o que tocou (`registro.js`), e a abertura lê só isso. Gravação nova que não passe por `gravacao.js` precisa registrar também.
- `app/js/telas/` e `app/js/ui/`: telas e componentes; `app/estilo/`: visual (tokens em `tokens.css`).
- `app/js/textos/legais.js`: Termos de Uso e Política de Privacidade. Mudou para onde um dado vai, muda aqui, com uma `VERSAO` nova.
- `servidor/pesquisa.js`: a pesquisa de público, sem nome nem e-mail. Os totais só abrem para o e-mail do segredo `DONO` (`npx wrangler secret put DONO`).
- `servidor/pessoas.js`: quantos usam o Vard (tela Comunidade, para todos) e o controle do dono: a lista de cadastros, congelar e apagar. Quem é o dono sai do segredo `DONO`, conferido no servidor. Precisa do segredo `FIREBASE_ADMIN` (o `.json` de uma conta de serviço do Firebase), só no painel da Cloudflare.
- `servidor/recados.js`: problemas e sugestões anônimos (Ajustes e Comunidade). O id de quem manda nunca é guardado; só o dono lê, no Controle.
- `tests/motor/`: testes dos cálculos (`npm test`, só precisa do Node 20+). Alguns comparam com o código do app antigo, guardado em `tests/legado/` só para isso.
- `firestore-caixa.rules`: trecho que as regras do Firestore precisam ter para o Vard receber as notificações do banco pelo app Atalhos.
- `tests/navegador/`: conferências das telas com Firebase falso (precisam do Playwright). `sincronia.cjs` usa dois aparelhos na mesma conta e conta as leituras.
- `app/sw.js` e `app/js/ui/atualizacao.js`: o app percebe cada publicação e se atualiza sozinho. Em `localhost` ficam desligados, para o cache não atrapalhar (`localStorage['norte:sw'] = 1` liga).
