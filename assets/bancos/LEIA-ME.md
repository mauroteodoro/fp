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

Caixa, PagBank, Bradesco e Santander (22/dez/2026) vêm da arte que as próprias instituições publicam no Open
Finance Brasil (pacote npm `logos-bancos-br`). As artes usadas nos cartões ficam em
`assets/cartoes/` (Open Finance e, para os símbolos brancos, `simple-icons`).

## Versão sem fundo (`transparente/`, usada pelo Norte)

Pedido do Mauro (21/dez/2026): no Norte as logos aparecem sem o quadrado branco atrás.
`transparente/*.png` são as mesmas artes com o branco tirado e recortadas rente à marca;
o Itaú fica com o próprio quadrado laranja (é a marca dele), só com cantos arredondados;
o Mercado Pago ficou só com o símbolo (sem o texto). No tema escuro o Revolut (letra preta)
aparece invertido pelo CSS (`app/estilo/componentes.css`). O app clássico continua com as
imagens quadradas desta pasta.

## Ícones das listas do Norte (`icones/`, 22/dez/2026)

Pedido do Mauro: todos do mesmo tamanho. Revolut ("R") e Inter viraram o ícone quadrado que
os próprios bancos publicam no Open Finance (pacote `logos-bancos-br`); Bradesco ganhou o
quadrado inteiro; Mercado Pago e PagBank preenchem o espaço. Caixa, Itaú e Santander seguem
os PNG de `transparente/`. Nos cartões, "inter" e "Revolut" são vetor (`assets/cartoes/`).

## Só a marca, sem fundo (`logos/`, 23/dez/2026)

O Norte usa `logos/<id>.png`: a marca oficial sem quadrado atrás, gerada por
`tools/gerar-logos.cjs`. No tema escuro a da Revolut é invertida pelo CSS e a do BTG
(24/12/2026, arte do Open Finance) fica branca.

Pan, Neon, Agibank e BMG (24/12/2026) vêm da mesma coleção (`icones/<id>.svg`). A do BMG fica
dentro do círculo laranja, como a do Itaú, e a do Pan fica branca no tema escuro.
Will Bank (liquidado pelo Banco Central em 01/2026) e iti (sem contas novas) ficaram de fora.

## Os outros bancos do país (25/12/2026)

Pedido do Mauro: todo banco útil da lista do Banco Central. A lista e os logos vêm do pacote npm
`logos-bancos-br` (participantes do STR e do Pix no Banco Central; arte que cada instituição
publica no Open Finance ou no próprio site). `tools/gerar-logos-bancos.cjs` tem o ISPB de cada um
e o que foi feito com a arte (sai o fundo, ou fica dentro do círculo da cor dela). Wise e
Carrefour: `simple-icons`. Ficaram de fora bancos de atacado, os de investimento de empresas e os
liquidados pelo Banco Central (Will Bank, Pleno, Master e outros).

Cartões desses bancos (25/12/2026): Sicoob, Sicredi, Banrisul e Digio têm a arte copiada das imagens
que eles divulgaram (`tools/gerar-cartoes.py`, `SO=novos`). Os demais usam o cartão claro com o logo.
