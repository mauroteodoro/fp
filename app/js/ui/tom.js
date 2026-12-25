// O tom do assistente: escolhido uma vez, em Configurações (ou no tutorial).
import { TONS } from '../motor/assistente.js';
import { escolheu } from './escolha.js';

const CHAVE = 'norte:tom';
export const tomAtual = () => { try { const t = localStorage.getItem(CHAVE); return TONS[t] ? t : 'acolhedor'; } catch { return 'acolhedor'; } };
export const escolherTom = (t) => { try { if (TONS[t]) localStorage.setItem(CHAVE, t); } catch { /* sem armazenamento */ } escolheu('tom'); };
