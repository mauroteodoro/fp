// Ler só o que mudou: dois aparelhos na mesma conta, contra um "Firebase" único em
// memória que cobra as leituras como o de verdade. Confere que nada some, repete ou
// fica velho, e que a cópia sai do aparelho junto com a pessoa.
// Uso: node tests/navegador/sincronia.cjs <pasta-de-saida>
//   LANCAMENTOS=600  quantos lançamentos a conta tem
//   SDK=<arquivo>    troca o Firestore em memória pelo SDK de verdade (emulador)
const assert = require('assert');
const fs = require('fs');
const { preparar } = require('./comum.cjs');

const QUANTOS = Number(process.env.LANCAMENTOS || 600);
const SDK = process.env.SDK && fs.readFileSync(process.env.SDK, 'utf8');

// ---------- O Firestore único ----------
const docs = new Map(); // caminho → dados
const pai = (c) => c.split('/').slice(0, -1).join('/');
const daColecao = (c) => [...docs].filter(([k]) => pai(k) === c).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, d]) => [k.split('/').pop(), d]);
function gravar([tipo, caminho, dados, campos]) {
  if (tipo === 'apagar') { docs.delete(caminho); return; }
  if (!campos) { docs.set(caminho, dados); return; }
  const d = structuredClone(docs.get(caminho) || {});
  for (const k of campos) {
    const ps = k.split('.'), fim = ps.pop();
    ps.reduce((a, p) => (a[p] ||= {}), d)[fim] = k.split('.').reduce((a, p) => a?.[p], dados);
  }
  docs.set(caminho, d);
}
const servidor = (op, ...a) => (op === 'doc' ? docs.get(a[0]) ?? null : op === 'colecao' ? daColecao(a[0]) : a[0].forEach(gravar));

const FIRESTORE = `
export const getFirestore = () => ({});
export const doc = (_db, ...p) => ({ caminho: p.join('/') });
export const collection = doc;
const pedir = async (...a) => { if (sessionStorage.getItem('falso:sem-rede')) throw erro('unavailable'); return window.__servidor(...a); };
export async function getDoc(r) { const d = await pedir('doc', r.caminho); window.__ler(1); return { exists: () => !!d, data: () => structuredClone(d) }; }
export async function getDocs(r) { const l = await pedir('colecao', r.caminho); window.__ler(l.length || 1); return { empty: !l.length, metadata: {}, forEach: (fn) => l.forEach(([id, d]) => fn({ id, data: () => structuredClone(d) })) }; }
export { getDoc as getDocFromServer, getDocs as getDocsFromServer };
export async function getCountFromServer(r) { const l = await pedir('colecao', r.caminho); window.__ler(Math.ceil(l.length / 1000) || 1); return { data: () => ({ count: l.length }) }; }
const mandar = async (l) => { if (sessionStorage.getItem('falso:recusar')) throw erro('permission-denied'); await pedir('gravar', l); if (sessionStorage.getItem('falso:sem-resposta')) await new Promise(() => {}); };
export const setDoc = (r, d, o) => mandar([['gravar', r.caminho, structuredClone(d), o?.mergeFields]]);
export const deleteDoc = (r) => mandar([['apagar', r.caminho]]);
export function writeBatch() { const l = []; return { set: (r, d, o) => { l.push(['gravar', r.caminho, structuredClone(d), o?.mergeFields]); }, delete: (r) => { l.push(['apagar', r.caminho]); }, commit: () => mandar(l) }; }
`;

const despesa = (id, descricao, valor = '10.00', mais = {}) => ({ id, descricao, valor, natureza: 'Despesa', categoria: 'Casa', contaId: 'conta_1', pago: true, vencimento: '15/12/2026', ...mais });
const semente = [
  ['userData/teste', { perfil: { nome: 'Mauro Teodoro', regime: 'CLT', salario: '7.800,00' }, orcamentos: {}, termos: { versao: '9999-12-31' } }],
  ['userData/teste/contas/conta_1', { id: 'conta_1', nome: 'Itaú', banco: 'itau', saldoInicial: 9000, ordem: 0 }],
  ['userData/teste/contas/conta_2', { id: 'conta_2', nome: 'Inter', banco: 'inter', saldoInicial: 100, ordem: 1 }],
  ...Array.from({ length: QUANTOS }, (_, i) => [`userData/teste/despesas/${1000 + i}`, despesa(1000 + i, `Compra ${i}`, '10.00', { vencimento: `10/${String(1 + (i % 12)).padStart(2, '0')}/2025` })]),
  ['userData/teste/despesas/antigo', despesa('', 'Sem id por dentro')],
];

(async () => {
  const t = await preparar(process.argv[2]);
  const { conferir } = t;
  const falso = t.falso.slice(0, t.falso.indexOf('// firebase-firestore'));
  const leituras = {};

  async function aparelho(nome, opcoes = {}) {
    leituras[nome] = 0;
    const { pg, ctx } = await t.abrir({
      tela: 'extrato', dados: SDK || falso + FIRESTORE, ignorar: /ERR_FAILED|falha/, ...opcoes,
      rotas: async (c) => {
        await c.exposeFunction('__servidor', servidor);
        await c.exposeFunction('__ler', (n) => { leituras[nome] += n; });
        await c.route('https://firestore.googleapis.com/**', async (r) => {
          const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
          if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
          const u = new URL(r.request().url());
          if (SDK) return r.fulfill({ headers: cors, json: await (await fetch(`http://127.0.0.1:8080/v1/projects/demo-x${u.pathname.replace(/.*?(\/databases)/, '$1')}${u.search}`, { headers: { Authorization: 'Bearer owner' } })).json() });
          const l = daColecao(u.pathname.split('/documents/')[1]);
          leituras[nome] += l.length || 1;
          return r.fulfill({ headers: cors, json: { documents: l.map(([id, d]) => ({ name: `x/${id}`, fields: Object.fromEntries(['id', 'nome'].filter((k) => d[k]).map((k) => [k, { stringValue: d[k] }])) })) } });
        });
      },
    });
    const a = {
      pg, ctx,
      /** Fecha e abre o app; devolve quantas leituras custou. */
      async reabrir() {
        leituras[nome] = 0;
        await pg.reload();
        await pg.waitForSelector('.barra-telas');
        await pg.waitForTimeout(500);
        return leituras[nome];
      },
      /** O que o app tem na memória ao abrir, comparado com o Firebase documento a documento. */
      async igual(quando) {
        const tem = await pg.evaluate(async () => {
          const d = await (await import('/app/js/dados/repositorio.js')).carregarDados('teste');
          return { despesas: [...d.brutos.despesas], contas: d.brutos.contas, repetidos: d.lancamentos.length - new Set(d.lancamentos.map((l) => String(l.id))).size, sobra: 'mudancas' in d.brutos.raiz };
        });
        const real = await pg.evaluate(async () => { const m = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'); const db = m.getFirestore(); const l = async (c) => { const x = []; (await m.getDocsFromServer(m.collection(db, 'userData', 'teste', c))).forEach((d) => x.push([d.id, d.data()])); return x; }; return { despesas: (await l('despesas')).map(([id, d]) => [id, String(d.id) === id ? d : { ...d, id }]), contas: (await l('contas')).map(([, d]) => d) }; });
        try { assert.deepStrictEqual({ despesas: tem.despesas, contas: tem.contas }, real); } catch (e) { conferir(false, `${nome}, ${quando}: diferente do Firebase\n${e.message.slice(0, 600)}`); }
        conferir(!tem.repetidos, `${nome}, ${quando}: ${tem.repetidos} repetidos`);
        conferir(!tem.sobra, `${nome}, ${quando}: o registro vazou para os dados`);
      },
      /** Grava pela mesma porta que as telas usam. */
      mudar: (docsNovos, apagar = [], colecao = 'despesas') => pg.evaluate(async ([d, x, c]) => {
        const dados = await (await import('/app/js/dados/repositorio.js')).carregarDados('teste');
        const g = await import('/app/js/dados/gravacao.js');
        await (c === 'contas' ? g.gravarContas : g.gravarMudancas)(dados, { docs: d, apagar: x });
        await (await import('/app/js/dados/fila.js')).entregue();
      }, [docsNovos, apagar, colecao]),
      copias: () => pg.evaluate(() => new Promise((ok) => { const r = indexedDB.open('vard-copia', 1); r.onupgradeneeded = () => r.result.createObjectStore('copias'); r.onsuccess = () => { const q = r.result.transaction('copias').objectStore('copias').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; })),
      texto: () => t.texto(pg, '#norte'),
    };
    return a;
  }

  if (SDK) {
    const u = 'http://127.0.0.1:8080/v1/projects/demo-x/databases/(default)/documents';
    const v = (x) => (typeof x === 'number' ? { integerValue: x } : typeof x === 'boolean' ? { booleanValue: x } : typeof x === 'string' ? { stringValue: x } : { mapValue: { fields: campos(x) } });
    const campos = (o) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(x)]));
    await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-x/databases/(default)/documents', { method: 'DELETE' });
    for (let i = 0; i < semente.length; i += 200) {
      const r = await fetch(`${u}:commit`, { method: 'POST', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ writes: semente.slice(i, i + 200).map(([c, d]) => ({ update: { name: `projects/demo-x/databases/(default)/documents/${c}`, fields: campos(d) } })) }) });
      if (!r.ok) throw new Error(await r.text());
    }
  } else semente.forEach(([c, d]) => docs.set(c, d));
  const total = QUANTOS + 1;

  // 1. a primeira vez lê tudo; as seguintes, quase nada
  const A = await aparelho('A');
  console.log(`primeira abertura: ${leituras.A} leituras`);
  let n = await A.reabrir();
  console.log(`abertura sem novidade: ${n} leituras`);
  if (process.env.SO_MEDIR) { await t.terminar(); return; }
  conferir(n <= 2, `abrir sem novidade custou ${n} leituras`);
  await A.igual('sem novidade');

  // 2. outro aparelho cria, muda e apaga
  const B = await aparelho('B');
  await B.mudar([despesa(5001, 'Feito no B'), despesa(1003, 'Mudado no B', '77.00')], ['1004']);
  await B.mudar([{ id: 'conta_3', nome: 'Nova conta', banco: 'inter', saldoInicial: 5, ordem: 2 }], [], 'contas');
  n = await A.reabrir();
  console.log(`abertura com 4 mudanças do outro aparelho: ${n} leituras`);
  conferir(n <= 6, `4 mudanças custaram ${n} leituras`);
  conferir((await A.texto()).includes('Feito no B'), 'A não mostra o que B criou');
  await A.igual('depois das mudanças do B');

  // 3. os dois mudam o mesmo lançamento, sem reabrir: vale o último
  await A.mudar([despesa(5001, 'Mudado no A')]);
  await B.mudar([despesa(5001, 'Mudado de novo no B')]);
  await A.mudar([], ['1010']); await B.mudar([], ['1010', '5001']); await A.mudar([despesa(5002, 'Depois de apagar')]);
  await A.reabrir(); await B.reabrir();
  await A.igual('mudança cruzada'); await B.igual('mudança cruzada');
  conferir(!/Mudado (no A|de novo)/.test(await A.texto()), 'apagado no B ainda aparece no A');

  // 4. a própria gravação não é relida; as telas gravam pela mesma porta
  await A.pg.evaluate(() => { location.hash = '#/inicio'; });
  await A.pg.click('.barra-telas__novo');
  await A.pg.waitForSelector('.folha'); await A.pg.waitForTimeout(600);
  await A.pg.fill('.folha [name=descricao]', 'Pela tela'); await A.pg.fill('.folha [name=valor]', '42,00');
  await A.pg.selectOption('.folha [name=categoria]', { index: 1 });
  await A.pg.selectOption('.folha [name=contaId]', { index: 1 }); await A.pg.locator('.folha [data-forma] .segmento__op', { hasText: 'Pix' }).click();
  await A.pg.click('.folha [type=submit]');
  await A.pg.waitForFunction(() => !localStorage.getItem('norte:a-enviar:teste'));
  await A.pg.waitForTimeout(300);
  await A.pg.evaluate(() => { location.hash = '#/extrato'; });
  n = await A.reabrir();
  conferir(n <= 2, `a própria gravação foi relida (${n} leituras)`);
  conferir((await A.texto()).includes('Pela tela'), 'o lançamento da tela sumiu');
  await B.reabrir(); await B.igual('lançamento da tela do A');

  // 5. versão antiga do app em outro aparelho, que grava sem registrar: a contagem percebe
  await B.pg.evaluate(async (d) => { const f = await import('/app/js/firebase.js'); await f.escrever.documento(['userData', 'teste', 'despesas', '7001'], d); }, despesa(7001, 'Da versão antiga'));
  n = await A.reabrir();
  conferir(n >= total - 5, 'não releu tudo com a contagem diferente');
  conferir((await A.texto()).includes('Da versão antiga'), 'A não viu o que a versão antiga gravou');

  // 6. mudança grande e volta a um checkpoint: os outros releem tudo
  await B.reabrir();
  await B.mudar(Array.from({ length: 150 }, (_, i) => despesa(8000 + i, `Lote ${i}`)));
  await A.reabrir(); await A.igual('mudança grande');
  const id = await B.pg.evaluate(async () => { const d = await (await import('/app/js/dados/repositorio.js')).carregarDados('teste'); const g = await import('/app/js/dados/gravacao.js'); await g.criarBackupManual(d); return (await g.listarBackups('teste')).find((b) => b.nome === 'Manual').id; });
  await A.mudar([despesa(9001, 'Depois do checkpoint')], ['8003']);
  await B.pg.evaluate(async (x) => { const d = await (await import('/app/js/dados/repositorio.js')).carregarDados('teste'); await (await import('/app/js/dados/gravacao.js')).restaurarBackup(d, x); }, id);
  await A.reabrir(); await B.reabrir();
  await A.igual('checkpoint'); await B.igual('checkpoint');
  conferir(!(await A.texto()).includes('Depois do checkpoint'), 'o checkpoint não voltou no outro aparelho');

  // 7. a lista cheia recomeça sem perder nada
  if (!SDK) {
    const raiz = docs.get('userData/teste');
    for (let i = 0; i < 300; i++) raiz.mudancas.lista[`m${i}`] = '["despesas/1000"]';
    await A.reabrir(); await A.mudar([despesa(9100, 'Lista cheia')]);
    conferir(Object.keys(docs.get('userData/teste').mudancas.lista).length < 5, 'a lista não recomeçou');
    await B.reabrir(); await B.igual('lista cheia'); await A.reabrir(); await A.igual('lista cheia');

    // 8. o Firebase recusa: a cópia não fica com o que não foi salvo
    await A.pg.evaluate(() => sessionStorage.setItem('falso:recusar', '1'));
    await A.mudar([despesa(1000, 'Recusado')]);
    await A.pg.evaluate(() => sessionStorage.removeItem('falso:recusar'));
    await A.reabrir(); await A.igual('gravação recusada');

    // 9. fecha antes da resposta: o envio repete na volta, sem duplicar
    await A.pg.evaluate(() => sessionStorage.setItem('falso:sem-resposta', '1'));
    A.mudar([despesa(9200, 'Fechou no meio')]).catch(() => {});
    await A.pg.waitForTimeout(800);
    await A.pg.evaluate(() => sessionStorage.removeItem('falso:sem-resposta'));
    await A.reabrir();
    await A.pg.waitForFunction(() => !localStorage.getItem('norte:a-enviar:teste'));
    await A.igual('fechou no meio'); await B.reabrir(); await B.igual('fechou no meio');

    // 10. sem conexão, abre com a cópia e diz que ainda não conferiu (o resto em sem-internet.cjs);
    // sem cópia no aparelho, avisa que não deu para carregar
    await A.pg.evaluate(() => sessionStorage.setItem('falso:sem-rede', '1'));
    await A.pg.reload(); await A.pg.waitForSelector('.barra-telas');
    conferir((await A.pg.textContent('[data-rede]')) === 'Conectando…', 'abriu com a cópia sem dizer nada');
    await A.pg.evaluate(async () => { await (await import('/app/js/dados/copia.js')).limparCopias(); });
    await A.pg.reload(); await A.pg.waitForSelector('text=Não foi possível carregar seus dados');
    await A.pg.evaluate(() => sessionStorage.removeItem('falso:sem-rede'));
    await A.reabrir();
  }

  // 11. sair tira a cópia; outra pessoa no mesmo celular não vê nada, e a volta lê tudo
  conferir((await A.copias()).join() === 'teste', `cópias: ${await A.copias()}`);
  const sair = () => A.pg.evaluate(async () => { await (await import('/app/js/firebase.js')).sair(); });
  await sair(); await A.pg.waitForSelector('.login'); await A.pg.waitForTimeout(300);
  conferir(!(await A.copias()).length, 'a cópia ficou no aparelho depois de sair');
  await A.pg.evaluate(() => sessionStorage.setItem('falso:popup', 'nova'));
  await A.pg.click('[data-prov=google]'); await A.pg.waitForSelector('.barra-telas', { state: 'attached' }); // a conta nova abre o guia por cima await A.pg.waitForTimeout(500);
  conferir((await A.copias()).join() === 'novo', `cópias com a outra pessoa: ${await A.copias()}`);
  conferir(!/Compra \d|Pela tela/.test(await A.texto()), 'a outra pessoa viu lançamentos da primeira');
  await sair(); await A.pg.waitForSelector('.login');
  await A.ctx.close(); await B.ctx.close();
  await t.terminar();
})().catch((e) => { console.error(e); process.exit(1); });
