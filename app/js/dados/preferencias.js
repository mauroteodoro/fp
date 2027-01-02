// As escolhas que a pessoa faz em Ajustes (tom do assistente, IA, tema, valores
// escondidos e o que tranca a tela) ficam no aparelho, para valerem na hora, e também na
// conta (campo `preferencias` do documento principal). Só no aparelho elas se perdiam:
// no iPhone cada ícone novo na tela inicial tem um armazenamento próprio, vazio, e
// sair da conta desliga o Face ID. Escolha nova em Ajustes entra aqui.
//   preferencias = { tom, ia, tema, ocultar, avisar, contasNoNumero, bloqueio: { [aparelho]: { casa, biometria, pin } } }
// Do bloqueio vai só o que estava ligado e o número da chave do rosto, que não abre nada
// sem o próprio aparelho. O PIN nunca sai daqui: num ícone novo ele é criado de novo.
import { gravarRaiz } from './gravacao.js';
import * as pin from './pin.js';
import { ehIOS } from '../ui/aparelho.js';
import { TEMA_AUTO, aplicarTema } from '../ui/tema.js';
import { aplicarOcultos } from '../ui/valores.js';

const DONO = 'norte:preferencias-de'; // de quem são as escolhas guardadas neste aparelho
const APARELHO = 'norte:aparelho';
const DESISTIU = 'norte:bloqueio-desistiu';
const CHAVES = { tom: 'norte:tom', ia: 'norte:ia', tema: 'norte:tema', ocultar: 'norte:ocultar', avisar: 'norte:avisar', contasNoNumero: 'norte:contas-no-numero' };
/** Iguais em todos os aparelhos da pessoa; as outras, cada aparelho pode ter a sua. */
const DE_TODOS = ['tom', 'ia', 'avisar', 'contasNoNumero'];

const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const por = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

/** O tema que o ícone novo pôs sozinho não é escolha de ninguém. */
const escolhida = (k) => (k === 'tema' && ler(TEMA_AUTO) ? null : ler(CHAVES[k]));

/** No iPhone não dá para reconhecer o aparelho num ícone novo, mas a chave do rosto vale em todos os da pessoa. */
function esteAparelho({ criar = false } = {}) {
  if (ehIOS()) return 'ios';
  let id = ler(APARELHO);
  if (!id && criar) por(APARELHO, id = crypto.randomUUID());
  return id;
}

/** Leva à conta uma escolha (`qual`) ou, sem ela, as que a conta ainda não tem. */
export function lembrar(dados, qual) {
  const antes = dados.brutos.raiz.preferencias || {};
  const novas = { ...antes };
  for (const k of Object.keys(CHAVES)) {
    const v = escolhida(k);
    if (v !== null && (qual === k || (!qual && antes[k] === undefined))) novas[k] = v;
  }
  if (!qual || qual === 'bloqueio') {
    const ligado = pin.oQueTranca();
    const id = esteAparelho({ criar: !!ligado });
    const guardado = antes.bloqueio?.[id];
    if (ligado && (qual || !guardado)) novas.bloqueio = { ...antes.bloqueio, [id]: { casa: location.hostname, ...ligado } };
    else if (qual && guardado) { novas.bloqueio = { ...antes.bloqueio }; delete novas.bloqueio[id]; }
  }
  if (JSON.stringify(novas) === JSON.stringify(antes)) return;
  gravarRaiz(dados, { preferencias: novas }).catch((e) => console.warn('Vard: preferências', e?.code || e));
}

/** As escolhas (e o bloqueio) deste aparelho são de outra conta? Apagar a conta e criar de novo também dá outra. */
export const eraDeOutraConta = (dados) => { const dono = ler(DONO); return !!dono && dono !== dados.uid; };

/** Os dados chegaram: põe no aparelho o que está na conta. `entrou`: acabou de passar pelo login. */
export function aplicarPreferencias(dados, { entrou = false } = {}) {
  const salvas = dados.brutos.raiz.preferencias || {};
  if (eraDeOutraConta(dados)) { // outra pessoa usava este aparelho: as escolhas são dela
    for (const k of ['tom', 'ia', 'ocultar', 'contasNoNumero']) por(CHAVES[k], null);
    por(TEMA_AUTO, '1');
  }
  por(DONO, dados.uid);
  for (const k of Object.keys(CHAVES)) {
    if (salvas[k] === undefined || (!DE_TODOS.includes(k) && escolhida(k) !== null)) continue;
    por(CHAVES[k], salvas[k]);
    if (k === 'tema') { por(TEMA_AUTO, null); aplicarTema(); }
  }
  aplicarOcultos();
  if (entrou) {
    const meu = salvas.bloqueio?.[esteAparelho()];
    if (ler(DESISTIU)) { por(DESISTIU, null); lembrar(dados, 'bloqueio'); } // não conseguia abrir: não volta a trancar
    else if (meu && meu.casa === location.hostname && !pin.oQueTranca()) pin.retomar(meu);
  }
  lembrar(dados);
}

/** Saiu porque não conseguiu destrancar: ao entrar de novo, o bloqueio não volta. */
export const desistirDoBloqueio = () => por(DESISTIU, '1');
