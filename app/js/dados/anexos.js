// Comprovantes. O lançamento guarda só a lista em `anexos` (e a url do primeiro
// em `anexo`); o arquivo fica no próprio Firestore, porque o Storage do Firebase
// exige plano pago. Um documento aceita até 1 MB, então o arquivo vai em partes:
//   userData/{uid}/anexos/{id}      = { id, nome, tipo, partes, mini }
//   userData/{uid}/anexos/{id}-{n}  = { id, dados } (pedaço do data URL)
// A url desses é `vard:{uid}/{id}`. A miniatura não vai no lançamento: o backup
// junta todos os lançamentos num documento só e passaria do limite.
// Arquivos removidos da lista não são apagados: outra parcela pode usar o mesmo.
import { ler, escrever } from '../firebase.js';

export const LIMITE_PDF = 5 * 1024 * 1024;
const LADO_MAX = 1600;
const QUALIDADE = 0.78;
const LADO_MINI = 240;
export const TAMANHO_PARTE = 900 * 1000; // folga para os outros campos do documento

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
    return { dataUrl: desenharReduzida(img, LADO_MAX), mini: desenharReduzida(img, LADO_MINI) };
  } finally { URL.revokeObjectURL(url); }
}

function desenharReduzida(img, lado) {
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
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
  const { dataUrl, mini } = pdf ? { dataUrl: (await lerComoDataUrl(arquivo)).replace(/^data:[^;,]*/, 'data:application/pdf'), mini: '' } : await comprimirImagem(arquivo);
  const nomeArquivo = `${Date.now()}_${Math.floor(Math.random() * 1000)}.${pdf ? 'pdf' : 'jpg'}`;
  const nome = (arquivo.name || (pdf ? 'Documento.pdf' : 'Foto.jpg')).slice(0, 80);
  await comLimite(guardar(uid, nomeArquivo, { nome, tipo, mini, dataUrl }));
  const url = `vard:${uid}/${nomeArquivo}`;
  minis.set(url, mini);
  return {
    url,
    nome,
    tipo,
    enviadoEm: new Date().toISOString(),
  };
}

/** Grava as partes e, por último, a ficha: só existe ficha de arquivo completo. */
async function guardar(uid, id, { nome, tipo, mini, dataUrl }) {
  const partes = Math.ceil(dataUrl.length / TAMANHO_PARTE);
  for (let n = 0; n < partes; n++) {
    await escrever.documento(['userData', uid, 'anexos', `${id}-${n}`], { id: `${id}-${n}`, dados: dataUrl.slice(n * TAMANHO_PARTE, (n + 1) * TAMANHO_PARTE) });
  }
  await escrever.documento(['userData', uid, 'anexos', id], { id, nome, tipo, partes, mini });
}

const minis = new Map(); // url → data URL da miniatura
const PREFIXO = 'vard:';
/** O arquivo está no Firestore? (Os antigos têm um endereço da internet.) */
export const guardadoAqui = (a) => a.url.startsWith(PREFIXO);
async function lerFicha(a, sufixo = '') {
  const [uid, id] = a.url.slice(PREFIXO.length).split('/');
  const d = await ler.documento('userData', uid, 'anexos', id + sufixo);
  if (!d.exists()) throw new Error(`comprovante ${id}${sufixo} não encontrado`);
  return d.data();
}

/** A miniatura já lida, ou vazio. */
export const miniaturaPronta = (a) => (guardadoAqui(a) ? minis.get(a.url) || '' : a.url);
export async function lerMiniatura(a) {
  if (!miniaturaPronta(a)) minis.set(a.url, (await lerFicha(a)).mini);
  return miniaturaPronta(a);
}

/** O arquivo inteiro, como File. */
export async function lerComprovante(a) {
  const { partes, nome } = await lerFicha(a);
  const pedacos = await Promise.all(Array.from({ length: partes }, (_, n) => lerFicha(a, `-${n}`)));
  const blob = await (await fetch(pedacos.map((p) => p.dados).join(''))).blob();
  // a foto é sempre guardada em JPEG, mesmo que tenha vindo em HEIC ou PNG
  return new File([blob], a.tipo === 'pdf' ? nome : nome.replace(/(\.\w+)?$/, '.jpg'), { type: blob.type });
}

export { anexosDoDoc, comAnexos } from '../motor/anexos.js';
