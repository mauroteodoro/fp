// Onde está o logo de cada empresa. As marcas do dia a dia vêm com o app (assets/marcas); as ações
// só são baixadas quando aparecem na tela e ficam no aparelho (sw.js): as dos Estados Unidos, da
// pasta assets/acoes; as da B3, da brapi pelo servidor do app, que não diz a ela quem pediu.
import { MARCAS, CHEIAS, EUA } from './logos-lista.js';

export const COM_LOGO = new Set(MARCAS.split(' '));
/** As que já vêm com o fundo da marca e enchem o círculo. */
export const CHEIAS_DE_COR = new Set(CHEIAS.split(' '));
const DOS_EUA = new Set(EUA.split(' '));

export const logoEUA = (x) => (DOS_EUA.has(x.c) ? `../assets/acoes/${x.c}.webp` : null);
export const logoB3 = (x) => (x.l ? `../logo/${x.c}` : null);
