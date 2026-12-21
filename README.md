# Finanças Pessoais

App web (PWA) de controle financeiro pessoal: extrato, contas, holerite/férias, gráficos e um assistente financeiro. Dados no Firebase.

## Rodar localmente

Não há build. Basta servir a pasta com qualquer servidor estático, por exemplo:

```bash
npx serve .
```

ou

```bash
python -m http.server 8080
```

Abrir `index.html` direto pelo arquivo (`file://`) não funciona, porque o service worker e os módulos exigem `http://`.

## Norte (app novo, em construção)

O Norte é a reformulação do app, feita em paralelo em [`app/`](app/) (abre em `/app/`). Ele usa o mesmo Firebase e os mesmos dados; o app atual continua funcionando até o Norte cobrir tudo.

- `app/js/motor/`: cálculos sem tela (dinheiro, datas, saldos, INSS/IRRF, calendário), portados do app atual.
- `app/js/dados/`: leitura do Firestore e adaptação dos dados. Toda gravação passa por `gravacao.js`, que faz um backup (subcoleção `backups`, mesmo formato do app atual) antes da primeira gravação da sessão e grava o documento inteiro no formato de hoje.
- `app/js/telas/` e `app/js/ui/`: telas e componentes; `app/estilo/`: visual (tokens em `tokens.css`).
- Tela Salário (`telas/salario.js`): o simulador do app atual, com o 13º separado em parcelas e média de horas extras. Sem média, avos ou 1ª parcela informados, `motor/holerite.js` + `motor/decimo.js` dão os mesmos valores do app atual. A exceção: se novembro já tem a 1ª parcela salva, a 2ª é o 13º inteiro menos ela (o app atual sempre usa metade). Os ajustes do 13º ficam em `decimoTerceiro[ano]`, no documento principal.
- Testes dos cálculos, comparando com o código do app atual: `npm test` (só precisa do Node 20+).
- Prints com Firebase falso: `node tests/navegador/prints.cjs pasta-de-saida` (precisa do Playwright).

## Organização

- `index.html`: telas e modais, e a ordem de carregamento dos scripts
- `css/`: estilos; `css/tokens.css` é a base do visual
- `js/`: código, separado por `core/`, `services/`, `ui/`, `features/` e `assistente/`
- `sw.js`: service worker

Detalhes, regras para mexer no código e o plano para a nova interface: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).
