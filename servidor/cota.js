// A cota grátis da IA, dividida por igual. A Cloudflare dá 10.000 "neurônios" por dia
// para o app inteiro; aqui cada conta tem a sua parte: o total dividido pelas contas que
// abriram o app nos últimos 30 dias (o servidor não consegue ver quantas há no Firebase).
// O gasto é uma estimativa, feita pelos preços publicados e pelo que cada modelo diz que usou.
//
// De cada conta fica um código embaralhado (sem nome, e-mail nem id), o último dia em
// que abriu o app e quanto usou nesse dia. Some em 30 dias sem uso ou ao apagar a conta.
//
//   GET    /cota   quanto resta hoje, e conta esta pessoa na divisão
//   DELETE /cota   esquece a conta (ao apagá-la)
export const TOTAL = 10000;
const DIAS = 30;

// neurônios por milhão de tokens (entrada, saída) e por minuto de áudio:
// developers.cloudflare.com/workers-ai/platform/pricing, conferido em 25/12/2026
const PRECOS = { '@cf/google/gemma-4-26b-a4b-it': [9091, 27273], '@cf/zai-org/glm-4.7-flash': [5500, 36400] };
const MINUTO_DE_AUDIO = 46.63;
const TOKENS_DA_FOTO = 1200;
const BYTES_POR_MINUTO = 16000 * 2 * 60; // WAV de 16 kHz, 16 bits, um canal

/** Quantos neurônios um pedido custou. Sem a conta do modelo, vale o tamanho do texto (uns 4 caracteres por token). */
export function custo(modelo, entrada, resposta) {
  if (entrada?.audio) return ((entrada.audio.length * 0.75) / BYTES_POR_MINUTO) * MINUTO_DE_AUDIO;
  const [e, s] = PRECOS[modelo] || [9091, 36400];
  // a foto não custa pelo tamanho do arquivo: vale a estimativa de tokens de uma imagem
  const tamanho = (x) => JSON.stringify(x ?? '').replace(/data:image\/[^"]+/g, 'x'.repeat(4 * TOKENS_DA_FOTO)).length / 4;
  const u = resposta?.usage || {};
  return ((u.prompt_tokens ?? tamanho([entrada.messages, entrada.tools])) * e + (u.completion_tokens ?? (resposta ? tamanho(resposta) : 0)) * s) / 1e6;
}

/** A mesma IA, contando o que gasta: { run, gasto() }. O que falhou não conta. */
export function comMedidor(ai) {
  let soma = 0;
  return {
    async run(modelo, entrada) { const r = await ai.run(modelo, entrada); soma += custo(modelo, entrada, r); return r; },
    gasto: () => soma,
  };
}

/** Fala com o depósito. Se ele falhar, a IA segue funcionando, só que sem medidor (null). */
export async function cota(env, uid, acao, gasto = 0) {
  if (!env.COTA) return null;
  try {
    const r = await env.COTA.get(env.COTA.idFromName('geral')).fetch('https://cota/', { method: 'POST', body: JSON.stringify({ acao, uid, gasto }) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

const porcento = (resta, de) => (resta <= 0 ? 0 : Math.min(100, Math.max(1, Math.round((resta / de) * 100))));
const diaDe = (quando) => new Date(quando).toISOString().slice(0, 10); // a cota vira à meia-noite UTC
const texto = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

/** O depósito (Durable Object com SQLite), um só para o app inteiro. */
export class Cota {
  constructor(estado) {
    this.guarda = estado.storage;
    this.sql = estado.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS contas (codigo TEXT PRIMARY KEY, visto TEXT NOT NULL, gasto REAL NOT NULL) WITHOUT ROWID');
  }

  async codigo(uid) {
    let segredo = await this.guarda.get('segredo');
    if (!segredo) { segredo = crypto.getRandomValues(new Uint8Array(32)); await this.guarda.put('segredo', segredo); }
    const chave = await crypto.subtle.importKey('raw', segredo, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return texto(await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(uid)));
  }

  async fetch(pedido) {
    const { acao, uid, gasto } = await pedido.json();
    const codigo = await this.codigo(uid);
    if (acao === 'esquecer') { this.sql.exec('DELETE FROM contas WHERE codigo = ?', codigo); return Response.json({ ok: true }); }
    const hoje = diaDe(Date.now());
    const [eu] = [...this.sql.exec('SELECT visto, gasto FROM contas WHERE codigo = ?', codigo)];
    const antes = eu?.visto === hoje ? eu.gasto : 0;
    const meu = antes + Math.max(0, Number(gasto) || 0);
    if (eu?.visto !== hoje || meu !== antes) this.sql.exec('INSERT INTO contas (codigo, visto, gasto) VALUES (?, ?, ?) ON CONFLICT (codigo) DO UPDATE SET visto = excluded.visto, gasto = excluded.gasto', codigo, hoje, meu);
    if (eu?.visto !== hoje) this.sql.exec('DELETE FROM contas WHERE visto < ?', diaDe(Date.now() - DIAS * 864e5));
    if (acao === 'acabou') await this.guarda.put('acabou', hoje); // a Cloudflare parou antes da nossa conta
    const [{ n }] = [...this.sql.exec('SELECT COUNT(*) AS n FROM contas')];
    const [{ usado }] = [...this.sql.exec('SELECT COALESCE(SUM(gasto), 0) AS usado FROM contas WHERE visto = ?', hoje)];
    const acabou = (await this.guarda.get('acabou')) === hoje;
    const parte = TOTAL / n, geral = acabou ? 0 : TOTAL - usado;
    return Response.json({ resta: porcento(Math.min(parte - meu, geral), parte), geral: porcento(geral, TOTAL) });
  }
}
