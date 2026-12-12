# Logos dos bancos

Imagens servidas pelo próprio app (sem depender de sites externos), usadas pelo app atual
(`BANCOS` em `js/core/categorias.js`) e pelo Norte (`app/js/dados/bancos.js`).

- Por enquanto só os bancos que o Mauro usa: Revolut, Inter, Mercado Pago e Itaú (dez/2026).
  As imagens foram enviadas por ele e ajustadas para um quadrado de 256 px (`revolut.png`,
  `inter.png`, `mp.png`, `itau.png`).
- Contas antigas com um banco que saiu da lista não mudam: continuam com o mesmo `banco`
  gravado e aparecem com o ícone neutro de "Outra Conta".
- Nome do arquivo = `id` do banco. Os logos são marcas registradas das instituições e são
  usados aqui só para identificar a conta.

Para incluir outro banco: coloque o PNG quadrado nesta pasta com o novo id e adicione a
entrada nos dois `BANCOS` (no app atual: `logo`, `cor` e `cheio: true`).
