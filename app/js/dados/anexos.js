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

/** Reduz a foto para no máximo 1600 px no lado maior, em JPEG. */
async function comprimirImagem(arquivo) {
  const url = await lerComoDataUrl(arquivo);
  const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
  const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', QUALIDADE);
}

/**
 * Envia um arquivo escolhido pelo usuário. Devolve o item da lista `anexos`
 * ou lança um erro com mensagem amigável.
 */
export async function enviarComprovante(uid, arquivo) {
  const pdf = arquivo.type === 'application/pdf';
  if (!pdf && !arquivo.type.startsWith('image/')) throw new Error('Use foto (JPG, PNG, HEIC) ou PDF.');
  if (pdf && arquivo.size > LIMITE_PDF) throw new Error('PDF muito grande. O limite é 5 MB.');
  const dataUrl = pdf ? await lerComoDataUrl(arquivo) : await comprimirImagem(arquivo);
  const nomeArquivo = `${Date.now()}_${Math.floor(Math.random() * 1000)}.${pdf ? 'pdf' : 'jpg'}`;
  const caminho = `anexos/${uid}/${nomeArquivo}`;
  const url = await enviarArquivo(caminho, dataUrl);
  return {
    url,
    nome: (arquivo.name || (pdf ? 'Documento.pdf' : 'Foto.jpg')).slice(0, 80),
    tipo: pdf ? 'pdf' : 'imagem',
    caminho,
    enviadoEm: new Date().toISOString(),
  };
}

export { anexosDoDoc, comAnexos } from '../motor/anexos.js';
