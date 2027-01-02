// O dinheiro dos potes: que notas e moedas somam o valor, e como elas caem e disputam espaço dentro do vidro.
// Medidas em centímetros, com o fundo do vidro em z = 0. Tudo aqui é conta pura; quem desenha é ui/pote.js.
const VALORES = [200, 100, 50, 20, 10, 5, 2], LINHA = { 2: 0, 5: 1, 10: 2, 20: 3, 50: 4, 100: 5, 200: 6 };
const MM = { 2: [121, 65], 5: [128, 65], 10: [135, 65], 20: [142, 65], 50: [149, 70], 100: [156, 70], 200: [142, 65] };
const MOEDA = { 1: [0, .85, .165], 5: [1, 1.1, .165], 10: [2, 1, .223], 25: [3, 1.25, .225], 50: [4, 1.15, .285], 100: [5, 1.35, .195] };

const CABEM = 90;
/** As notas e moedas que somam exatamente o valor, variadas o bastante para encher o pote na medida dele. */
export function compor(valor) {
  let c = Math.round(valor * 100); if (c <= 0) return { notas: [], moedas: [], soma: 0, fora: 0 };
  const moedas = [], notas = [];
  const alvo = Math.round(Math.min(44, 2 + 42 * (valor / 6500) ** .45));
  // os centavos certos, e um punhado de moedas quando dá
  const reais0 = Math.floor(c / 100); let r = c % 100;
  let emMoeda = reais0 >= 100 ? 9 : reais0 >= 40 ? 6 : reais0 >= 8 ? 3 : reais0;
  if (reais0 > 4 && (reais0 - emMoeda === 1 || reais0 - emMoeda === 3)) emMoeda += 1;
  if (reais0 <= 4 && reais0 !== 1 && reais0 !== 3) emMoeda = 0; else if (reais0 === 3) emMoeda = 1;
  for (const m of [50, 25, 10, 5, 1]) while (r >= m) { moedas.push(m); r -= m; }
  r = emMoeda * 100; const jeito = [100, 50, 25, 10, 100, 50, 25, 10, 10, 5, 5, 50, 100, 25, 25, 5, 5, 100];
  for (const m of jeito) if (r >= m) { moedas.push(m); r -= m; }
  while (r >= 100) { moedas.push(100); r -= 100; } for (const m of [50, 25, 10, 5]) while (r >= m) { moedas.push(m); r -= m; }
  let n = reais0 - emMoeda; // notas: 1 e 3 não existem em nota
  for (const v of VALORES) while (n >= v && n - v !== 1 && n - v !== 3) { notas.push(v); n -= v; }
  const PARTE = { 200: [100, 100], 100: [50, 50], 50: [20, 20, 10], 20: [10, 10], 10: [5, 5], 5: null };
  for (let k = 0; notas.length < alvo && k < 200; k++) { const i = notas.reduce((m, v, j) => (PARTE[v] && (m < 0 || v * (1 + notas.filter((x) => x === v).length * .8) > notas[m] * (1 + notas.filter((x) => x === notas[m]).length * .8)) ? j : m), -1); if (i < 0) break; notas.splice(i, 1, ...PARTE[notas[i]]); }
  // a queda das moedas tem 26 lugares: passou disso, troca duas por uma que valha o mesmo
  const trocar = (de, por) => { const q = [...moedas]; for (const x of de) { const i = q.indexOf(x); if (i < 0) return false; q.splice(i, 1); } moedas.splice(0, moedas.length, ...q, por); return true; };
  while (moedas.length > 26 && (trocar([5, 5], 10) || trocar([10, 10, 5], 25) || trocar([25, 25], 50) || trocar([50, 50], 100)));
  const somar = () => notas.reduce((a, b) => a + b * 100, 0) + moedas.reduce((a, b) => a + b, 0);
  const total = somar(); notas.splice(CABEM); // o pote tem fim: o que passa é dito em palavras na tela
  return { notas, moedas, soma: somar(), fora: total - somar() };
}

export const baralhar = (l, s) => { const a = [...l]; let x = s; for (let i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) & 0x7fffffff; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// O vão do pote, visto de dentro: para cada direção e altura, o raio de cada folha.
const NA = 100, NZ = 54, DZ = .25, GIRO = 2 * Math.PI, VIDRO = 4.84, suave = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); }, entre = (x, a, b) => Math.max(a, Math.min(b, x)), volta = (a) => a - Math.round(a / GIRO) * GIRO;
const CAI = .56, PASSO = 1 / 30, BORDA = .4, LARGO = 1.7;
/** O raio da folha na direção `a` e altura `z`. */
export function ler(g, a, z) {
  const x = ((a / GIRO) % 1 + 1) % 1 * NA, i = Math.floor(x) % NA, i2 = (i + 1) % NA, fx = x - Math.floor(x), y = entre(z / DZ, 0, NZ - 1.001), j = Math.floor(y), fy = y - j;
  return (g[j * NA + i] * (1 - fx) + g[j * NA + i2] * fx) * (1 - fy) + (g[(j + 1) * NA + i] * (1 - fx) + g[(j + 1) * NA + i2] * fx) * fy;
}
/**
 * As notas disputando espaço. Cada uma entra pelo meio, se abre e empurra as que já estavam lá contra o
 * vidro; no tranco elas escorregam, giram e ganham vincos que ficam. A cada passo as folhas são refeitas de
 * fora para dentro, cada uma por dentro das anteriores: por isso nenhuma atravessa outra, nem em movimento.
 */
export function juntar(notas, semente) {
  const K = notas.length, rnd = (i) => { const x = Math.sin(i * 127.1 + semente * 311.7) * 43758.5453; return x - Math.floor(x); }, sino = (i) => (rnd(i) + rnd(i + .31) + rnd(i + .67) - 1.5) / 1.5;
  const dt = entre(4.6 / K, K > 52 ? .07 : .1, .42), altura = 5 * Math.min(1, Math.max(0, (K - 4) / 34)) ** .8;
  const folhas = notas.map((v, n) => {
    const [L, A] = MM[v].map((x) => x / 10), pe = K > 21 ? n % 7 === 4 : K > 7 && n % 6 === 3; // de vez em quando, uma mais em pé
    let torta = pe ? .34 + rnd(n) * .12 : sino(n) * .46; if (rnd(n + 5) < .5) torta = -torta;
    let maior = .55; while (Math.sin(maior) * L / 2 + Math.cos(maior) * A / 2 > 5.66) maior -= .01; torta = entre(torta, -maior, maior); // inclinada até onde cabe debaixo da tampa
    const vira = rnd(n + 44) < (pe ? .5 : .3) ? Math.PI : 0, fase = rnd(n + 70) * GIRO, rumo = -Math.PI / 2 - .3 + n * 2.39996 + sino(n + 33) * .7;
    const vincos = [0, 1, 2, 3, 4].map((q) => { const d = rnd(n * 7 + q + 200) * Math.PI; return [Math.cos(d), Math.sin(d), (rnd(n * 7 + q + 300) - .5) * 5, 1.3 + rnd(n * 7 + q + 400) * 1.7, .4 + rnd(n * 7 + q + 500) * .8]; }); vincos.forEach((q) => q.push(q[4]));
    return { v, L, A, fase, fase2: rnd(n + 90) * GIRO, vira, vincos, maior, verso: rnd(n + 81) < .4, t0: .85 + n * dt, dt, dentro: 2.4 - .003 * n, menor: 2.75 - .006 * n,
      torta, zq: .9 + A / 2 + altura * (n / Math.max(1, K - 1)) + sino(n + 20) * .9 + 1.1 * (1 - n / K), rumo, // onde ela quer ficar
      t: torta + .5 * Math.sin(fase), vt: 0, a: rumo + 1.1 * Math.sin(fase), va: 0, z: 99, vz: 0, arco: 2.4, amassa: .22, onda: 0, ondaJa: 0, abre: 0, ar: 0, pousou: false, g: null };
  });
  const coluna = new Int32Array(NA), T = new Float32Array(NA * NZ), G = new Float32Array(NA * NZ), G2 = new Float32Array(NA * NZ);
  const livre = new Float32Array(NA * NZ), cheio = new Float32Array(NA * NZ), D = new Float32Array(NA * NZ), Dv = new Float32Array(NA * NZ), perto = new Float32Array(NA * NZ);
  const meia = (c, t) => Math.abs(Math.sin(t)) * c.L / 2 + Math.abs(Math.cos(t)) * c.A / 2;
  const piso = (c, t) => .82 + meia(c, t) * .96, teto = (c, t) => Math.max(piso(c, t), 12.05 - meia(c, t));
  let agora = 0;
  /** O tranco da nota `k`, que acabou de bater, nas outras. */
  function tranco(k) {
    const c = folhas[k];
    for (let n = 0; n < k; n++) {
      const o = folhas[n], da = volta(o.a - c.a), dz = o.z - c.z, w = (.2 + .8 * Math.exp(-((da / 1.3) ** 2) - (dz / 5) ** 2)) * (.62 + .38 / (1 + .12 * (k - n))) * Math.min(1, .55 + c.dt * 1.5), lado = Math.sign(da || 1), r1 = rnd(n * 13 + k * 5 + 1), r2 = rnd(n * 17 + k * 3 + 2) - .5;
      o.va += lado * w * (3 + 4 * r1); o.vz -= w * (r1 < .3 ? -13 : 10 + 10 * r1); o.vt += w * 13 * r2;
      o.rumo += lado * w * (.05 + .16 * r1); o.zq -= w * (r1 < .3 ? -.45 : .22); o.torta = entre(o.torta + w * r2 * .55, -o.maior, o.maior); o.amassa = Math.min(1, o.amassa + w * .2);
      o.onda += w * (1.1 * r1 - .2); const q = o.vincos[(n + k) % o.vincos.length]; q[5] = .2 + 1.5 * rnd(n * 19 + k * 7 + 3); // a dobra muda de lugar e um vinco cresce ou se abre
    }
  }
  const aperto = (h) => { for (let k = 0; k < NA * NZ; k++) { Dv[k] += ((cheio[k] - D[k]) * 420 - Dv[k] * 22) * h; D[k] = Math.max(0, D[k] + Dv[k] * h); } }; // responde com um pequeno balanço
  function mexer(h) {
    agora += h;
    for (let k = 0; k < K; k++) {
      const c = folhas[k], s = (agora - c.t0) / CAI; if (s < 0) break;
      c.vt += ((c.torta - c.t) * 130 - c.vt * 11) * h; c.t += c.vt * h; if (c.pousou && Math.abs(c.t) > c.maior) { c.t = entre(c.t, -c.maior, c.maior); c.vt *= -.2; }
      c.va += ((c.rumo - c.a) * 110 - c.va * 11) * h; c.a += c.va * h;
      c.ondaJa += (c.onda - c.ondaJa) * .14; for (const q of c.vincos) q[4] += (q[5] - q[4]) * .16;
      const lo = piso(c, c.t), hi = teto(c, c.t);
      if (s < 1) { const fim = entre(c.zq, lo, hi); c.z = fim + (24 - fim) * (1 - s * s); } else {
        if (!c.pousou) { c.pousou = true; c.vz = -9; tranco(k); }
        c.vz += ((entre(c.zq, lo, hi) - c.z) * 150 - c.vz * 12) * h; c.z += c.vz * h; if (c.z < lo) { c.z = lo; c.vz = Math.abs(c.vz) * .25; } if (c.z > hi) { c.z = hi; c.vz = 0; }
      }
      c.abre = suave((agora - c.t0 - CAI + .1) / .5); c.ar = suave((c.z - 20.4) / 4) * entre((c.dt - .05) / .1, 0, 1);
    }
  }
  /** Refaz as folhas de fora para dentro. */
  function dobrar() {
    livre.fill(VIDRO); cheio.fill(0);
    for (let n = 0; n < K; n++) {
      const c = folhas[n]; if (agora < c.t0 + CAI - .12) break;
      const novo = !c.g, giro = c.t + c.vira, cg = Math.cos(giro), sg = Math.sin(giro), m = meia(c, c.t) + LARGO + .3, mu = Math.min(NA / 2 - 1, Math.ceil((Math.abs(cg) * c.L / 2 + Math.abs(sg) * c.A / 2 + LARGO + .3) / c.arco / GIRO * NA));
      const j0 = Math.max(0, Math.floor((c.z - m) / DZ)), j1 = Math.min(NZ - 1, Math.ceil((c.z + m) / DZ)), ic = Math.round(c.a / GIRO * NA), W = 2 * mu + 1, H = j1 - j0 + 1; if (H < 2) continue;
      if (novo) c.g = new Float32Array(NA * NZ).fill(c.menor);
      for (let i = 0; i < W; i++) coluna[i] = (((ic - mu + i) % NA) + NA) % NA;
      const g = c.g, V = c.vincos, nv = V.length, u0 = ((ic - mu) / NA * GIRO - c.a) * c.arco, du = GIRO / NA * c.arco, L2 = c.L / 2, A2 = c.A / 2, f1 = (c.fase + c.ondaJa) / GIRO, f2 = (c.fase2 - c.ondaJa * .8) / GIRO;
      for (let j = 0; j < H; j++) {
        const w = (j + j0) * DZ - c.z, linha = (j + j0) * NA;
        for (let i = 0; i < W; i++) {
          const k = linha + coluna[i], l = j * W + i, u = u0 + i * du, x = u * cg + w * sg, y = w * cg - u * sg, dx = Math.abs(x) - L2, dy = Math.abs(y) - A2;
          const d = dx <= 0 ? (dy <= 0 ? 0 : dy) : dy <= 0 ? dx : Math.sqrt(dx * dx + dy * dy); perto[l] = d;
          if (d > LARGO + .5) { T[l] = Math.max(c.menor, livre[k] - .012); G[l] = novo ? T[l] : g[k]; continue; }
          const esp = Math.min(1.45, 2.1 / (.55 + D[k])); let f = 0;
          for (let q = 0; q < nv; q++) { const v = V[q], e = (x * v[0] + y * v[1] + v[2]) / v[3], p = e - Math.floor(e); f += v[4] * (p < .5 ? p : 1 - p); }
          let a = u * .0795775 + w * .0716197 + f1; a -= Math.floor(a); a = a < .5 ? 16 * a * (.5 - a) : -16 * (a - .5) * (1 - a);
          let b = u * .1193662 - w * .1114085 + f2; b -= Math.floor(b); b = b < .5 ? 16 * b * (.5 - b) : -16 * (b - .5) * (1 - b);
          const t = livre[k] - Math.max(.012, esp * (.3 + .32 * (1 + a) * (1 + b)) + f * c.amassa * Math.min(.8, .12 + esp * 1.3));
          T[l] = t > c.menor ? t : c.menor; G[l] = novo ? T[l] : g[k];
        }
      }
      let P = G, Q = G2; 
      for (let q = novo ? 20 : 5; q > 0; q--) {
        for (let j = 0; j < H; j++) { const o = j * W, ci = j < H - 1 ? W : 0, ba = j ? W : 0;
          for (let i = 0; i < W; i++) { const l = o + i, p = P[l], r = ((i ? P[l - 1] : p) + (i < W - 1 ? P[l + 1] : p) + P[l + ci] + P[l - ba] + p) * .168 + T[l] * .16; Q[l] = r < T[l] ? r : T[l]; } }
        const x = P; P = Q; Q = x;
      }
      // onde ela está, o espaço livre encolhe; perto da beirada, aos poucos
      let soma = 0, conta = 0;
      for (let j = 0; j < H; j++) { const linha = (j + j0) * NA; for (let i = 0; i < W; i++) { const l = j * W + i, k = linha + coluna[i], d = perto[l]; g[k] = P[l]; if (d < LARGO) { const r = c.dentro + (P[l] - c.dentro) * c.abre, lim = d > BORDA ? r + (d - BORDA) * 1.6 : r; if (lim < livre[k]) livre[k] = lim; cheio[k] += c.abre * (1 - d / LARGO); if (!d) { soma += r; conta++; } } } }
      if (conta) c.arco += (soma / conta - c.arco) * (novo ? 1 : .55);
    }
  }
  function passo() { mexer(PASSO / 2); aperto(PASSO / 2); mexer(PASSO / 2); aperto(PASSO / 2); dobrar(); }
  const fim = K ? folhas[K - 1].t0 + CAI + 1.5 : 0;
  /** Vai direto ao fim: as folhas só são refeitas quando tudo já está quase no lugar. */
  const acabar = () => { while (agora < fim - 1) mexer(PASSO / 2); for (let q = 0; q < 30; q++) { mexer(PASSO / 2); aperto(PASSO / 2); mexer(PASSO / 2); aperto(PASSO / 2); dobrar(); } };
  return { folhas, fim, acabar, ate(t) { const mexeu = agora < fim; while (agora + PASSO <= Math.min(t, fim) + 1e-6) passo(); return mexeu; } };
}
export const raio = (c, a, z) => (c.g ? c.dentro + (ler(c.g, a, z) - c.dentro) * c.abre : c.dentro) + c.ar * 2.2;


const MX = 49, MY = 23, VN = MX * MY, LADOS = 36, VM = LADOS * 4 + 2;
/** As malhas das notas e das moedas. `gravado`: a queda das moedas, já calculada ({ raios, quadros }). */
export function malhas(comp, gravado, semente) {
  const cena = juntar(baralhar(comp.notas, semente), semente), camadas = cena.folhas, notas = camadas.map((c) => c.v);
  const livres = gravado.raios.map((r, i) => i).slice(0, comp.moedas.length); const moedas = [...comp.moedas].sort((a, b) => MOEDA[b][1] - MOEDA[a][1]).map((m) => { let b = 0; livres.forEach((i, k) => { if (gravado.raios[i] > gravado.raios[livres[b]]) b = k; }); return [m, livres.splice(b, 1)[0]]; });
  const K = notas.length, tot = K * VN + moedas.length * VM;
  const uv = new Float32Array(tot * 4), idx = [];
  for (let n = 0; n < K; n++) { const L = LINHA[notas[n]], b = n * VN; for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) { const k = (b + j * MX + i) * 4; uv[k] = camadas[n].verso ? 1 - i / (MX - 1) : i / (MX - 1); uv[k + 1] = j / (MY - 1); uv[k + 2] = L; uv[k + 3] = (n + 1) / 1000; if (i < MX - 1 && j < MY - 1) { const a = b + j * MX + i; idx.push(a, a + 1, a + MX, a + 1, a + MX + 1, a + MX); } } }
  moedas.forEach(([m, l], q) => { const b = K * VN + q * VM, T = MOEDA[m][0]; for (let i = 0; i < LADOS; i++) { const a = i / LADOS * 2 * Math.PI, i2 = (i + 1) % LADOS; for (let r = 0; r < 4; r++) { const k = (b + i * 4 + r) * 4, f = r === 0 || r === 3; uv[k] = .5 + .495 * Math.cos(a); uv[k + 1] = (r < 2 ? 0 : .5) + .25 - .2475 * Math.sin(a) * (r < 2 ? 1 : -1); uv[k + 2] = T; uv[k + 3] = f ? 2 : 3; } idx.push(b + LADOS * 4, b + i * 4, b + i2 * 4, b + LADOS * 4 + 1, b + i2 * 4 + 3, b + i * 4 + 3, b + i * 4 + 1, b + i * 4 + 2, b + i2 * 4 + 1, b + i2 * 4 + 1, b + i * 4 + 2, b + i2 * 4 + 2); } for (let t = 0; t < 2; t++) { const k = (b + LADOS * 4 + t) * 4; uv[k] = .5; uv[k + 1] = .25 + t * .5; uv[k + 2] = T; uv[k + 3] = 2; } });
  const G = 15, den = new Float32Array(G * G * 24);
  const gira = semente * 1.7, cg = Math.cos(gira), sg = Math.sin(gira);

  /** Escreve em `pos` (x, y, z) e `nor` (x, y, z e a claridade, em 16 bits) como tudo está no instante `t`. */
  function montar(t, pos, nor) {
    den.fill(0); if (t === Infinity) cena.acabar(); else cena.ate(t);
    for (let n = 0; n < K; n++) {
      const c = camadas[n], b = n * VN;
      if (c.z > 40) { pos.fill(-99, b * 3, (b + VN) * 3); nor.fill(0, b * 4, (b + VN) * 4); continue; }
      {
        const cg2 = Math.cos((c.t + c.vira)), sg2 = Math.sin((c.t + c.vira)), tomba = c.ar * .7 * Math.sin(c.fase * 3), ct = Math.cos(tomba), st = Math.sin(tomba);
        for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) {
          const X = (i / (MX - 1) - .5) * c.L, Y = (j / (MY - 1) - .5) * c.A, k = (b + j * MX + i) * 3;
          const u2 = X * cg2 - Y * sg2, w2 = X * sg2 + Y * cg2, z = c.z + w2, a = c.a + u2 / c.arco, rr = raio(c, a, z);
          const x = rr * Math.cos(a), y = rr * Math.sin(a);
          pos[k] = x; pos[k + 1] = y * ct - (z - c.z) * st; pos[k + 2] = c.z + y * st + (z - c.z) * ct;
        }
        for (let j = 0; j < MY; j++) for (let i = 0; i < MX; i++) { const at = (ii, jj) => (b + Math.max(0, Math.min(MY - 1, jj)) * MX + Math.max(0, Math.min(MX - 1, ii))) * 3; const l = at(i - 1, j), r2 = at(i + 1, j), q = at(i, j - 1), g = at(i, j + 1), k = (b + j * MX + i) * 4, sn = c.verso ? -1 : 1; const ax = pos[r2] - pos[l], ay = pos[r2 + 1] - pos[l + 1], az = pos[r2 + 2] - pos[l + 2], bx = pos[g] - pos[q], by = pos[g + 1] - pos[q + 1], bz = pos[g + 2] - pos[q + 2]; const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, e = sn * 32767 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nor[k] = nx * e; nor[k + 1] = ny * e; nor[k + 2] = nz * e; }
      }
      for (let k = b * 3; k < (b + VN) * 3; k += 3) { const z = Math.floor(pos[k + 2] / .8); if (z < 24 && z >= 0) { const X = Math.floor((pos[k] + 6) / .8), Y = Math.floor((pos[k + 1] + 6) / .8); if (X >= 0 && Y >= 0 && X < G && Y < G) den[(z * G + Y) * G + X] += .5; } }
    }
    const fm = Math.min(gravado.quadros.length - 1, t * 30);
    moedas.forEach(([m, l], q2) => { const A = gravado.quadros[Math.floor(fm)][l], [, R, H] = MOEDA[m], b = K * VN + q2 * VM; const [x, y, z, w] = A.slice(3); const rot = (v) => { const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
      const poe = (k, v, nn) => { const p = rot(v), n3 = rot(nn); const X = p[0] + A[0], Y = p[1] + A[1]; pos[k * 3] = X * cg - Y * sg; pos[k * 3 + 1] = X * sg + Y * cg; pos[k * 3 + 2] = p[2] + A[2]; nor[k * 4] = (n3[0] * cg - n3[1] * sg) * 32767; nor[k * 4 + 1] = (n3[0] * sg + n3[1] * cg) * 32767; nor[k * 4 + 2] = n3[2] * 32767; };
      for (let i = 0; i < LADOS; i++) { const a = i / LADOS * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); poe(b + i * 4, [R * c, R * s, H / 2], [0, 0, 1]); poe(b + i * 4 + 1, [R * c, R * s, H / 2], [c, s, 0]); poe(b + i * 4 + 2, [R * c, R * s, -H / 2], [c, s, 0]); poe(b + i * 4 + 3, [R * c, R * s, -H / 2], [0, 0, -1]); }
      poe(b + LADOS * 4, [0, 0, H / 2], [0, 0, 1]); poe(b + LADOS * 4 + 1, [0, 0, -H / 2], [0, 0, -1]); });
    // quanto de papel há em cima e na frente de cada ponto: o meio do monte fica mais escuro
    for (let k = 0; k < tot; k++) { const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2]; let s = 0; for (let c = 1; c <= 3; c++) { const X = Math.floor((x - .1 * c + 6) / .8), Y = Math.floor((y - .55 * c + 6) / .8), Zc = Math.floor((z + .75 * c) / .8); if (X >= 0 && Y >= 0 && Zc >= 0 && X < G && Y < G && Zc < 24) s += den[(Zc * G + Y) * G + X]; } nor[k * 4 + 3] = (.16 + .84 / (1 + s / 11)) * 32767; }
  }
  const fecha = K ? camadas[K - 1].t0 + CAI + .55 : comp.moedas.length ? 2 : .2; // quando a tampa começa a descer
  return { tot, uv, idx: new Uint32Array(idx), montar, fecha, fim: Math.max(cena.fim, comp.moedas.length ? gravado.quadros.length / 30 : 0), cena };
}
