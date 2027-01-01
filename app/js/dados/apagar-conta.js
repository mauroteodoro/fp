// Apagar a conta: tira tudo o que é da pessoa do Firebase, depois o acesso (o login)
// e, por fim, o que ficou neste aparelho. Não tem volta nem backup. O acesso só sai
// quando uma nova leitura mostra que não sobrou nada: sem ele, ninguém mais alcança
// os dados para apagar.
import { escrever, apagarAcesso, SUBCOLECOES } from '../firebase.js';
import { entregue } from './fila.js';
import { chaveDaCaixa } from './caixa.js';
import { desligarNumero } from './numero.js';
import { apagarRespostas } from './pesquisa.js';
import { verCota } from './ia.js';
import { mudarCasa } from './casa.js';
import { limparCopias } from './copia.js';
import { listarDocumentos } from './listar.js';

const POR_VEZ = 20;
const ESPERA_MAX = 60 * 1000;

const comLimite = (promessa) => {
  let relogio;
  const limite = new Promise((_, erro) => { relogio = setTimeout(() => erro(new Error('demorou demais')), ESPERA_MAX); });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
};

/** Os caminhos dos documentos de uma coleção, sem baixar o conteúdo. */
const listar = async (caminho) => (await comLimite(listarDocumentos(caminho, ['id']))).map((d) => [...caminho, d.id]);

/** `aoAndar(feitos, total)` conta o caminho. Lança erro se algo não saiu; dá para chamar de novo. */
export async function apagarConta(dados, aoAndar = () => {}) {
  const { uid } = dados;
  // uma mudança ainda na fila seria gravada depois de tudo apagado
  await comLimite(entregue());
  // as da pesquisa ficam em outro lugar, e só este acesso chega a elas
  await apagarRespostas();
  // sai da casa compartilhada e tira o nome da história dela: só este acesso consegue
  await mudarCasa('esquecer');
  await verCota('DELETE').catch(() => { /* some sozinho em 30 dias */ });
  const colecoes = SUBCOLECOES.map((c) => ['userData', uid, c]);
  const caixa = chaveDaCaixa(dados);
  if (caixa) colecoes.unshift(['caixa', uid, caixa]);
  const lerTudo = async () => (await Promise.all(colecoes.map(listar))).flat();
  let feitos = 0;
  let faltam = await lerTudo();
  for (let volta = 0; volta === 0 || faltam.length; volta++) {
    if (volta === 3) throw new Error(`sobraram ${faltam.length} documentos`);
    const total = feitos + faltam.length;
    aoAndar(feitos, total);
    while (faltam.length) {
      const lote = faltam.splice(0, POR_VEZ);
      await comLimite(Promise.all(lote.map((c) => escrever.apagar(c))));
      feitos += lote.length;
      aoAndar(feitos, total);
    }
    // sem o documento principal, a caixa das notificações também deixa de receber
    await comLimite(escrever.apagar(['userData', uid]));
    faltam = await lerTudo();
  }
  await desligarNumero();
  await comLimite(apagarAcesso());
  await limparCopias();
  try { localStorage.clear(); sessionStorage.clear(); } catch { /* sem armazenamento */ }
}
