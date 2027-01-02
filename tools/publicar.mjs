// Monta em publicado/ o que vai para o ar na Cloudflare: o código junto num arquivo
// só, sem comentários e com os nomes encurtados. O que é de trabalho (testes, tools,
// servidor, README) fica de fora. Uso: npm run publicar (o wrangler.toml já chama).
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { politica } from './csp.mjs';
import { RESPONSAVEL } from '../app/js/textos/legais.js';

// na Cloudflare, não vai para o ar com os Termos sem dono: a versão anterior continua valendo
if (process.env.WORKERS_CI && !(RESPONSAVEL.nome && RESPONSAVEL.email)) throw new Error('falta o nome ou o e-mail de RESPONSAVEL em app/js/textos/legais.js');

const raiz = path.resolve(import.meta.dirname, '..');
const saida = path.join(raiz, 'publicado');
const de = (...p) => path.join(raiz, ...p);
const para = (...p) => path.join(saida, ...p);
const DIREITOS = '/*! © Mauro Teodoro. Todos os direitos reservados. Cópia não autorizada. */';

fs.rmSync(saida, { recursive: true, force: true });
fs.mkdirSync(para('app'), { recursive: true });

// arquivos que vão como estão
for (const p of ['assets', 'app/marca', 'app/guia', 'app/fonte', 'app/listas', 'app/manifest.webmanifest', 'app/manifest-claro.webmanifest']) fs.cpSync(de(p), para(p), { recursive: true });

const comum = { bundle: true, minify: true, legalComments: 'none', banner: { js: DIREITOS, css: DIREITOS }, logLevel: 'warning', charset: 'utf8' };
await build({ ...comum, entryPoints: [de('app/js/main.js')], outfile: para('app/js/main.js'), format: 'esm', target: 'es2022', external: ['https://*'], banner: { js: DIREITOS } });

// a conta do dinheiro nos potes corre fora da tela, num arquivo à parte
await build({ ...comum, entryPoints: [de('app/js/trabalho/pote-trabalho.js')], outfile: para('app/js/trabalho/pote-trabalho.js'), format: 'esm', target: 'es2022', banner: { js: DIREITOS } });

// os estilos, na mesma ordem do index.html
let pagina = fs.readFileSync(de('app/index.html'), 'utf8');
const ESTILO = /^ *<link rel="stylesheet" href="(estilo\/[\w-]+\.css)">\n/gm;
const estilos = [...pagina.matchAll(ESTILO)].map((m) => m[1]);
if (!estilos.length) throw new Error('não achei os estilos no index.html');
await build({
  ...comum, banner: { css: DIREITOS }, external: ['*.png', '*.webp', '*.woff2'], outfile: para('app/estilo/vard.css'),
  stdin: { contents: estilos.map((e) => `@import "./${e}";`).join('\n'), loader: 'css', resolveDir: de('app') },
});
// a página dos links de e-mail usa os mesmos estilos
await build({ ...comum, entryPoints: [de('app/conta/conta.js')], outfile: para('app/conta/conta.js'), format: 'esm', target: 'es2022', banner: { js: DIREITOS } });
fs.writeFileSync(para('app/conta/index.html'), fs.readFileSync(de('app/conta/index.html'), 'utf8')
  .replace(/( *<link rel="stylesheet" href="\.\.\/estilo\/[\w-]+\.css">\n)+/, '  <link rel="stylesheet" href="../estilo/vard.css">\n').replace(/<!--[\s\S]*?-->\n?/g, ''));
// a página de divulgação: o conheca.js busca os motores só quando precisa deles
for (const p of ['conheca/telas', 'conheca/capa.jpg']) fs.cpSync(de(p), para(p), { recursive: true });
for (const nome of ['conheca', 'motores']) await build({ ...comum, entryPoints: [de(`conheca/${nome}.js`)], outfile: para(`conheca/${nome}.js`), format: 'esm', target: 'es2022', external: ['./motores.js'], banner: { js: DIREITOS } });
await build({ ...comum, entryPoints: [de('conheca/conheca.css')], outfile: para('conheca/conheca.css'), external: ['*.woff2'], banner: { css: DIREITOS } });
fs.writeFileSync(para('conheca/index.html'), fs.readFileSync(de('conheca/index.html'), 'utf8').replace(/ *<!--[\s\S]*?-->\n?/g, ''));
let primeiro = true;
pagina = pagina.replace(ESTILO, () => { const r = primeiro ? '  <link rel="stylesheet" href="estilo/vard.css">\n' : ''; primeiro = false; return r; })
  .replace(/<!--[\s\S]*?-->\n?/g, '');
// o primeiro quadro da abertura vai dentro do sw.js: ele responde sem ler nada antes
const quadro = pagina.slice(0, pagina.indexOf('</div>', pagina.indexOf('class="abertura-inicial"')) + '</div>'.length);
const fonteSw = fs.readFileSync(de('app/sw.js'), 'utf8').replace("const QUADRO = '';", () => `const QUADRO = ${JSON.stringify(quadro)};`);
if (!fonteSw.includes('abertura-inicial\\"')) throw new Error('o primeiro quadro não entrou no sw.js');
const sw = await transform(fonteSw, { minify: true, legalComments: 'none' });
fs.writeFileSync(para('app/sw.js'), sw.code);
fs.writeFileSync(para('index.html'), fs.readFileSync(de('index.html'), 'utf8').replace(/ *<!--[\s\S]*?-->\n?/g, ''));

// a marca da versão vai no cabeçalho X-Versao, que o app/sw.js confere: mudou
// qualquer arquivo do app, muda a marca (a página de divulgação não conta). (A Cloudflare tira o ETag das páginas comprimidas.)
const todos = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? todos(path.join(d, f.name)) : [path.join(d, f.name)])).sort();
const doApp = (f) => !path.relative(saida, f).startsWith('conheca/');
const soma = createHash('sha256').update(pagina);
for (const f of todos(saida).filter(doApp)) soma.update(path.relative(saida, f)).update(fs.readFileSync(f));
const versao = soma.digest('hex').slice(0, 12);
fs.writeFileSync(para('app/index.html'), pagina.replace('<title>', `<meta name="versao" content="${versao}">\n  <title>`));

// o que o app/sw.js deixa no aparelho para abrir sem internet: cada arquivo com a sua soma
// (o que não mudou não é baixado de novo; os logos das ações, as artes dos potes e os leitores de PDF e de nota vêm só quando são usados) e as bibliotecas que o main.js importa
const daVersao = todos(saida).filter((f) => doApp(f) && !/(^|\/)(sw\.js|index\.html|robots\.txt)$|app\/(conta|marca\/inicio)\/|^assets\/(acoes|pdf|leitor|potes)\//.test(path.relative(saida, f)));
const bibliotecas = [...new Set(fs.readFileSync(para('app/js/main.js'), 'utf8').match(/https:\/\/www\.gstatic\.com\/firebasejs\/[\w./-]+\.js/g))];
if (bibliotecas.length !== 3) throw new Error(`esperava 3 bibliotecas do Firebase, achei ${bibliotecas.length}`);
fs.writeFileSync(para('app/arquivos.json'), JSON.stringify({
  versao,
  arquivos: Object.fromEntries(daVersao.map((f) => [path.relative(para('app'), f), createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 10)])),
  bibliotecas,
}));

const csp = politica(todos(saida).filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(f, 'utf8')));
fs.writeFileSync(para('_headers'), `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
/app/
  X-Versao: ${versao}
  X-Publicado: ${new Date().toUTCString()}
`);
fs.writeFileSync(para('robots.txt'), 'User-agent: *\nAllow: /conheca/\nDisallow: /\n');

const tamanho = todos(saida).reduce((s, f) => s + fs.statSync(f).size, 0);
console.log(`publicado/ pronto: versão ${versao}, ${todos(saida).length} arquivos, ${(tamanho / 1e6).toFixed(1)} MB`);
