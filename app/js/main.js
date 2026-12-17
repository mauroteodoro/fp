// Início do Norte. Recomeço (dez/2026): só o cabeçalho, sem login e sem ler
// nem gravar dados. O fluxo anterior (login → carregarDados → montarCasca) está
// no histórico do git (commit 3ad7072, a main antes do recomeço) e as telas seguem em js/telas.
import { montarCabecalho } from './telas/cabecalho.js';
import { aplicarTema } from './ui/tema.js';

aplicarTema();
montarCabecalho(document.getElementById('app'));
