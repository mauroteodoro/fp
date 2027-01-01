// Onde está o logo de cada empresa. As marcas do dia a dia vêm com o app (assets/marcas); as ações
// só são baixadas quando aparecem na tela e ficam no aparelho (sw.js): as dos Estados Unidos, da
// pasta assets/acoes; as da B3, da brapi pelo servidor do app, que não diz a ela quem pediu.
import { MARCAS, CHEIAS, EUA } from './logos-lista.js';
import { CORES, REDONDAS, UMA_COR, ESCURAS, SOME_NO_CLARO, SOME_NO_ESCURO } from './logos-cores.js';

export const COM_LOGO = new Set(MARCAS.split(' '));
/** As que já vêm com o fundo da marca e enchem o círculo. */
export const CHEIAS_DE_COR = new Set(CHEIAS.split(' '));
/** As que já são um círculo: não ganham quadrado em volta. */
export const REDONDAS_DE_MARCA = new Set(REDONDAS.split(' '));
/** De uma cor só e sem fundo: podem ir em branco. As escuras vão em branco no tema escuro. */
export const MARCAS_DE_UMA_COR = new Set(UMA_COR.split(' '));
export const MARCAS_ESCURAS = new Set(ESCURAS.split(' '));
export const SOMEM_NO_CLARO = new Set(SOME_NO_CLARO.split(' '));
export const SOMEM_NO_ESCURO = new Set(SOME_NO_ESCURO.split(' ').filter((m) => !MARCAS_ESCURAS.has(m)));
/** A cor principal de cada marca, para a capa do "Fique de olho". */
export const COR_DA_MARCA = Object.fromEntries(CORES.split(' ').map((x) => x.split(':')));
const DOS_EUA = new Set(EUA.split(' '));

export const logoEUA = (x) => (DOS_EUA.has(x.c) ? `../assets/acoes/${x.c}.webp` : null);
export const logoB3 = (x) => (x.l ? `../logo/${x.c}` : null);
