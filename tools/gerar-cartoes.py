# Gera a arte vetorial de cada cartão (assets/cartoes/arte/*.svg).
# Uso: python3 tools/gerar-cartoes.py . <node_modules com simple-icons, payment-icons, logos-bancos-br e bra.vb (caixa do símbolo do Bradesco)> <imagem do Santander Free>
# Depende de fontTools, numpy, opencv e das fontes em FD.
import sys, re, os, random, math
import numpy as np, cv2
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

REPO, NPM, FREE = sys.argv[1:4]
OUT = f'{REPO}/assets/cartoes/arte'
os.makedirs(OUT, exist_ok=True)
FD = '/mnt/skills/examples/canvas-design/canvas-fonts/'
FONTES = {k: TTFont(FD + v) for k, v in {'r': 'Outfit-Regular.ttf', 'b': 'Outfit-Bold.ttf', 's': 'InstrumentSans-Bold.ttf',
          'sr': 'InstrumentSans-Regular.ttf', 'wi': 'WorkSans-Italic.ttf', 'serif': 'CrimsonPro-Regular.ttf'}.items()}
f2 = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')

def T(s, x, y, size, fonte='r', fill='#fff', tr=0, anchor='start', larg=None, extra=''):
    """Texto virado em curvas: não depende de fonte no aparelho e nunca borra."""
    f = FONTES[fonte]; gs = f.getGlyphSet(); cmap = f.getBestCmap(); k = size / f['head'].unitsPerEm
    nomes = [cmap.get(ord(c), '.notdef') for c in s]
    adv = [gs[n].width * k + tr for n in nomes]
    w = sum(adv) - tr
    sx = larg / w if larg else 1
    x -= {'start': 0, 'middle': w * sx / 2, 'end': w * sx}[anchor]
    partes, px = [], 0
    for n, a in zip(nomes, adv):
        p = SVGPathPen(gs); gs[n].draw(p); d = p.getCommands()
        if d: partes.append(f'<path transform="translate({f2(x + px * sx)} {f2(y)}) scale({k * sx:.5f} {-k:.5f})" d="{d}"/>')
        px += a
    return f'<g fill="{fill}" {extra}>{"".join(partes)}</g>'

def grad(i, cores, x1=0, y1=0, x2=1, y2=1, user=False):
    u = ' gradientUnits="userSpaceOnUse"' if user else ''
    st = ''.join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a[0]}"' if a else '') + '/>' for o, c, *a in cores)
    return f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"{u}>{st}</linearGradient>'

def radial(i, cores, cx, cy, r, sy=1):
    st = ''.join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a[0]}"' if a else '') + '/>' for o, c, *a in cores)
    return f'<radialGradient id="{i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="{r}" gradientTransform="translate({cx} {cy}) scale(1 {sy})">{st}</radialGradient>'

METAL_PRATA = [(0, '#f4f4f2'), (.35, '#c4c6c8'), (.55, '#eceded'), (.8, '#aeb1b4'), (1, '#dcdee0')]
METAL_OURO = [(0, '#e6c983'), (.35, '#a97c34'), (.55, '#e9d193'), (.8, '#8f6426'), (1, '#c9a356')]

def chip(x, y, w, h, metal='prata', estilo='pads', vertical=False, rosa=False):
    """O chip padrão do app, o mesmo em todos os cartões (igual ao de cartao-visual.js)."""
    cx, cy = x + w / 2, y + h / 2
    W = 61.2 if vertical else 55.6
    k = W / (30 if vertical else 40)
    x, y = cx - 30 * k / 2 if vertical else cx - 20 * k, cy - 40 * k / 2 if vertical else cy - 15 * k
    a, b = ('#e9e9e6', '#a7a8a6') if metal == 'prata' else ('#f4dd95', '#c9a24c')
    i = f'chip-{metal}'
    giro = ' transform="translate(30 0) rotate(90)"' if vertical else ''
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({k:.4f})"><defs>{grad(i, [(0, a), (.6, b), (1, a)])}</defs><g{giro}>'
            f'<rect width="40" height="30" rx="5" fill="url(#{i})"/><path d="M0 10h11l3 3v4l-3 3H0M40 10H29l-3 3v4l3 3h11M14 0l6 7 6-7M14 30l6-7 6 7M20 7v16" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".8"/></g></g>')

def onda(x, y, h, cor='#fff', op=1):
    """Pagamento por aproximação: quatro arcos; (x, y) é o centro do conjunto, h a altura do maior."""
    R = h / 1.3; arcos = []
    for j, q in enumerate((.3, .53, .77, 1)):
        r = R * q; a = math.radians(40)
        cx = x - R * .62
        arcos.append(f'M{f2(cx + r*math.cos(a))} {f2(y - r*math.sin(a))}A{f2(r)} {f2(r)} 0 0 1 {f2(cx + r*math.cos(a))} {f2(y + r*math.sin(a))}')
    return f'<path d="{"".join(arcos)}" fill="none" stroke="{cor}" stroke-opacity="{op}" stroke-width="{f2(h*.095)}" stroke-linecap="round"/>'

def master(cx, cy, r, modo='cor', palavra=True, cor_palavra='#fff'):
    """O símbolo da Mastercard, sempre igual: colorido ou prata, com o nome embaixo.
    O tamanho é o mesmo em todos os cartões deitados (25) e em pé (34)."""
    r = 25 if RAIO[0] == 'deitado' else 34
    d = r * .63; a, b = f2(cx - d), f2(cx + d)
    yi = math.sqrt(r*r - d*d)
    lente = f'M{f2(cx)} {f2(cy-yi)}A{r} {r} 0 0 1 {f2(cx)} {f2(cy+yi)}A{r} {r} 0 0 1 {f2(cx)} {f2(cy-yi)}Z'
    i = f'mc{int(cx)}{int(cy)}'
    if modo == 'cor':
        s = f'<circle cx="{a}" cy="{cy}" r="{r}" fill="#eb001b"/><circle cx="{b}" cy="{cy}" r="{r}" fill="#f79e1b"/><path d="{lente}" fill="#ff5f00"/>'
    else:
        s = (f'<defs>{grad(i+"a", [(0, "#97999c"), (1, "#55575a")])}{grad(i+"b", [(0, "#e2e3e5"), (1, "#a4a6a9")])}</defs>'
             f'<circle cx="{a}" cy="{cy}" r="{r}" fill="url(#{i}a)"/><circle cx="{b}" cy="{cy}" r="{r}" fill="url(#{i}b)"/>'
             f'<path d="{lente}" fill="#bbbdc0"/>'
             f'<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="{f2(r*.035)}"><circle cx="{a}" cy="{cy}" r="{r}"/><circle cx="{b}" cy="{cy}" r="{r}"/></g>')
    return s + T('mastercard', cx, cy + r * 1.58, r * .74, 'r', cor_palavra, 0, 'middle', larg=r * 3)

RAIO = ['deitado']

VISA_D = re.search(r'class="cc-visa"[^>]*><path d="([^"]+)"', open(f'{REPO}/app/js/ui/cartao-visual.js').read()).group(1)
def visa(x, y, w, fill='#fff', nivel=None, nivel_fonte='r', nx=None):
    """(x, y): canto de cima à esquerda da palavra VISA."""
    h = w * 7.6 / 24
    s = f'<svg x="{x}" y="{f2(y)}" width="{w}" height="{f2(h)}" viewBox="0 8.2 24 7.6" overflow="visible"><path fill="{fill}" d="{VISA_D}"/></svg>'
    if nivel: s += T(nivel, x + w, y + h + w * .19, w * .185, nivel_fonte, fill, 0, 'end')
    return s

def arquivo(caminho):
    s = open(caminho).read()
    s = re.sub(r'<\?xml.*?\?>|<!--.*?-->|<desc>.*?</desc>|<title>.*?</title>', '', s, flags=re.S)
    vb = re.search(r'viewBox="([^"]+)"', s).group(1)
    miolo = s[s.index('>', s.index('<svg')) + 1:s.rindex('</svg>')]
    return vb, miolo

def logo(vbm, x, y, w, h, fill=None):
    vb, miolo = vbm
    if fill: miolo = re.sub(r'fill="(?!none)[^"]*"', f'fill="{fill}"', miolo)
    cor = f' fill="{fill}"' if fill else ''
    return f'<svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="{vb}" preserveAspectRatio="xMidYMid meet" overflow="visible"{cor}>{miolo}</svg>'

SI = f'{NPM}/simple-icons/package/icons/'
def si(nome, x, y, w, h, fill):
    vb, m = arquivo(SI + nome + '.svg')
    return logo((vb, m), x, y, w, h, fill) if 'fill=' in m else f'<svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="{vb}" fill="{fill}">{m}</svg>'

A = f'{REPO}/assets/cartoes/'
ITAU = arquivo(A + 'itau.svg'); INTER = arquivo(A + 'inter.svg'); REVOLUT = arquivo(A + 'revolut.svg')
CHAMA_D = re.findall(r'<path d="([^"]+)"', open(f'{NPM}/logos-bancos-br/package/logos/svg/90400888.svg').read())
CHAMA_T = open(f'{NPM}/logos-bancos-br/package/logos/svg/90400888.svg').read()
def chama(x, y, w, fill):
    g = CHAMA_T[CHAMA_T.index('<g id="santander_chama"'):CHAMA_T.index('</g>', CHAMA_T.index('<g id="santander_chama"'))]
    g = g[g.index('>') + 1:]
    return f'<svg x="{x}" y="{y}" width="{w}" height="{f2(w*.96)}" viewBox="0 0 332 317" fill="{fill}">{g}</svg>'
def santander(x, y, w, cor='#fff'):
    """Chama e nome, como no alto dos cartões."""
    a = w * .19
    return chama(x, y, a, cor) + T('Santander', x + a * 1.12, y + a * .82, a * .98, 's', cor, 0, larg=w - a * 1.12)

BRA_T = open(f'{REPO}/tools/bradesco-simbolo.svg').read()
BRA_P = re.findall(r'<path d="([^"]+)"', BRA_T)
BRA_VB = open(f'{NPM}/bra.vb').read()
def bradesco_simbolo(x, y, w, fill):
    return f'<svg x="{x}" y="{y}" width="{w}" height="{w}" viewBox="{BRA_VB}" fill="{fill}">' + ''.join(f'<path d="{d}"/>' for d in BRA_P) + '</svg>'
def bradesco(x, y, w, cor='#fff'):
    a = w * .215
    return bradesco_simbolo(x, y - a * .12, a, cor) + T('bradesco', x + a * 1.12, y + a * .8, a * .98, 's', cor, 0, larg=w - a * 1.1)

def itau(x, y, w, fundo, letra='#fff'):
    vb, m = ITAU
    cores = re.findall(r'fill="([^"]+)"', m)
    m = m.replace(f'fill="{cores[0]}"', f'fill="{fundo}"', 1)
    for c in set(cores[1:]): m = m.replace(f'fill="{c}"', f'fill="{letra}"')
    return f'<svg x="{x}" y="{y}" width="{w}" height="{w}" viewBox="{vb}">{m}</svg>'

ELO_T = open(f'{NPM}/payment-icons/package/svg/flat/elo.svg').read()
def elo(x, y, w, fill='#fff'):
    i = ELO_T.index('<g id="Group"'); g = ELO_T[ELO_T.index('>', i) + 1:ELO_T.index('</g>', i)]
    return f'<svg x="{x}" y="{y}" width="{w}" height="{f2(w*.506)}" viewBox="342 147 352 178" fill="{fill}"><g transform="translate(342 148)">{g}</g></svg>'

def caixa_x(x, y, w, c1='#fff', c2='#9a9b9e'):
    vb, m = arquivo(A + 'caixa-x.svg')
    m = m.replace('#fff', c1).replace('#f7931e', c2)
    return f'<svg x="{x}" y="{y}" width="{w}" height="{f2(w*656/940)}" viewBox="{vb}">{m}</svg>'

def diners(x, y, w, cor):
    """Emblema e nome do Diners Club."""
    d = w * .3
    cx, cy, r = x + d / 2, y + d / 2, d / 2
    return (f'<circle cx="{cx}" cy="{cy}" r="{f2(r*.9)}" fill="none" stroke="{cor}" stroke-width="{f2(r*.19)}"/>'
            f'<path fill="{cor}" d="M{f2(cx-r*.1)} {f2(cy-r*.6)}A{f2(r*.6)} {f2(r*.6)} 0 0 0 {f2(cx-r*.1)} {f2(cy+r*.6)}ZM{f2(cx+r*.1)} {f2(cy-r*.6)}A{f2(r*.6)} {f2(r*.6)} 0 0 1 {f2(cx+r*.1)} {f2(cy+r*.6)}Z"/>'
            + T('Diners Club', x + d * 1.13, y + d * .5, d * .55, 'serif', cor, 0, larg=w - d * 1.15)
            + T('INTERNATIONAL®', x + d * 1.13, y + d * .86, d * .3, 'serif', cor, 0, larg=w - d * 1.15))

def fundo(W, H, cor, defs='', extra=''):
    return f'<rect width="{W}" height="{H}" fill="{cor}"/>'

def salva(nome, W, H, corpo, defs=''):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W*2}" height="{H*2}" viewBox="0 0 {W} {H}" text-rendering="geometricPrecision" shape-rendering="geometricPrecision"><defs>{defs}</defs>{corpo}</svg>'
    open(f'{OUT}/{nome}.svg', 'w').write(s)

def R(fill, W=428, H=270, extra=''):
    return f'<rect width="{W}" height="{H}" fill="{fill}" {extra}/>'

def riscos(n, W, H, cor, op, seed=1, ang=0):
    """Escovado do metal: fios finíssimos, cada um com sua força."""
    r = random.Random(seed); s = []
    for i in range(n):
        y = r.uniform(-20, H + 20); x = r.uniform(-60, W); l = r.uniform(40, 220)
        s.append(f'<path d="M{f2(x)} {f2(y)}h{f2(l)}" stroke-opacity="{op*r.uniform(.3,1):.3f}"/>')
    return f'<g stroke="{cor}" stroke-width=".6" transform="rotate({ang} {W/2} {H/2})">{"".join(s)}</g>'

# ---------------- Santander ----------------
def sx():
    c = R('#e8333a') + '<path fill="#1b1a1c" d="M140 0H291L215 68ZM428 176V270H283Z"/>'
    c += onda(36, 30, 30).replace('<path', '<path transform="rotate(-90 36 30)"') + chip(45, 92, 58, 43, 'champanhe', 'oval')
    c += chama(22, 208, 34, '#fff').replace('<svg', '<svg transform="rotate(-90 39 224)"')
    c += f'<g transform="rotate(-90 203 138)">{T("S", 138, 170, 112, "b", "#f4eeee", larg=62)}{T("X", 204, 170, 112, "b", "#1b1a1c", larg=68)}</g>'
    c += f'<g transform="rotate(-90 388 62)">{visa(340, 36, 96)}{T("Platinum", 436, 84, 16, "r", "#fff", 0, "end")}</g>'
    salva('santander-sx', 428, 270, c)

def premium(nome, texto, base, veio, logo_cor, bandeira, chip_metal='champanhe', chip_estilo='oval', seta=False):
    d = grad('f', [(0, base[0]), (1, base[1])], 0, 0, 1, 1)
    c = R('url(#f)') + (riscos(900, 428, 270, '#fff', veio, 3) if veio else '')
    c += santander(32, 32, 142, logo_cor) + chip(47, 93, 56, 43, chip_metal, chip_estilo)
    c += onda(385, 118 if nome != 'santander-unique' else 115, 34, logo_cor)
    c += T(texto, 214, 123, 15, 'b', logo_cor, 7.4, 'middle')
    c += bandeira
    if seta: c += '<path fill="#fff" d="M38 219l10 6.5-10 6.5z"/>'
    salva(nome, 428, 270, c, d)

def aadvantage():
    d = (grad('f', [(0, '#1b1a1c'), (1, '#0b0b0c')]) + radial('g', [(0, '#000', 0), (.8, '#000', 0), (.83, '#8c877f', .6), (1, '#8c877f', 0)], 40, 330, 370)
         + grad('r', [(0, '#fff', 0), (1, '#fff', .35)], 0, 0, 1, 0))
    c = R('url(#f)') + R('url(#g)') + '<circle cx="40" cy="330" r="272" fill="#0d0d0e"/>'
    c += '<path d="M0 118C60 122 100 128 214 130L214 131C100 135 50 142 0 160Z" fill="url(#r)" opacity=".55"/>'
    c += si('americanairlines', 168, 25, 48, 42, '#fff')
    c += T('American Airlines', 160, 37, 12, 'r', '#fff', 0, 'end') + T('AAdvantage', 169, 57, 27, 'r', '#fff', 0, 'end', larg=142)
    c += santander(298, 40, 112) + chip(48, 93, 59, 43, 'prata', 'pads')
    c += '<path fill="#fff" d="M232 130c0 1.6-2 2.4-4 2.4h-6l-7 10h-3.6l3.4-10h-5.6l-2.6 3.4h-2.4l1.5-5.8-1.5-5.8h2.4l2.6 3.4h5.6l-3.4-10h3.6l7 10h6c2 0 4 .8 4 2.4z"/>'
    c += onda(385, 108, 34) + master(366, 207, 25, 'cinza')
    salva('santander-aadvantage', 428, 270, c, d)

def smiles():
    c = R('#1c1b1d')
    c += '<g fill="none" stroke="#c9c9cb" stroke-width="1.7" stroke-linecap="round"><path d="M107 0C128 36 172 62 186 78C176 92 182 112 198 130C214 150 190 170 196 196C202 228 206 254 206 250C200 250 192 232 196 210C200 190 222 184 252 172C276 162 282 146 276 134C268 112 240 92 212 86C188 80 190 68 176 60C160 52 142 40 148 28C160 14 200 22 228 10C240 4 244 2 246 0"/><path d="M428 4C400 6 362 22 344 36C330 50 334 66 352 74C372 84 340 96 352 108C366 120 382 92 392 106C402 122 396 156 402 176C408 196 422 204 428 204"/><path d="M428 14C398 18 368 34 372 52C378 66 408 60 428 78"/></g>'
    c += '<g fill="none" stroke="#fff" stroke-width="1.4"><rect x="20" y="25" width="95" height="46" rx="23"/><circle cx="43" cy="48" r="23"/></g>'
    c += T('GOL', 43, 54, 17, 'b', '#fff', 0, 'middle') + T('Smiles', 90, 52, 15, 'r', '#fff', 0, 'middle') + '<path d="M72 56q18 10 36 0" fill="none" stroke="#fff" stroke-width="1.5"/>'
    c += chip(46, 94, 55, 43) + onda(128, 116, 32)
    c += visa(316, 208, 97, 'url(#p)', 'Infinite')
    salva('santander-smilesinfinite', 428, 270, c, grad('p', METAL_PRATA, 0, 0, 0, 1))

def santander_free():
    W, H = 360, 570
    im = cv2.imread(FREE); im = cv2.resize(im, (W * 3, H * 3), interpolation=cv2.INTER_CUBIC)
    im = cv2.bilateralFilter(im, 9, 40, 7)
    b, g, r = [im[:, :, i].astype(int) for i in range(3)]
    area = np.zeros(r.shape, np.uint8); area[150 * 3:, :] = 1
    camadas = [('#e81e2c', (r > 130) & (r - g > 60) & (b < 120)), ('#f0217a', (r > 150) & (r - g > 70) & (b >= 110) & (b < 225)),
               ('#2fb6ea', (b > 140) & (b - r > 40)), ('#c21a4a', (r > 75) & (r <= 140) & (r - g > 40))]
    c = R('#1b1a1b', W, H)
    for cor, m in camadas[::-1]:
        m = (m.astype(np.uint8) & area) * 255
        m = (cv2.GaussianBlur(m, (0, 0), 1.6) > 110).astype(np.uint8)
        cs, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        d = ''
        for k in cs:
            if cv2.contourArea(k) < 30: continue
            p = cv2.approxPolyDP(k, 1.4, True)[:, 0] / 3
            d += 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p) + 'Z'
        c += f'<path fill="{cor}" fill-rule="evenodd" d="{d}"/>'
    c += chama(32, 34, 57, '#ea1d25') + chip(186, 63, 52, 71, 'prata', 'pads', True) + onda(281, 98, 48)
    salva('santander-free', W, H, c)

# ---------------- Bradesco ----------------
def bra_infinite():
    d = grad('f', [(0, '#1b2230'), (.55, '#101622'), (1, '#1d2636')]) + grad('t', METAL_PRATA, 0, 0, 0, 1)
    c = R('url(#f)') + '<g fill="#06090f" opacity=".85"><path d="M214 0L232 0L221 92Z"/><path d="M428 33L428 50L300 120Z"/><path d="M208 213L374 143L372 148Z"/></g>'
    c += bradesco(20, 25, 141, '#7f93bd') + chip(48, 93, 56, 43, 'prata', 'oval') + onda(130, 113, 34, '#a9bbe0')
    c += visa(323, 208, 93, '#8fa0c6', 'Infinite')
    salva('bradesco-infinite', 428, 270, c, d)

def bra_black():
    c = R('#060607') + '<g fill="none" stroke="#fff" stroke-width=".9"><path stroke-opacity=".38" d="M50 219C170 250 270 120 428 73"/><path stroke-opacity=".3" d="M95 236C130 120 250 70 386 80"/><path stroke-opacity=".14" d="M300 0C330 80 350 170 428 214"/></g>'
    c += bradesco(18, 20, 148) + T('black', 406, 39, 18, 'r', '#fff', .6, 'end') + chip(48, 100, 52, 41) + onda(128, 119, 34)
    c += master(366, 207, 25, 'cinza')
    salva('bradesco-black', 428, 270, c)

def bra_aeternum():
    c = R('#030304') + bradesco(20, 22, 152, '#8b8d90') + onda(390, 39, 34, '#c9cacc') + chip(46, 94, 54, 40, 'prata', 'oval')
    r = random.Random(7); linhas = ''
    for i in range(15):
        y = 88 + i * 4.6; pts = [(x, y + 6 * math.sin(x / 9 + i * .55) + 3.5 * math.sin(x / 4.3 - i * .8)) for x in range(176, 247, 3)]
        linhas += 'M' + 'L'.join(f'{a} {b:.1f}' for a, b in pts)
    c += f'<clipPath id="q"><rect x="178" y="85" width="66" height="66"/></clipPath><path clip-path="url(#q)" d="{linhas}" fill="none" stroke="#9a9ca0" stroke-width="1.1"/>'
    c += T('ÆTERNUM', 213, 179, 19, 'sr', '#8b8d90', 6.4, 'middle') + visa(318, 224, 94, 'url(#p)')
    salva('bradesco-aeternum', 428, 270, c, grad('p', METAL_PRATA, 0, 0, 0, 1))

def horizonte(nome, cor, luz, fundo_cor, marca, nivel=True, horizon=False):
    d = (grad('f', [(0, fundo_cor[0]), (1, fundo_cor[1])]) + grad('a', [(0, cor, 0), (.5, luz), (1, cor, 0)], 30, 0, 398, 0, True)
         + radial('g', [(0, '#fff'), (.12, luz, .9), (1, cor, 0)], 216, 134, 46, .34) + radial('h', [(0, cor, .28), (1, cor, 0)], 214, 160, 170, .42)
         + grad('p', METAL_PRATA, 0, 0, 0, 1))
    c = R('url(#f)') + R('url(#h)')
    c += '<path d="M28 222C90 160 152 133 216 133S346 160 404 214C340 168 280 140 216 140S96 168 28 222Z" fill="url(#a)"/>'
    c += '<ellipse cx="216" cy="135" rx="60" ry="14" fill="url(#g)"/>'
    c += bradesco(20, 25, 141) + marca + onda(27, 110, 32) + chip(49, 89, 56, 43)
    if horizon: c += T('HORIZON', 214, 170, 17, 'r', '#f2f2f2', .8, 'middle')
    c += visa(320, 215 if not nivel else 204, 95, 'url(#p)', 'infinite' if nivel else None)
    salva(nome, 428, 270, c, d)

def marriott_marca(x, y, w):
    """MARRIOTT BONVOY alinhado à direita, terminando em x."""
    return T('MARRIOTT', x - w * .06, y, w * .15, 's', '#fff', 1.1, 'end', larg=w * .74) + T('BONVOY', x, y + w * .2, w * .22, 's', '#fff', .5, 'end', larg=w) + f'<path stroke="#e2704a" stroke-width="1.6" d="M{x - w*.34} {y + w*.235}h{w*.11}"/>'
def united_marca(x, y, w):
    return T('UNITED', x - w * .2, y, w * .11, 'b', '#fff', 1, 'end', larg=w * .5) + si('unitedairlines', x - w * .16, y - w * .11, w * .14, w * .13, '#fff') + T('MileagePlus.', x, y + w * .19, w * .2, 'r', '#fff', 0, 'end', larg=w)

def bra_principal():
    W, H = 360, 570
    d = (grad('f', [(0, '#5c0620'), (.28, '#b82c4c'), (.55, '#e0627f'), (.8, '#c5395a'), (1, '#4a0216')], 0, 1, 1, 0)
         + radial('v', [(0, '#3a0012', .9), (1, '#3a0012', 0)], 360, 570, 230) + grad('l', [(0, '#fff', 0), (1, '#fff')], 0, 0, 1, 0))
    c = R('url(#f)', W, H) + R('url(#v)', W, H)
    c += '<g fill="url(#l)"><path d="M282 307L360 262L360 264L283 310Z"/><path opacity=".6" d="M188 381L314 306L314 308L189 383Z"/><path opacity=".35" d="M150 416L250 355L250 357L151 418Z"/></g>'
    c += visa(20, 65, 130, '#fff', 'Infinite', 's') + chip(192, 62, 54, 73, 'prata', 'pads', True) + onda(309, 99, 34)
    c += bradesco_simbolo(10, 474, 56, '#fff') + T('bradesco', 68, 520, 37, 's', '#fff', 0, larg=140) + T('principal', 68, 545, 25, 'r', '#fff', 0, larg=90)
    salva('bradesco-principal', W, H, c, d)

# ---------------- Caixa ----------------
def brilho_pe(cor='#fff'):
    """A trama de luz no pé dos cartões Black e Nanquim."""
    linhas = ''.join(f'M{x} 270L{x+92} 214' for x in range(-40, 300, 7))
    return (f'<defs>{radial("l", [(0, "#fff", .9), (.45, "#fff", .25), (1, "#fff", 0)], 112, 268, 135, .34)}<mask id="m">{R("url(#l)")}</mask></defs>'
            f'<g mask="url(#m)"><path d="{linhas}" stroke="{cor}" stroke-width="2.4" fill="none"/>{R("#fff", extra="opacity=\".18\"")}</g>')
def caixa_black():
    c = R('#1c1c1e') + brilho_pe() + T('black', 33, 39, 23, 'r') + caixa_x(330, 24, 82, '#f2f2f2', '#9b9c9f')
    c += chip(45, 91, 57, 44) + onda(121, 113, 24) + master(366, 207, 25, 'cinza')
    salva('caixa-black', 428, 270, c)
def caixa_nanquim():
    c = R('#1c1c1e') + brilho_pe() + caixa_x(329, 24, 82, '#f2f2f2', '#9b9c9f') + chip(48, 93, 56, 43) + onda(123, 113, 24)
    c += elo(304, 175, 104) + T('Nanquim', 356, 244, 19, 'wi', '#fff', 0, 'middle', larg=104)
    salva('caixa-nanquim', 428, 270, c)
def caixa_icone():
    d = grad('f', [(0, '#04152e'), (1, '#030b1c')]) + radial('l', [(0, '#fff', .95), (.35, '#cfd8e6', .5), (1, '#cfd8e6', 0)], 158, 180, 92) + grad('p', METAL_PRATA, 0, 0, 0, 1)
    c = R('url(#f)') + '<path d="M72 262L292 45L262 262Z" fill="url(#l)"/>'
    c += T('ÍCONE', 24, 34, 15, 'sr', '#c7cbd4', 4.6) + caixa_x(370, 22, 46, '#cfd2d8', '#878c98') + chip(46, 95, 55, 42) + onda(126, 115, 33, '#44608c')
    c += visa(321, 204, 96, 'url(#p)', 'Infinite')
    salva('caixa-icone', 428, 270, c, d)
def diners_card(nome, claro):
    if claro:
        d = grad('f', [(0, '#f4f6e0'), (1, '#e9eed0')]); luz, sombra = '#ffffff', '#b9b694'
    else:
        d = grad('f', [(0, '#201e1d'), (1, '#161515')]); luz, sombra = '#4a4644', '#060606'
    ouro = grad('o', [(0, '#c49a4c'), (.5, '#8a6328'), (1, '#c9a356')], 0, 0, 1, 1)
    linhas = ('M0 84H428M0 240L96 270M216 270L428 148M130 270L330 66M262 0L428 176' if claro else 'M0 84H428M160 270L376 40M250 0L428 190M300 270L428 190')
    c = R('url(#f)') + f'<g fill="none" stroke-width="3"><path stroke="{sombra}" stroke-opacity=".75" d="{linhas}"/><path stroke="{luz}" stroke-opacity=".8" transform="translate(0 -2.4)" d="{linhas}"/></g>'
    c += diners(12, 20, 196, 'url(#o)' if claro else '#c09855')
    c += f'<clipPath id="x">{""}<rect x="330" y="26" width="82" height="60"/></clipPath>' + caixa_x(330, 26, 80, '#b8934c', '#8a6a30')
    c += ''.join(f'<path d="M{330+i*5} 84l30-30" stroke="{"#f4f6e0" if claro else "#1c1b1a"}" stroke-width="1.2"/>' for i in range(0, 8))
    c += chip(47, 92, 56, 43, 'ouro', 'pads') + elo(322, 200, 93, 'url(#e)')
    salva(nome, 428, 270, c, d + ouro + grad('e', [(0, '#d9c46a'), (.3, '#6f8a2c'), (.55, '#e3c77a'), (.8, '#7d5a22'), (1, '#c9a356')], 0, 0, 1, 0))

# ---------------- Itaú ----------------
def nivel_master(cx, cy, r, modo, texto, cor='#fff', palavra=True, pal_cor=None):
    return master(cx, cy, r, modo, True, pal_cor or cor) + T(texto, cx, cy + 34 * 2.45, 21, 'r', cor, 0, 'middle')
def personnalite(x_c, y, s, cor='#fff'):
    """O selo Itaú, o fio laranja e o nome."""
    return itau(x_c - s / 2, y, s, '#e9e9e9', '#1d1d1f') + f'<path stroke="#d9632c" stroke-width="2" d="M{x_c-72} {y+s+13}h144"/>' + T('Personnalité', x_c, y + s + 44, 24, 'r', cor, .3, 'middle', larg=150)

def signature():
    W, H = 360, 570
    linhas = ''.join(f'M0 {y}h360' for y in range(3, 570, 8))
    d = grad('f', [(0, '#0f1f52'), (.6, '#0c1844'), (1, '#070f2e')]) + grad('p', METAL_PRATA, 0, 0, 0, 1)
    c = R('url(#f)', W, H) + f'<path d="{linhas}" stroke="#5d79c4" stroke-opacity=".3" stroke-width="2.6" fill="none"/>'
    c += visa(23, 60, 127, 'url(#p)', 'Signature') + chip(179, 57, 58, 74, 'prata', 'pads', True) + onda(266, 95, 32, '#d6d9e2')
    c += personnalite(172, 443, 56, '#d9dbe2')
    salva('itau-signature', W, H, c, d)
def personblack():
    W, H = 360, 570
    c = R('#2a2a2b', W, H) + riscos(500, W, H, '#fff', .05, 5, 90)
    c += nivel_master(84, 76, 34, 'cinza', 'black', '#8d8e91', True, '#c9cacc') + chip(172, 44, 62, 79, 'prata', 'pads', True)
    c += personnalite(115, 390, 56)
    salva('itau-personblack', W, H, c)
def theone():
    W, H = 360, 570
    c = R('#08080a', W, H)
    arcos = ''.join(f'M{188-r} 0C{188-r} {r*.55} {188-r*.55} {r} 188 {r}' for r in range(52, 190, 22))
    c += f'<path d="{arcos}M188 150V180M210 0V160M232 17H360M232 17V150M254 40H360M254 40V130" fill="none" stroke="#8c7748" stroke-opacity=".62" stroke-width="1.4"/>'
    c += chip(179, 63, 57, 75, 'prata', 'pads', True) + onda(300, 98, 44, '#a8905c')
    c += T('the', 19, 176, 25, 'r', '#b39a62') + T('one', 19, 199, 27, 'b', '#b39a62')
    c += master(81, 498, 34, 'cinza')
    c += '<rect x="241" y="449" width="101" height="101" fill="#8d7438"/><rect x="245" y="453" width="93" height="93" fill="none" stroke="#2a2210" stroke-width="1"/>'
    c += itau(274, 462, 34, '#cbb271', '#191408') + T('Personnalité', 291, 515, 15, 'r', '#171206', 0, 'middle', larg=88)
    salva('itau-theone', W, H, c)
def uniclass():
    W, H = 360, 570
    c = R('url(#f)', W, H) + nivel_master(88, 80, 34, 'cor', 'platinum', '#fff')
    c += chip(177, 66, 57, 74, 'prata', 'pads', True) + f'<g transform="rotate(-90 318 101)">{T("Uniclass", 318, 112, 33, "r", "#fff", .4, "middle")}</g>'
    c += itau(91, 399, 80, '#fff', '#0433a8')
    salva('itau-uniclass', W, H, c, grad('f', [(0, '#063cb8'), (1, '#032a93')], 0, 0, 1, 1))
def latam_marca(x, y, cor='#fff'):
    asa = f'<g fill="{cor}"><path d="M{x} {y}l20 9 13 0-6 5-10 0z"/><path d="M{x+3} {y+11}l18 8 10-1-7 6-6 0z"/><path d="M{x+7} {y+22}l12 6 7-1-9 8z"/><path d="M{x+4} {y+33}l9 3-9 12 4-10z"/></g>'
    return asa + T('LATAM', x + 41, y + 14, 17, 's', cor, 1.2, larg=74) + T('PASS', x + 39, y + 46, 37, 'sr', cor, .5, larg=116)
def latam(nome, preto):
    W, H = 360, 570
    if preto:
        d = grad('f', [(0, '#0a0909'), (.5, '#171415'), (1, '#0b0a0a')], 0, 0, 1, 1); faixa, riso = .07, .05
    else:
        d = grad('f', [(0, '#8d7564'), (.45, '#7d6656'), (.8, '#a08672'), (1, '#b69c86')], 1, 0, 0, 1); faixa, riso = .13, .09
    c = R('url(#f)', W, H) + riscos(1700, W, H, '#fff', riso * 1.8, 11, -14) + riscos(900, W, H, '#000', riso, 12, -14)
    c += ''.join(f'<path fill="#fff" fill-opacity="{faixa}" d="M0 {y}L{x} {y-47}V{y-18}Q{x} {y-8} {x-14} {y-2}L0 {y+43}Z"/>' for x, y, in ((104, 235), (179, 298), (180, 390)))
    c += chip(183, 61, 57, 74, 'prata', 'pads', True) + onda(268, 98, 32)
    if preto:
        c += master(84, 82, 34, 'cinza', True, '#d2d3d5') + T('black', 328, 41, 19, 'r', '#fff', .4, 'end')
    else:
        c += nivel_master(88, 80, 34, 'cor', 'platinum', '#fff')
    c += latam_marca(22, 494) + itau(284, 489, 58, '#f4f4f4', '#3a2b22' if not preto else '#111')
    salva(nome, W, H, c, d)
def azul():
    W, H = 360, 570
    d = (grad('f', [(0, '#b5d0e0'), (.3, '#dde5e8'), (1, '#eef0ea')], 0, 0, 1, .12, False) + radial('l', [(0, '#fff'), (.2, '#cfe4ff', .8), (1, '#cfe4ff', 0)], 64, 50, 46, .4))
    c = R('url(#f)', W, H) + nivel_master(88, 80, 34, 'cinza', 'skyline', '#86888c', True, '#9a9c9f')
    c += chip(181, 61, 57, 74, 'prata', 'pads', True) + onda(266, 98, 32, '#9a9c9f')
    c += T('Azul', 25, 541, 55, 's', '#14224a', 0, larg=116)
    mapa = [(10,0,9,6),(20,2,10,7),(0,8,12,9),(13,9,13,10),(27,10,12,8),(6,18,9,7),(16,20,14,9),(31,19,8,8),(22,30,10,7),(17,37,8,6),(12,18,4,5),(33,1,5,5),(28,38,5,5)]
    c += ''.join(f'<rect x="{155+x}" y="{497+y}" width="{w-1}" height="{h-1}" fill="#14224a"/>' for x, y, w, h in mapa)
    c += itau(283, 488, 59, '#1b2457')
    salva('itau-azul', W, H, c, d)
def pda():
    W, H = 360, 570
    c = R('#121213', W, H) + nivel_master(88, 80, 34, 'cinza', 'black', '#d2d3d5', True) + chip(180, 60, 57, 73, 'prata', 'pads', True) + onda(272, 96, 34)
    c += '<g fill="none" stroke="#fff" stroke-width="1.7"><path d="M31 509C29 476 50 438 71 439C90 440 101 474 97 489C91 512 50 517 31 509Z"/><path d="M65 509C62 494 79 466 100 468C118 470 133 494 130 508C118 518 79 517 65 509Z"/></g>'
    c += T('Pão de Açúcar', 24, 538, 17, 'wi', '#fff', 0, larg=112) + itau(290, 494, 52, '#f2f2f2', '#141415')
    salva('itau-pda', W, H, c)
def worldlegend():
    r = random.Random(4)
    pontos = ''.join(f'<circle cx="{r.uniform(0,428):.1f}" cy="{r.uniform(0,270):.1f}" r="{r.choice([.4,.5,.6,.7,.8,1.1,1.6])}" fill="{r.choice(["#8d8d8a","#6f6f6d","#b0b0ac","#fff"])}"/>' for _ in range(1300))
    c = R('#dcdcd8') + pontos + T('the', 46, 37, 17, 'r', '#55565a') + T('world legend', 46, 53, 17, 'b', '#55565a', 0, larg=117)
    c += chip(46, 91, 55, 43) + itau(338, 24, 38, '#6d6e72', '#fff') + '<path stroke="#d9632c" stroke-width="1.6" d="M307 72h99"/>' + T('Personnalité', 357, 94, 17, 'r', '#55565a', 0, 'middle', larg=100)
    c += master(366, 207, 25, 'cinza', True, '#6d6e72')
    salva('itau-worldlegend', 428, 270, c)

# ---------------- Nubank, Inter ----------------
NU_D = None
def nu(x, y, w, fill):
    s = open(f'{NPM}/nu.svg').read()
    vb, m = re.search(r'viewBox="([^"]+)"', s).group(1), s[s.index('>') + 1:s.rindex('</svg>')]
    m = m.replace('stroke="#fff"', f'stroke="{fill}"').replace('fill="#fff"', f'fill="{fill}"')
    return si('nubank', x, f2(y - w*.22), w, w, fill)
    return f'<svg x="{x}" y="{y}" width="{w}" height="{f2(w*14.2/25)}" viewBox="{vb}" overflow="visible">{m}</svg>'
def roxinho():
    W, H = 360, 570
    d = (grad('f', [(0, '#7a22c4'), (.35, '#9a35ea'), (.7, '#a843f4'), (1, '#8a2bd6')], 0, 1, .7, 0) + radial('l', [(0, '#c46bff', .65), (1, '#c46bff', 0)], 200, 160, 290))
    c = R('url(#f)', W, H) + R('url(#l)', W, H) + master(95, 80, 34, 'cor') + chip(188, 62, 57, 76, 'prata', 'curva', True)
    c += nu(40, 466, 112, '#e9ddf6')
    salva('nubank-roxinho', W, H, c, d)
def ultravioleta():
    W, H = 360, 570
    d = (grad('f', [(0, '#1d0a3c'), (.45, '#2c0f57'), (1, '#10031f')], 0, 0, 1, 0) + radial('l', [(0, '#6a32a8', .85), (1, '#6a32a8', 0)], 130, 270, 250, 1.3) + grad('n', [(0, '#e4dcf2'), (1, '#8d7bb0')], 0, 0, 0, 1))
    c = R('url(#f)', W, H) + R('url(#l)', W, H) + chip(186, 61, 57, 75, 'prata', 'curva', True) + nu(42, 466, 112, 'url(#n)')
    salva('nubank-ultravioleta', W, H, c, d)
def inter_black():
    W, H = 360, 570
    c = R('url(#f)', W, H) + chip(184, 64, 54, 72, 'prata', 'pads', True) + onda(268, 100, 32, '#ff7a00')
    c += logo(INTER, 34, 490, 135, 46, '#fff') + master(283, 506, 34, 'cinza')
    salva('inter-mblack', W, H, c, grad('f', [(0, '#3a3835'), (1, '#262523')], 0, 0, 1, 1))

# ---------------- Original ----------------
def cubo(x, y, r, cor, sw):
    h = r * .5
    P = f'M{x} {y-r}L{x+r*.87} {y-h}V{y+h}L{x} {y+r}L{x-r*.87} {y+h}V{y-h}ZM{x-r*.87} {y-h}L{x} {y}L{x+r*.87} {y-h}'
    return f'<path d="{P}" fill="none" stroke="{cor}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'
def original(nome, c1, c2, trama, hexa, bandeira, tinta='#fff', chip_metal='prata'):
    pat = f'<pattern id="t" width="7" height="6" patternUnits="userSpaceOnUse"><path d="M.4 3Q3.5 -.6 6.600 3" fill="none" stroke="{trama}" stroke-width=".8"/><path d="M-3.100 6Q0 2.400 3.100 6M3.900 6Q7 2.400 10.100 6" fill="none" stroke="{trama}" stroke-width=".8"/></pattern>'
    def hx(cx, cy, r): return f'<path d="M{cx} {cy-r}L{cx+r*.87} {cy-r/2}V{cy+r/2}L{cx} {cy+r}L{cx-r*.87} {cy+r/2}V{cy-r/2}Z" fill="{hexa[0]}" fill-opacity="{hexa[1]}"/>'
    c = R('url(#f)') + hx(318, 108, 108) + hx(181, 242, 108) + R('url(#t)')
    c += cubo(367, 58, 28, tinta, 4) + chip(50, 93, 54, 41, chip_metal) + onda(133, 114, 33, tinta, .9) + bandeira
    salva(nome, 428, 270, c, grad('f', [(0, c1), (1, c2)], 0, 0, 1, 0) + pat)

# ---------------- Revolut ----------------
def rev_metal(nome, stops, logo_cor, chip_metal, visa_cor, escuro=False):
    d = grad('f', stops, 0, 0, 1, .55) + grad('p', METAL_PRATA, 0, 0, 0, 1)
    c = R('url(#f)') + riscos(1100, 428, 270, '#fff', .07 if escuro else .16, 21) + riscos(700, 428, 270, '#000', .05, 22)
    c += logo(REVOLUT, 24, 25, 141, 33, logo_cor)
    c += chip(47, 93, 56, 43, chip_metal) + visa(313, 213, 96, visa_cor)
    salva(nome, 428, 270, c, d)
def ultra():
    d = grad('f', [(0, '#c8cacd'), (.16, '#77797d'), (.34, '#1d1e20'), (.55, '#2f3033'), (.75, '#85878b'), (1, '#2a2b2e')], 0, 1, 1, 0)
    canel = ''.join(f'M{x} 0V270' for x in range(2, 428, 5))
    c = R('url(#f)') + f'<path d="{canel}" stroke="#000" stroke-opacity=".34" stroke-width="2"/><path d="{canel}" transform="translate(1.6 0)" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>'
    c += logo(REVOLUT, 25, 24, 126, 30, '#b9bbbf') + chip(48, 89, 54, 41) + master(366, 207, 25, 'cinza')
    salva('revolut-ultra', 428, 270, c, d)

# ---------------- PicPay ----------------
def picpay(x, y, w, cor):
    """O nome, com o quadradinho no lugar do pingo do i. (x, y): linha de base à esquerda."""
    f = FONTES['b']; gs = f.getGlyphSet(); cmap = f.getBestCmap()
    adv = [gs[cmap[ord(c)]].width for c in 'PıcPay']
    k = w / sum(adv)
    meio = x + (adv[0] + adv[1] / 2) * k
    size = k * f['head'].unitsPerEm
    q = size * .24
    return (T('PıcPay', x, y, size, 'b', cor) +
            f'<rect x="{f2(meio - q/2 + q*.11)}" y="{f2(y - size*.84)}" width="{f2(q*.78)}" height="{f2(q*.78)}" fill="none" stroke="{cor}" stroke-width="{f2(q*.24)}"/>')
def epic(x, y, cor):
    return (T('epic', x, y, 47, 'r', cor, 0, larg=80) + f'<rect x="{x+87}" y="{y-27}" width="8" height="8" fill="none" stroke="{cor}" stroke-width="2.2"/>'
            + picpay(x + 45, y + 18, 45, cor))
def pp_platinum():
    W, H = 360, 570
    d = grad('f', [(0, '#1fd36f'), (.4, '#0eb257'), (.75, '#067a3a'), (1, '#033d1f')], 0, 1, 1, 0)
    c = R('url(#f)', W, H) + T('platinum', 30, 54, 23, 'r', '#062b18') + chip(186, 63, 52, 71, 'prata', 'pads', True) + onda(322, 42, 34, '#062b18')
    c += picpay(30, 528, 128, '#062b18') + master(283, 498, 34)
    salva('picpay-platinum', W, H, c, d)
def pp_black():
    W, H = 360, 570
    c = R('#09090a', W, H) + T('black', 30, 54, 23, 'r', '#e4e4e6') + chip(186, 63, 52, 71, 'prata', 'pads', True) + onda(322, 42, 34, '#d7d8da')
    c += picpay(30, 528, 128, '#c9cacd') + master(283, 498, 34, 'cinza')
    salva('picpay-black', W, H, c)
def pp_card():
    W, H = 360, 570
    d = grad('f', [(0, '#232423'), (.6, '#171817'), (1, '#0f100f')], 0, 0, 1, 1)
    c = R('url(#f)', W, H) + chip(150, 80, 52, 71, 'prata', 'pads', True) + onda(262, 116, 46, '#21c25e')
    c += picpay(30, 528, 128, '#21c25e') + master(283, 498, 34)
    salva('picpay-card', W, H, c, d)
def pp_epicblack():
    W, H = 360, 570
    c = R('#141416', W, H) + riscos(700, W, H, '#fff', .05, 31, 90) + T('black', 30, 60, 23, 'r', '#cfd0d3') + chip(186, 63, 52, 71, 'prata', 'pads', True) + onda(322, 42, 34, '#cfd0d3')
    c += epic(30, 514, '#cfd0d3') + master(283, 498, 34, 'cinza')
    salva('picpay-epicblack', W, H, c)
def pp_epic():
    W, H = 360, 570
    d = grad('f', [(0, '#c9cacb'), (.5, '#b4b5b7'), (1, '#9a9b9e')], 0, 0, 1, 1)
    linhas = ''.join(f'M{x} 150V420' for x in range(4, 360, 7))
    c = R('url(#f)', W, H) + f'<path d="{linhas}" stroke="#55565a" stroke-opacity=".5" stroke-width="1.6"/><path d="{linhas}" transform="translate(1.6 0)" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>'
    c += T('world', 30, 52, 23, 'r', '#3f4044') + T('legend', 30, 76, 23, 'r', '#3f4044') + chip(186, 63, 52, 71, 'prata', 'pads', True) + onda(322, 42, 34, '#4a4b4f')
    c += epic(30, 514, '#3f4044') + master(283, 498, 34, 'cinza', True, '#2c2d30')
    salva('picpay-epic', W, H, c, d)

sx()
premium('santander-elite', 'ELITE', ('#48474a', '#2c2b2e'), .09, '#fff', master(366, 207, 25, 'cor'))
premium('santander-unique', 'UNIQUE', ('#2b2826', '#1a1817'), .045, '#fff', master(366, 207, 25, 'cinza'), seta=True)
premium('santander-unlimited', 'UNLIMITED', ('#211f21', '#0f0e10'), .02, '#8f8d90', master(366, 207, 25, 'cinza'), 'champanhe', 'pads')
aadvantage(); smiles()
RAIO[0] = 'em-pe'; santander_free(); RAIO[0] = 'deitado'
bra_infinite(); bra_black(); bra_aeternum(); bra_principal()
horizonte('bradesco-horizon', '#9a9a9a', '#f4f4f4', ('#171717', '#070707'), united_marca(287, 34, 100) + '<path d="M298 20v38" stroke="#fff" stroke-width="1.2"/>' + marriott_marca(413, 31, 101), True, True)
horizonte('bradesco-marriott', '#c2691f', '#ffb45e', ('#1d1712', '#090705'), marriott_marca(411, 32, 116), False)
horizonte('bradesco-united', '#1668c9', '#5cc4ff', ('#0c1725', '#03070f'), united_marca(410, 31, 122), False)
caixa_black(); caixa_nanquim(); caixa_icone(); diners_card('caixa-diners', False); diners_card('caixa-dinerscreme', True)
worldlegend()
RAIO[0] = 'em-pe'
signature(); personblack(); theone(); uniclass(); latam('itau-latam', False); latam('itau-latamblack', True); azul(); pda()
roxinho(); ultravioleta(); inter_black()
pp_card(); pp_platinum(); pp_black(); pp_epicblack(); pp_epic()
RAIO[0] = 'deitado'
mc_cor = master(366, 207, 25)
original('original-verde', '#046b2f', '#0a9a48', '#35b56a55', ('#000', .09), mc_cor)
original('original-gold', '#8a682f', '#b8934c', '#f1dca055', ('#000', .09), mc_cor)
original('original-platinum', '#54575c', '#83878d', '#ffffff26', ('#000', .1), mc_cor)
original('original-black', '#2b2b2c', '#343436', '#ffffff2e', ('#fff', .13), master(366, 207, 25, 'cinza'))
rev_metal('revolut-metalpreto', [(0, '#0d0d0f'), (.45, '#17171a'), (.66, '#45444d'), (1, '#111113')], '#f4f4f4', 'prata', 'url(#p)', True)
rev_metal('revolut-metalprata', [(0, '#d9dbdf'), (.5, '#c2c4c9'), (.75, '#a8abb1'), (1, '#8a8d93')], '#f7f8fa', 'prata', '#7d8086')
rev_metal('revolut-metaldourado', [(0, '#f3dfba'), (.5, '#ead2a8'), (1, '#c7aa7c')], '#fffaf0', 'prata', '#a98d62')
rev_metal('revolut-metalbronze', [(0, '#c9a28f'), (.5, '#a87d69'), (1, '#6b483a')], '#efd9cd', 'champanhe', '#76503f')
ultra()
print(len(os.listdir(OUT)))
