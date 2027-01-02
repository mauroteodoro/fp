// A Content-Security-Policy do app: de onde pode vir código, dado e janela. Vai no
// _headers da publicação (tools/publicar.mjs). Serviço novo de fora entra aqui,
// senão o navegador bloqueia. O 'wasm-unsafe-eval' é do leitor de notas (assets/leitor): libera
// só WebAssembly, não o eval de texto. Teste: tests/navegador/csp.cjs.
import { createHash } from 'node:crypto';

const hash = (t) => `'sha256-${createHash('sha256').update(t).digest('base64')}'`;

/** `paginas`: o HTML de cada página publicada (para liberar só os scripts escritos nela). */
export function politica(paginas) {
  const escritos = new Set();
  for (const p of paginas) {
    for (const [, codigo] of p.matchAll(/<script>([\s\S]*?)<\/script>/g)) escritos.add(hash(codigo));
    for (const [, codigo] of p.matchAll(/ on[a-z]+="([^"]*)"/g)) escritos.add(hash(codigo));
  }
  return Object.entries({
    'default-src': "'self'",
    'script-src': `'self' 'wasm-unsafe-eval' 'unsafe-hashes' ${[...escritos].join(' ')} blob: https://www.gstatic.com https://apis.google.com https://s3.tradingview.com`,
    'style-src': "'self' 'unsafe-inline'",
    'img-src': "'self' data: blob: https://*.googleusercontent.com",
    'font-src': "'self' data:",
    'media-src': "'self' data: blob:",
    'connect-src': "'self' data: blob: https://*.googleapis.com https://www.gstatic.com https://api.bcb.gov.br https://avisos.vard-app.workers.dev",
    'frame-src': "'self' blob: data: https://financas-pessoais-mauro.firebaseapp.com https://*.tradingview.com https://*.tradingview-widget.com",
    'worker-src': "'self' blob:",
    'object-src': "'none'",
    'base-uri': "'self'",
    'form-action': "'self'",
    'frame-ancestors': "'none'",
  }).map(([k, v]) => `${k} ${v}`).join('; ');
}
