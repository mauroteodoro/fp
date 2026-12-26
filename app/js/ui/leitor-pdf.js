// Abre um PDF no próprio aparelho e devolve as palavras com a posição de cada uma. Usa a
// pdf.js, da Mozilla (assets/pdf, licença Apache 2.0), que só é baixada quando alguém
// escolhe um PDF. O arquivo não sai do aparelho.
const PASTA = '../assets/pdf/';
let biblioteca = null;

function carregar() {
  biblioteca ||= import(new URL(`${PASTA}pdf.min.mjs`, document.baseURI).href).then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL(`${PASTA}pdf.worker.min.mjs`, document.baseURI).href;
    return m;
  }).catch(() => { biblioteca = null; throw new Error('rede'); });
  return biblioteca;
}

/** Devolve [[{ t, x, y, w, h }]], uma lista por página. Erros: 'rede', 'senha' (pede) e 'senha-errada'. */
export async function abrirPdf(bytes, senha = '') {
  const pdfjs = await carregar();
  // uma cópia: a biblioteca leva os bytes embora, e com senha é preciso tentar de novo
  const tarefa = pdfjs.getDocument({ data: bytes.slice(), password: senha, verbosity: 0, isEvalSupported: false });
  let doc;
  try { doc = await tarefa.promise; } catch (e) {
    if (e?.name === 'PasswordException') throw new Error(senha ? 'senha-errada' : 'senha');
    throw new Error('formato');
  }
  const paginas = [];
  try {
    for (let i = 1; i <= Math.min(doc.numPages, 200); i++) {
      const p = await doc.getPage(i), alto = p.getViewport({ scale: 1 }).height;
      const { items } = await p.getTextContent();
      paginas.push(items.filter((k) => k.str).map((k) => ({ t: k.str, x: k.transform[4], y: alto - k.transform[5], w: k.width, h: k.height || Math.abs(k.transform[3]) })));
      p.cleanup();
    }
  } finally { tarefa.destroy(); }
  return paginas;
}
