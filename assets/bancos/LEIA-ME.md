# Logos dos bancos

Arquivos SVG servidos pelo próprio app (sem depender de sites externos).

- Origem: pacote [`logos-bancos-br`](https://github.com/rzmt/logos-bancos-br) v0.8.6, que copia a arte que cada
  instituição publica no diretório público do Open Finance Brasil. O código desse pacote é MIT; os logos são
  marcas registradas das instituições e são usados aqui só para identificar a conta (uso nominativo).
- Nome do arquivo = `id` do banco em `BANCOS` (`js/core/categorias.js`).

Para incluir outro banco: copie o SVG para esta pasta com o novo id e adicione a entrada em `BANCOS`
(`logo`, `cor` e, se a arte já for um quadrado colorido, `cheio: true`).
