// O pote com dinheiro de verdade: o vidro é uma foto (tools/gerar-potes.py), as notas e moedas são desenhadas
// por cima em 3D, na mesma câmera, e a tampa fecha no fim. A conta do movimento é feita em trabalho/pote-trabalho.js.
import { html } from './dom.js';
import { compor } from '../motor/pote-dinheiro.js';

const LADO = 840, ALTO = 1050, PASTA = '../assets/potes/', LEVA = 'd1'; // arte nova, leva nova: o aparelho guarda pelo nome
const COR = { essenciais: 'ambar', lazer: 'rubi', reserva: 'azul', independencia: 'verde' }, SEMENTE = { ambar: 5, rubi: 9, azul: 14, verde: 23 };
const TRAS = { ambar: [1, .5, .16], azul: [.3, .6, 1], verde: [.3, 1, .6], rubi: [1, .28, .28] };
const claro = () => document.documentElement.dataset.tema === 'claro';
const arquivo = (nome) => `${PASTA}${nome}-${LEVA}.webp`;

/** O pote cheio e fechado, para a miniatura em Mais. */
export const fotoDoPote = () => html`<img class="pote__foto" src="${arquivo(`capa${claro() ? '-claro' : ''}`)}" alt="" width="560" height="700" decoding="async" draggable="false">`;

const sub = (gl, t, s) => { const x = gl.createShader(t); gl.shaderSource(x, `#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n${s}`); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
const prog = (gl, v, f) => { const p = gl.createProgram(); gl.attachShader(p, sub(gl, gl.VERTEX_SHADER, v)); gl.attachShader(p, sub(gl, gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return r; };
const olhar = (e, c, u) => { const s = (a, b) => a.map((x, i) => x - b[i]), n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const f = n(s(c, e)), r = n(x(f, u)), v = x(r, f); return new Float32Array([r[0], v[0], -f[0], 0, r[1], v[1], -f[1], 0, r[2], v[2], -f[2], 0, -d(r, e), -d(v, e), d(f, e), 1]); };

const VERT = `layout(location=0) in vec3 p0; layout(location=1) in vec4 n0; layout(location=2) in vec4 uv; layout(location=3) in vec3 p1; layout(location=4) in vec4 n1;
uniform mat4 cam, luz; uniform float lupa, entre; out vec3 N, W; out vec4 U, S; out float A;
void main(){ bool novo=p0.x<-90.; vec3 p=novo?p1:mix(p0,p1,entre); vec4 n=novo?n1:mix(n0,n1,entre); W=p; N=n.xyz; U=uv; A=n.a; S=luz*vec4(p,1.); gl_Position=cam*vec4(p.x*lupa,p.yz,1.); }`;
const FRAG = `in vec3 N,W; in vec4 U,S; in float A; out vec4 cor;
uniform sampler2D notas, moedas, vazio; uniform sampler2DShadow sombra; uniform vec3 olho; uniform vec2 tela; uniform float claro; uniform vec3 tras;
float rnd(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// papel que já foi amassado: facetas pequenas, cada nota com as suas
vec3 faceta(vec2 q){ vec2 g=floor(q),f=fract(q); float a=9.,b=9.; vec2 id=vec2(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=o+vec2(rnd(g+o),rnd(g+o+7.3))-f;float d=dot(c,c);if(d<a){b=a;a=d;id=g+o;}else if(d<b)b=d;} return vec3(rnd(id+3.1)-.5,rnd(id+9.7)-.5,smoothstep(0.,.10,sqrt(b)-sqrt(a))); }
float luzDaqui(){ vec3 s=S.xyz/S.w*.5+.5; s.z-=.0035; float r=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) r+=texture(sombra,vec3(s.xy+vec2(x,y)*.0022,s.z)); return r/9.; }
void main(){
  vec3 n=normalize(N), v=normalize(olho-W); float frente=dot(n,v)>0.?1.:0.; if(frente<.5)n=-n;
  vec3 c; float metal=step(1.5,U.w);
  if(metal<.5){ float lin=U.z; vec2 t=U.xy; if(frente<.5)t.x=1.-t.x; vec2 a=vec2((t.x*.992+.004+(1.-frente))*.5,(lin+ (1.-t.y)*.99+.005)*292./2048.); c=texture(notas,a).rgb; c=pow(c,vec3(2.2));
    vec3 f=faceta(U.xy*vec2(9.,4.2)+lin*17.+floor(U.w*1000.)); vec3 tg=normalize(cross(n,vec3(.3,.2,.9))),bt=cross(n,tg); float dob=exp(-pow((U.x-.5)*70.,2.))*.5; n=normalize(n+tg*f.x*.27+bt*f.y*.27+tg*dob*1.5*sign(U.x-.5)); c*=mix(.96,1.,f.z)*(1.-.10*exp(-pow((U.x-.5)*260.,2.))); vec2 bd=min(U.xy,1.-U.xy)*vec2(14.,6.5); c=mix(c,vec3(.80,.78,.72),(1.-smoothstep(.0,.05,min(bd.x,bd.y)))*.55);
  } else { float e=U.w-2.; if(e>.5) c=U.z>4.5?vec3(.62,.47,.22):U.z>3.5?vec3(.55,.56,.57):U.z>1.5?vec3(.50,.38,.17):vec3(.52,.24,.13); else { vec4 m=texture(moedas,vec2((U.z+U.x)/6.,U.y)); if(m.a<.4)discard; c=pow(m.rgb,vec3(2.2))*1.15; vec2 q=vec2(1./960.,1./320.)*1.2; vec2 tt=vec2((U.z+U.x)/6.,U.y); vec3 K3=vec3(.33); float gx=dot(texture(moedas,tt+vec2(q.x,0)).rgb-texture(moedas,tt-vec2(q.x,0)).rgb,K3), gy=dot(texture(moedas,tt+vec2(0,q.y)).rgb-texture(moedas,tt-vec2(0,q.y)).rgb,K3); vec3 tg=normalize(cross(n,vec3(0.,1.,.01))),bt=cross(n,tg); n=normalize(n-tg*gx*1.1-bt*gy*1.1); } if(U.z>1.5&&U.z<3.5) c*=vec3(1.16,.93,.72); else if(U.z>3.5){ float pr=1.-smoothstep(.0,.10,max(c.r,c.g)-c.b); c=mix(c,c*1.7+.05,pr); } }
  vec3 L1=normalize(vec3(-.45,-.75,.85)), L2=normalize(vec3(.9,-.25,.35)), L3=normalize(vec3(0.,.9,.3));
  float s=luzDaqui(); float d1=max(0.,dot(n,L1))*mix(.12,1.,s), d2=max(0.,dot(n,L2));
  float ceu=.5+.5*n.z; float a=A;
  vec3 amb=mix(mix(vec3(.10,.105,.12),vec3(.30,.31,.34),ceu),mix(vec3(.26,.27,.30),vec3(.66,.67,.70),ceu),claro);
  vec3 lz=amb*a + vec3(1.,.965,.91)*d1*mix(1.25,1.0,claro)*mix(.55,1.,a) + mix(tras*.22,vec3(.16),claro)*d2*a;
  lz+=tras*max(0.,dot(-n,L3))*mix(.30,.10,claro)*a; // a luz de trás atravessa o papel
  vec3 h=normalize(L1+v); float esp=pow(max(0.,dot(n,h)),metal>.5?38.:22.)*(metal>.5?1.3:.07)*mix(.2,1.,s);
  vec3 r=c*lz; if(metal>.5){ vec3 rf=reflect(-v,n); float ar=smoothstep(-.1,.7,rf.z)*.7+smoothstep(.3,.8,-rf.x)*.5; r=c*(lz*.55+ar*mix(.55,.9,claro)*a); } r+=esp*mix(c,vec3(1),.4);
  r=r/(1.+.22*r); r=pow(r,vec3(1./2.2));
  // o vidro da frente por cima: o que brilha no pote vazio continua brilhando
  vec3 g=texture(vazio,gl_FragCoord.xy/tela).rgb; float lum=dot(g,vec3(.3,.6,.1));
  if(claro<.5) r=1.-(1.-r)*(1.-smoothstep(.34,1.,lum)*.85); else r=mix(r,r*smoothstep(.1,.8,lum),.42);
  cor=vec4(r,1.);
}`;


const guardadas = new Map();
const imagem = (nome, virar) => { const k = nome + (virar ? '|v' : ''); if (!guardadas.has(k)) { const p = new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = arquivo(nome); }); p.catch(() => guardadas.delete(k)); guardadas.set(k, p); } return guardadas.get(k); };

/** Um só desenhista para todos os potes: cada um usa a tela dele por um instante e copia o resultado. */
let oficina = null;
async function abrirOficina() {
  const tela = document.createElement('canvas'); tela.width = LADO; tela.height = ALTO;
  const gl = tela.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  tela.addEventListener('webglcontextlost', () => { oficina = null; });
  const [notas, moedas] = await Promise.all([imagem('notas'), imagem('moedas')]);
  const textura = (img, { mip, virar } = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!virar); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); } return t; };
  const tN = textura(notas, { mip: true }), tM = textura(moedas, { mip: true }), fotos = new Map();
  const foto = async (nome) => { if (!fotos.has(nome)) { const i = await imagem(nome); if (!fotos.has(nome)) fotos.set(nome, textura(i, { virar: true })); } return fotos.get(nome); };
  const SM = 1024, tS = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SM, SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tS, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const pr = prog(gl, VERT, FRAG), ps = prog(gl, 'layout(location=0) in vec3 p0; layout(location=3) in vec3 p1; uniform mat4 luz; uniform float entre; void main(){gl_Position=luz*vec4(p0.x<-90.?p1:mix(p0,p1,entre),1.);}', 'void main(){}');
  const pf = prog(gl, 'out vec2 u; void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,.9999,1.);}', 'in vec2 u; out vec4 c; uniform sampler2D vazio; void main(){c=vec4(texture(vazio,u).rgb,1.);}');
  // a tampa desce, encaixa e assenta; os brilhos do vidro passam por cima da parte de dentro
  const pt = prog(gl, 'out vec2 u; void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,-.999,1.);}', `in vec2 u; out vec4 c; uniform sampler2D tampa, vazio; uniform float alto, claro; void main(){
    vec4 t=texture(tampa,vec2(u.x,u.y-alto)); if(u.y-alto>1.||u.y-alto<0.||t.a<.004)discard; vec3 r=t.rgb/max(t.a,.001), g=texture(vazio,u).rgb; float l=dot(g,vec3(.3,.6,.1));
    if(u.y<.7955){ if(claro<.5) r=1.-(1.-r)*(1.-smoothstep(.34,1.,l)*.85); else r=mix(r,g,.18); } c=vec4(r,t.a); }`);
  const solo = gl.createVertexArray();
  const E = 6, Z = .24 * E, olho = [0, -10.4 * E, 2.35 * E - Z], f = 92 / 18, asp = LADO / ALTO, p0 = 20, p1 = 120;
  const proj = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (p1 + p0) / (p0 - p1), -1, 0, 0, 2 * p1 * p0 / (p0 - p1), 0]);
  const cam = mul(proj, olhar(olho, [0, 0, 1.17 * E - Z], [0, 0, 1]));
  const dl = [-.45, -.75, .85].map((x) => x * 30), orto = new Float32Array([1 / 12, 0, 0, 0, 0, 1 / 12, 0, 0, 0, 0, -1 / 40, 0, 0, 0, 0, 1]); const luz = mul(orto, olhar([dl[0], dl[1], dl[2] + 6], [0, 0, 6], [0, 0, 1]));
  const u = (p, n) => gl.getUniformLocation(p, n);

  /** As malhas de um pote na placa de vídeo, com dois quadros seguidos para o movimento sair liso. */
  function malha({ uv, idx, tot }) {
    const novo = (tipo, dado) => { const b = gl.createBuffer(); gl.bindBuffer(tipo, b); gl.bufferData(tipo, dado, typeof dado === 'number' ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; };
    const pares = [0, 1].map(() => [novo(gl.ARRAY_BUFFER, tot * 12), novo(gl.ARRAY_BUFFER, tot * 8)]), bu = novo(gl.ARRAY_BUFFER, uv);
    gl.bindVertexArray(null); const bi = novo(gl.ELEMENT_ARRAY_BUFFER, idx);
    const liga = (b, l, n, t) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, t === gl.SHORT, 0, 0); };
    const vaos = [0, 1].map((v) => { const x = gl.createVertexArray(); gl.bindVertexArray(x); liga(pares[v][0], 0, 3, gl.FLOAT); liga(pares[v][1], 1, 4, gl.SHORT); liga(bu, 2, 4, gl.FLOAT); liga(pares[1 - v][0], 3, 3, gl.FLOAT); liga(pares[1 - v][1], 4, 4, gl.SHORT); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); return x; });
    gl.bindVertexArray(null); let velho = 1;
    return { n: idx.length, vao: () => vaos[velho], por(pos, nor) { const [p, n] = pares[velho]; velho = 1 - velho; gl.bindBuffer(gl.ARRAY_BUFFER, p); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos); gl.bindBuffer(gl.ARRAY_BUFFER, n); gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor); }, largar() { vaos.forEach((v) => gl.deleteVertexArray(v)); [...pares.flat(), bu, bi].forEach((b) => gl.deleteBuffer(b)); } };
  }
  /** Desenha um instante: `m` a malha (ou nada), `k` de 0 a 1 entre os dois quadros, `alto` quanto a tampa está acima do lugar. */
  function desenhar(m, { k, alto, vazio, tampa, tras, claro: c }) {
    if (m) {
      gl.bindVertexArray(m.vao()); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(3, 6);
      gl.useProgram(ps); gl.uniformMatrix4fv(u(ps, 'luz'), false, luz); gl.uniform1f(u(ps, 'entre'), k); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, LADO, ALTO); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    [tN, tM, vazio, tS, tampa].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.useProgram(pf); gl.uniform1i(u(pf, 'vazio'), 2); gl.bindVertexArray(solo); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    if (m) {
      gl.useProgram(pr); gl.bindVertexArray(m.vao()); gl.uniformMatrix4fv(u(pr, 'cam'), false, cam); gl.uniformMatrix4fv(u(pr, 'luz'), false, luz); gl.uniform1f(u(pr, 'lupa'), 1.06); gl.uniform1f(u(pr, 'entre'), k); gl.uniform3fv(u(pr, 'olho'), olho); gl.uniform2f(u(pr, 'tela'), LADO, ALTO); gl.uniform1f(u(pr, 'claro'), c ? 1 : 0); gl.uniform3fv(u(pr, 'tras'), tras);
      [['notas', 0], ['moedas', 1], ['vazio', 2], ['sombra', 3]].forEach(([n, i]) => gl.uniform1i(u(pr, n), i)); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
    }
    if (alto < 1) { gl.useProgram(pt); gl.bindVertexArray(solo); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); gl.uniform1i(u(pt, 'tampa'), 4); gl.uniform1i(u(pt, 'vazio'), 2); gl.uniform1f(u(pt, 'alto'), alto); gl.uniform1f(u(pt, 'claro'), c ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
    gl.bindVertexArray(null);
  }
  return { tela, malha, desenhar, foto };
}
const naOficina = () => { oficina ||= abrirOficina().catch((e) => { console.error('Vard: pote', e); oficina = null; return null; }); return oficina; };

/** Quanto a tampa está acima do lugar, em partes da altura da tela, `t` segundos depois de começar a descer. */
const altoDaTampa = (t) => { const s = t / .62; if (s < 0) return 9; if (s < 1) return .34 * (1 - s) ** 2 * (1 + 1.2 * s); const d = t - .62; return .005 * Math.exp(-9 * d) * Math.abs(Math.sin(d * 16)); };

/** Liga o dinheiro num <canvas>. `encher()` faz cair de novo; `encher(true)` mostra já cheio e fechado. */
export function poteVivo(tela, id, reais) {
  const ctx = tela.getContext('2d'), cor = COR[id], comp = compor(reais);
  let parar = () => {}, vez = 0;
  const sobrenome = () => `${cor}${claro() ? '-claro' : ''}`;
  const encher = async (direto = matchMedia('(prefers-reduced-motion: reduce)').matches) => {
    const minha = ++vez; parar();
    const nome = sobrenome(), noClaro = claro(), o = await naOficina();
    const valho = () => minha === vez && tela.isConnected;
    if (!o) { // sem 3D neste aparelho: o pote vazio, e o valor fica escrito embaixo
      const i = await imagem(`vazio-${nome}`).catch(() => null); if (i && valho()) ctx.drawImage(i, 0, 0, tela.width, tela.height); return;
    }
    const fotos = await Promise.all([o.foto(`vazio-${nome}`), o.foto(`tampa-${nome}`)]).catch(() => null);
    if (!fotos || !valho()) return;
    const cena = { vazio: fotos[0], tampa: fotos[1], tras: TRAS[cor], claro: noClaro };
    const pintar = (m, k, alto) => { o.desenhar(m, { ...cena, k, alto }); ctx.drawImage(o.tela, 0, 0, tela.width, tela.height); };
    const nada = !comp.notas.length && !comp.moedas.length;
    if (!direto) pintar(null, 0, 9);
    const operario = nada ? null : new Worker('js/trabalho/pote-trabalho.js', { type: 'module' });
    let m = null, fecha = .2, total = 0, postos = 0, pedido = 0, antes = 0, t = 0; const fila = [];
    parar = () => { cancelAnimationFrame(pedido); operario?.terminate(); m?.largar(); m = null; parar = () => {}; };
    const por = () => { const q = fila.shift(); m.por(q.pos, q.nor); postos++; operario.postMessage({ tipo: 'volta', pos: q.pos, nor: q.nor }, [q.pos.buffer, q.nor.buffer]); };
    const passo = (agora) => {
      if (!valho()) { if (minha === vez) parar(); return; }
      pedido = requestAnimationFrame(passo);
      const dt = Math.min(.1, antes ? (agora - antes) / 1000 : 0); antes = agora;
      if (!nada) {
        if (!m) return;
        while (postos < Math.min(total, 2) && fila.length) por();
        if (postos < Math.min(total, 2)) return;
        let novo = t + dt;
        while (postos < total && novo * 30 > postos - 1 && fila.length) por();
        if (postos < total && novo * 30 > postos - 1) novo = t; // a conta ainda não chegou aqui: espera, sem pular
        t = novo;
      } else t += dt;
      pintar(m, nada ? 0 : Math.max(0, Math.min(1, t * 30 - (postos - 2))), altoDaTampa(t - fecha));
      if (t > fecha + 1.3 && postos >= total) parar();
    };
    if (direto && nada) { pintar(null, 0, 0); return; }
    if (operario) {
      operario.onerror = (e) => { console.error('Vard: pote', e.message); if (minha === vez) parar(); };
      operario.onmessage = ({ data }) => {
        if (minha !== vez) return;
        if (data.tipo === 'malhas') { m = o.malha(data); fecha = data.fecha; total = data.quadros; } else if (data.tipo === 'erro') { console.error('Vard: pote', data.motivo); parar(); } else if (direto) { m.por(data.pos, data.nor); m.por(data.pos, data.nor); if (valho()) pintar(m, 1, 0); parar(); } else fila.push(data);
      };
      operario.postMessage({ tipo: 'comecar', comp, semente: SEMENTE[cor], moedas: new URL(`${PASTA}queda-${LEVA}.json`, document.baseURI).href, direto });
    }
    if (!direto) pedido = requestAnimationFrame(passo);
  };
  return { encher, fora: comp.fora };
}
