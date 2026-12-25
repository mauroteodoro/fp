// Tira as telas do app que aparecem na página de divulgação (conheca/telas/), com
// uma pessoa inventada, contas sem banco de verdade e o Firebase falso dos testes.
// Mudou o visual do app: node tools/gerar-telas-conheca.cjs
// (SO=inicio refaz uma só, SO=capa a imagem do link; SAIDA=<pasta> grava em outro lugar)
const fs = require('fs');
const path = require('path');
const { preparar } = require('../tests/navegador/comum.cjs');

const saida = path.resolve(process.env.SAIDA || path.join(__dirname, '../conheca/telas'));
const AGORA = new Date('2026-10-16T09:41:00-03:00');

const fixas = (dia, meses) => Object.fromEntries(meses.map((m) => [m, `${dia}/${m.slice(4)}/2026`]));
const ANTES = ['202605', '202606', '202607', '202608', '202609'];
// dois bancos que não existem, para a divulgação não usar marca de ninguém
const marca = (cor, traco) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="30" fill="${cor}"/><path d="${traco}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`)}`;
const INVENTADOS = { principal: ['Conta principal', marca('#1F6B5C', 'M26 62 48 32 70 62')], digital: ['Conta digital', marca('#C4572E', 'M30 48a18 18 0 1 0 18-18M48 48h.1')] };
const comInventados = (fonte) => fonte
  .replace('export const BANCOS = {', `export const BANCOS = {${Object.entries(INVENTADOS).map(([id, [nome]]) => ` ${id}: { nome: '${nome}' },`).join('')}`)
  .replace('export const logoDoBanco = (id) => (', `const DESENHOS = ${JSON.stringify(Object.fromEntries(Object.entries(INVENTADOS).map(([id, [, d]]) => [id, d])))};\nexport const logoDoBanco = (id) => DESENHOS[id] || (`);

const conta = (id, nome, banco, saldoInicial, mais = {}) => ({ id, nome, banco, saldoInicial, ...mais });
const despesas = [];
const por = (l) => despesas.push({ id: despesas.length + 1, ...l });
const gasto = (descricao, valor, categoria, contaId, vencimento, mais = {}) => por({ descricao, valor: valor.toFixed(2), natureza: 'Despesa', categoria, contaId, pago: true, vencimento, dataLancamento: vencimento, ...mais });
const fixa = (descricao, valor, categoria, dia, pagoEmOutubro) => por({ descricao, valor: valor.toFixed(2), natureza: 'Despesa', categoria, contaId: 'conta_1', isRecorrente: true, vencimentoOriginal: `${dia}/05/2026`, pagamentos: fixas(dia, pagoEmOutubro ? [...ANTES, '202610'] : ANTES) });

fixa('Aluguel', 890, 'Casa', '19', false);
fixa('Internet', 99.9, 'Casa', '08', true);
fixa('Energia', 142.3, 'Casa', '20', false);
fixa('Plano do celular', 45, 'Casa', '22', false);
fixa('Academia', 89.9, 'Saúde', '25', false);
const MERCADO = { '05': 512, '06': 468, '07': 590, '08': 545, '09': 498 };
for (const [m, v] of Object.entries(MERCADO)) {
  por({ descricao: 'Salário', valor: '2412.30', tipo: 'Receita', natureza: 'Receita', contaId: 'conta_1', pago: true, vencimento: `07/${m}/2026` });
  gasto('Mercado do mês', v, 'Alimentação', 'conta_1', `06/${m}/2026`);
  gasto('Combustível', 160 + Number(m) * 7, 'Transporte', 'conta_2', `12/${m}/2026`);
  gasto('Cinema e lanche', 60 + Number(m) * 6, 'Lazer', 'conta_2', `15/${m}/2026`);
}
por({ descricao: 'Salário', valor: '1503.32', tipo: 'Receita', natureza: 'Receita', contaId: 'conta_1', pago: true, vencimento: '06/10/2026' });
por({ descricao: 'Bolo por encomenda', valor: '180.00', tipo: 'Receita', natureza: 'Receita', contaId: 'conta_2', pago: true, vencimento: '14/10/2026' });
gasto('Mercado do mês', 436.72, 'Alimentação', 'conta_1', '05/10/2026');
gasto('Combustível', 120, 'Transporte', 'conta_2', '09/10/2026');
gasto('Farmácia', 38.5, 'Saúde', 'conta_2', '12/10/2026');
gasto('Pizza com a família', 74.9, 'Lazer', 'conta_2', '11/10/2026');
gasto('Feira', 52.4, 'Alimentação', 'conta_2', '14/10/2026');
gasto('Padaria', 18.6, 'Alimentação', 'conta_2', '16/10/2026');
const noCartao = (descricao, valor, categoria, cartao, compra, vencimento, mais) => gasto(descricao, valor, categoria, cartao === 'cartao_1' ? 'conta_1' : 'conta_2', vencimento, { pago: false, forma: 'credito', cartaoId: cartao, dataLancamento: compra, ...mais });
noCartao('Tênis', 149.9, 'Compras', 'cartao_1', '08/10/2026', '10/11/2026');
noCartao('Farmácia', 46.8, 'Saúde', 'cartao_1', '13/10/2026', '10/11/2026');
noCartao('Presente', 89, 'Compras', 'cartao_2', '03/10/2026', '02/11/2026');
gasto('Geladeira', 219.9, 'Compras', 'conta_1', '28/10/2026', { pago: false, parcelaAtual: 4, totalParcelas: 10 });

const DADOS = {
  'userData/teste': {
    termos: { versao: '9999-12-31' },
    perfil: { nome: 'Marina Alves', regime: 'CLT', temVale: 'Sim', cidade: 'Campinas - SP', dependentes: '0', salario: '2.900,00', horas: '220' },
    configHolerite: Object.fromEntries([['09', 11], ['10', 10], ['11', 11], ['12', 12]].map(([m]) => [`${m}/2026`, { salarioLiquido: 1498.36, valeAdiantamento: 1160, valor13: 0, bruto: 2900, horasMensais: 220 }])),
    metas: [
      { id: 'meta_1', nome: 'Viagem para a praia', valor: 3200, mes: '2027-01', separacoes: [{ contaId: 'conta_3', valor: 2100 }] },
      { id: 'meta_2', nome: 'Notebook novo', valor: 2800, mes: '2027-06', separacoes: [{ contaId: 'conta_1', valor: 600 }] },
    ],
    cartoes: [
      { id: 'cartao_1', tipo: 'credito', contaId: 'conta_1', final: '4821', bandeira: 'outra', cor: 'verde', nome: '', apelido: '', estilo: '', fechamento: 3, vencimento: 10, limite: 2500, debitoAutomatico: false },
      { id: 'cartao_2', tipo: 'credito', contaId: 'conta_2', final: '0937', bandeira: 'outra', cor: 'laranja', nome: '', apelido: '', estilo: '', fechamento: 25, vencimento: 2, limite: 1200, debitoAutomatico: false },
    ],
    caixaNotificacoes: 'a'.repeat(32),
    reservaPessoal: { valor: 200 },
    orcamentos: { Alimentação: 700, Transporte: 250, Lazer: 200, Casa: 1300, _total: 2600 },
  },
  'userData/teste/contas': [
    conta('conta_1', 'Conta principal', 'principal', 0, { ordem: 0 }),
    conta('conta_2', 'Conta digital', 'digital', 2210, { ordem: 1 }),
    conta('conta_3', 'Viagem', 'principal', 2100, { ordem: 2, cofrinho: true }),
  ],
  'userData/teste/despesas': despesas,
  'userData/teste/categorias': [],
};

(async () => {
  const t = await preparar(process.env.PROVAS || '/tmp/telas-conheca');
  const inicio = t.falso.indexOf('const DADOS = {'), fim = t.falso.indexOf('window.__gravacoes = ');
  const dados = `${t.falso.slice(0, inicio)}const DADOS = ${JSON.stringify(DADOS)};\n${t.falso.slice(fim)}`;
  fs.mkdirSync(saida, { recursive: true });

  /** O aviso do banco que chega nas telas "chegou" e "conferir". */
  const AVISO = { name: 'x/caixa/teste/k/item1', fields: { texto: { stringValue: 'Conta digital | Compra aprovada | Compra no débito de R$ 32,90 aprovada em PADARIA DA PRAÇA' } }, createTime: AGORA.toISOString() };
  const rotasDe = (aviso) => async (ctx) => {
    await ctx.route('**/js/dados/bancos.js', (r) => r.fulfill({ contentType: 'text/javascript', body: comInventados(fs.readFileSync(path.join(__dirname, '../app/js/dados/bancos.js'), 'utf8')) }));
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    await ctx.route('https://firestore.googleapis.com/**', (r) => r.fulfill({ headers: cors, json: aviso ? { documents: [AVISO] } : {} }));
    await ctx.route('https://avisos.vard-app.workers.dev/**', (r) => r.fulfill({ headers: cors, json: { ultimo: null } }));
  };

  async function abrir(tela, tema, pc, aviso) {
    const r = await t.abrir({ tela, tema, dados, ...(pc ? { largura: 1440, altura: 900 } : { largura: 390, altura: 804 }) /* a barra de estado do celular, 40 px, é desenhada na página */, rotas: rotasDe(aviso) });
    await r.pg.clock.setSystemTime(AGORA);
    await r.pg.reload(); await r.pg.waitForSelector('.barra-telas'); await r.pg.addStyleTag({ content: 'html { scrollbar-width: none !important; scrollbar-gutter: auto !important }' }); await r.pg.waitForTimeout(1600);
    return r;
  }
  /** Grava em WebP, pelo próprio navegador. */
  async function guardar(pg, nome) {
    const png = (await pg.screenshot()).toString('base64');
    const webp = await pg.evaluate(async (b) => {
      const img = new Image(); img.src = `data:image/png;base64,${b}`; await img.decode();
      const c = document.createElement('canvas'); c.width = Math.min(img.width, 1800); c.height = Math.round(img.height * c.width / img.width);
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/webp', 0.9).split(',')[1];
    }, png);
    fs.writeFileSync(path.join(saida, `${nome}.webp`), Buffer.from(webp, 'base64'));
    console.log(nome, Math.round(webp.length * 0.75 / 1024), 'KB');
  }

  const PASSOS = {
    conta: async (pg) => { await pg.click('[data-gastar]'); await pg.waitForSelector('.folha'); await pg.waitForTimeout(800); },
    conferir: async (pg) => { await pg.click('[data-chegadas]'); await pg.waitForSelector('.cheg'); await pg.waitForTimeout(700); },
  };
  // [nome, temas, tela do app, no computador]
  const LISTA = [
    ['inicio', 'claro escuro'], ['conta', 'claro', 'inicio'], ['extrato', 'claro'], ['analise', 'claro'], ['metas', 'claro'],
    ['chegou', 'claro', 'inicio'], ['conferir', 'claro', 'inicio'], ['calendario', 'escuro'], ['cartoes', 'escuro'], ['conquistas', 'escuro'], ['pc-inicio', 'claro escuro', 'inicio', true],
  ];
  const fila = LISTA.filter(([n]) => !process.env.SO || process.env.SO.split(',').includes(n)).flatMap((x) => x[1].split(' ').map((tema) => [x, tema]));
  await Promise.all([0, 1, 2].map(async () => {
    while (fila.length) {
      const [[nome, , tela = nome, pc], tema] = fila.shift();
      const { ctx, pg } = await abrir(tela, tema, pc, nome === 'chegou' || nome === 'conferir');
      try { await PASSOS[nome]?.(pg); await guardar(pg, `${nome}-${tema}`); } catch (e) { console.error(nome, tema, e.message.split('\n')[0]); process.exitCode = 1; }
      await ctx.close();
    }
  }));
  if (!process.env.SO || process.env.SO.split(',').includes('capa')) { // a imagem que aparece quando alguém manda o link
    const { ctx, pg } = await t.abrir({ largura: 1200, altura: 630, entrar: false });
    await pg.goto(pg.url().replace(/app\/.*/, 'conheca/'));
    await pg.addStyleTag({ content: '.topo nav, .topo .botao, .acoes, .heroi p { display: none } .heroi { height: 630px; min-height: 0 } .heroi__texto { padding-top: 118px } .heroi__fone { top: 262px } .paisagem .marco { bottom: 12.4% }' });
    await pg.waitForTimeout(2600);
    await pg.screenshot({ path: path.join(saida, '../capa.jpg'), type: 'jpeg', quality: 84, scale: 'css' });
    await ctx.close();
  }
  await t.terminar();
})();
