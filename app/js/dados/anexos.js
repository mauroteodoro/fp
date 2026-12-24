// Comprovantes (Fase 4). O app atual guarda UM anexo por lançamento no campo
// `anexo` (URL no Storage em anexos/{uid}/...). O Norte guarda uma lista em
// `anexos` e mantém `anexo` com a URL do primeiro, para o app atual continuar
// mostrando o clipe. Arquivos removidos da lista não são apagados do Storage.
import { enviarArquivo } from '../firebase.js';

export const LIMITE_PDF = 5 * 1024 * 1024;
const LADO_MAX = 1600;
const QUALIDADE = 0.78;

const lerComoDataUrl = (arquivo) => new Promise((ok, erro) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => erro(r.error);
  r.readAsDataURL(arquivo);
});

/** Sem resposta nesse tempo, desiste e avisa (o Firebase sozinho insiste por 10 minutos). */
const ESPERA_MAX = 90 * 1000;

/** Erro cuja mensagem pode ser mostrada à pessoa. */
const erroAmigavel = (texto) => Object.assign(new Error(texto), { amigavel: true });

function comLimite(promessa) {
  let relogio;
  const limite = new Promise((_, erro) => { relogio = setTimeout(() => erro(erroAmigavel('O envio demorou demais. Confira a conexão e tente de novo.')), ESPERA_MAX); });
  return Promise.race([promessa, limite]).finally(() => clearTimeout(relogio));
}

/** O iPhone às vezes entrega o arquivo sem o tipo; aí vale a extensão. */
function tipoDoArquivo({ type = '', name = '' }) {
  if (type === 'application/pdf' || (!type && /\.pdf$/i.test(name))) return 'pdf';
  if (type.startsWith('image/') || (!type && /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(name))) return 'imagem';
  return null;
}

/** Reduz a foto para no máximo 1600 px no lado maior, em JPEG. */
async function comprimirImagem(arquivo) {
  // endereço direto para o arquivo: foto grande lida inteira como texto estourava a memória do celular
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(erroAmigavel('Não deu para abrir essa foto. Tente outra ou um print dela.')); i.src = url; });
    return desenharReduzida(img);
  } finally { URL.revokeObjectURL(url); }
}

function desenharReduzida(img) {
  const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const pronta = c.toDataURL('image/jpeg', QUALIDADE);
  c.width = c.height = 0; // o Safari só devolve a memória do canvas assim
  if (!pronta.startsWith('data:image/jpeg')) throw erroAmigavel('Não deu para preparar essa foto. Tente de novo.');
  return pronta;
}

/**
 * Envia um arquivo escolhido pelo usuário. Devolve o item da lista `anexos`
 * ou lança um erro com mensagem amigável.
 */
export async function enviarComprovante(uid, arquivo) {
  const tipo = tipoDoArquivo(arquivo);
  const pdf = tipo === 'pdf';
  if (!tipo) throw erroAmigavel('Use foto (JPG, PNG, HEIC) ou PDF.');
  if (pdf && arquivo.size > LIMITE_PDF) throw erroAmigavel('PDF muito grande. O limite é 5 MB.');
  const dataUrl = pdf ? (await lerComoDataUrl(arquivo)).replace(/^data:[^;,]*/, 'data:application/pdf') : await comprimirImagem(arquivo);
  const nomeArquivo = `${Date.now()}_${Math.floor(Math.random() * 1000)}.${pdf ? 'pdf' : 'jpg'}`;
  const caminho = `anexos/${uid}/${nomeArquivo}`;
  const url = await comLimite(enviarArquivo(caminho, dataUrl));
  return {
    url,
    nome: (arquivo.name || (pdf ? 'Documento.pdf' : 'Foto.jpg')).slice(0, 80),
    tipo,
    caminho,
    enviadoEm: new Date().toISOString(),
  };
}

export { anexosDoDoc, comAnexos } from '../motor/anexos.js';
