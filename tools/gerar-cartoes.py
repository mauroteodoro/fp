# Gera a arte vetorial de cada cartão (assets/cartoes/arte/*.svg).
# Uso: python3 tools/gerar-cartoes.py . <node_modules com simple-icons, payment-icons e logos-bancos-br>
# Depende de fontTools e das fontes em FD.
import sys, re, os, random, math
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

REPO, NPM = sys.argv[1:3]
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
    a, b = ('#e9e9e6', '#a7a8a6') if metal == 'prata' else ('#98999b', '#909193') if metal == 'cinza' else ('#f4dd95', '#c9a24c')
    i = f'chip-{metal}'
    giro = ' transform="translate(30 0) rotate(90)"' if vertical else ''
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({k:.4f})"><defs>{grad(i, [(0, a), (.6, b), (1, a)])}</defs><g{giro}>'
            f'<rect width="40" height="30" rx="5" fill="url(#{i})"/><path d="M0 10H13V20H0M13 10V0M13 4H27V0M14 30V26H27M27 4V26M27 10H40M27 20H40" fill="none" stroke="#000" stroke-opacity=".55" stroke-width=".85"/></g></g>')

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
    O tamanho é o mesmo em todos os cartões."""
    r = 25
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

BRA_P = [d for d in re.findall(r'<path[^>]*?\sd="([^"]+)"', open(f'{REPO}/tools/bradesco-logo.svg').read())
         if float(re.match(r'M\s*[\d.]+[ ,]+([\d.]+)', d).group(1)) <= 33]   # sem o "prime"
def bradesco(x, y, w, cor='#fff'):
    """Logotipo oficial (tools/bradesco-logo.svg): (x, y) no canto de cima à esquerda, na largura w."""
    return f'<g transform="translate({f2(x)} {f2(y)}) scale({w/129:.5f})" fill="{cor}">' + ''.join(f'<path d="{d}"/>' for d in BRA_P) + '</g>'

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


def santander_free():
    # a pintura é a do cartão de verdade, deitada junto com ele
    d = grad('e', [(0, '#000'), (1, '#fff')], 114, 0, 190, 0, True) + '<mask id="m"><rect width="428" height="267" fill="url(#e)"/></mask>'
    pintura = arquivo(f'{REPO}/tools/santander-free-mancha.svg')[1]
    c = R('#1b1a1b') + f'<g mask="url(#m)"><g transform="translate(0 270) rotate(-90) scale(.75)">{pintura}</g></g>'
    c += santander(28, 28, 108) + chip(48, 93, 55, 43) + visa(352, 226, 50, '#fff')
    salva('santander-free', 428, 270, c, d)
# ---------------- Bradesco ----------------
# os cartões da página oficial do banco saem de tools/gerar-bradesco.py


# ---------------- Caixa ----------------

# ---------------- Itaú ----------------
def signature():
    linhas = ''.join(f'M0 {y}h428' for y in range(3, 270, 6))
    d = grad('f', [(0, '#0f1f52'), (.6, '#0c1844'), (1, '#070f2e')]) + grad('p', METAL_PRATA, 0, 0, 0, 1)
    c = R('url(#f)') + f'<path d="{linhas}" stroke="#5d79c4" stroke-opacity=".28" stroke-width="2" fill="none"/>'
    c += itau(30, 24, 38, '#e9e9e9', '#1d1d1f') + '<path stroke="#d9632c" stroke-width="1.6" d="M80 28v30"/>' + T('Personnalité', 92, 49, 20, 'r', '#d9dbe2', .3)
    c += chip(48, 93, 55, 43) + onda(133, 114, 30, '#d6d9e2') + visa(310, 206, 88, 'url(#p)', 'Signature')
    salva('itau-signature', 428, 270, c, d)
def uniclass():
    c = R('url(#f)') + itau(30, 24, 42, '#fff', '#0433a8') + T('Uniclass', 398, 52, 25, 'r', '#fff', .3, 'end')
    c += chip(48, 93, 55, 43) + master(366, 188, 25) + T('platinum', 366, 248, 15, 'r', '#fff', 0, 'middle')
    salva('itau-uniclass', 428, 270, c, grad('f', [(0, '#063cb8'), (1, '#032a93')], 0, 0, 1, 1))
def worldlegend():
    r = random.Random(4)
    pontos = ''.join(f'<circle cx="{r.uniform(0,428):.1f}" cy="{r.uniform(0,270):.1f}" r="{r.choice([.4,.5,.6,.7,.8,1.1,1.6])}" fill="{r.choice(["#8d8d8a","#6f6f6d","#b0b0ac","#fff"])}"/>' for _ in range(1300))
    c = R('#dcdcd8') + pontos + T('the', 46, 37, 17, 'r', '#55565a') + T('world legend', 46, 53, 17, 'b', '#55565a', 0, larg=117)
    c += chip(46, 91, 55, 43) + itau(338, 24, 38, '#6d6e72', '#fff') + '<path stroke="#d9632c" stroke-width="1.6" d="M307 72h99"/>' + T('Personnalité', 357, 94, 17, 'r', '#55565a', 0, 'middle', larg=100)
    c += master(366, 207, 25, 'cinza', True, '#6d6e72')
    salva('itau-worldlegend', 428, 270, c)

# ---------------- Nubank, Inter ----------------
def nu(x, y, w, fill):
    return si('nubank', x, f2(y - w*.22), w, w, fill)
def roxinho():
    d = (grad('f', [(0, '#7a22c4'), (.35, '#9a35ea'), (.7, '#a843f4'), (1, '#8a2bd6')], 0, 1, 1, 0) + radial('l', [(0, '#c46bff', .65), (1, '#c46bff', 0)], 250, 110, 230))
    c = R('url(#f)') + R('url(#l)') + nu(30, 28, 70, '#e9ddf6') + chip(48, 93, 55, 43) + master(366, 207, 25)
    salva('nubank-roxinho', 428, 270, c, d)
def ultravioleta():
    # as luzes vêm da foto do cartão: violeta no alto à esquerda, quase preto do outro lado
    d = (grad('f', [(0, '#4a2a8c'), (.42, '#361a72'), (.75, '#170a35'), (1, '#0a0417')], 0, .3, 1, .75)
         + radial('l', [(0, '#6a45b4', .7), (1, '#6a45b4', 0)], 110, 60, 250) + grad('n', [(0, '#f0ebfa'), (1, '#a796cc')], 0, 0, 0, 1))
    c = R('url(#f)') + R('url(#l)') + nu(30, 28, 70, 'url(#n)') + chip(48, 93, 55, 43)
    salva('nubank-ultravioleta', 428, 270, c, d)
# ---------------- Original ----------------
def cubo(x, y, r, cor, sw):
    h = r * .5
    P = f'M{x} {y-r}L{x+r*.87} {y-h}V{y+h}L{x} {y+r}L{x-r*.87} {y+h}V{y-h}ZM{x-r*.87} {y-h}L{x} {y}L{x+r*.87} {y-h}'
    return f'<path d="{P}" fill="none" stroke="{cor}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'
def cubos_original():
    """Os dois cubos grandes do fundo, medidos nas fotos retificadas dos cartões (856x540 / 2):
    cubos isométricos de raio 120; cada face é só um escurecido leve, em degradê."""
    d, c = '', ''
    w = 103.9  # raio × cos 30°
    def face(i, pts, x1, y1, x2, y2, a1, a2):
        nonlocal d, c
        d += f'<linearGradient id="c{i}" gradientUnits="userSpaceOnUse" x1="{f2(x1)}" y1="{f2(y1)}" x2="{f2(x2)}" y2="{f2(y2)}"><stop offset="0" stop-color="#000" stop-opacity="{a1}"/><stop offset="1" stop-color="#000" stop-opacity="{a2}"/></linearGradient>'
        c += '<path d="M' + 'L'.join(f'{f2(x)} {f2(y)}' for x, y in pts) + f'Z" fill="url(#c{i})"/>'
    # (cx, cy, [(a1, a2) do topo, da esquerda e da direita])
    for k, (cx, cy, (ta, la, ra)) in enumerate([(323, 122.5, ((.08, .025), (.1, 0), (.075, .065))),
                                              (182, 256, ((.07, .05), (.12, .07), (.095, .03)))]):
        topo, se, ie, base, idr, sdr, meio = (cx, cy - 120), (cx - w, cy - 60), (cx - w, cy + 60), (cx, cy + 120), (cx + w, cy + 60), (cx + w, cy - 60), (cx, cy)
        face(3*k, [topo, sdr, meio, se], cx, cy - 120, cx, cy, *ta)
        face(3*k+1, [se, meio, base, ie], cx - w, cy, cx, cy, *la)
        face(3*k+2, [meio, sdr, idr, base], cx, cy, cx + w, cy, *ra)
    return d, c

def original(nome, c1, c2, trama, bandeira, tinta='#fff', chip_metal='prata'):
    pat = f'<pattern id="t" width="7" height="6" patternUnits="userSpaceOnUse"><path d="M.4 3Q3.5 -.6 6.600 3" fill="none" stroke="{trama}" stroke-width=".8"/><path d="M-3.100 6Q0 2.400 3.100 6M3.900 6Q7 2.400 10.100 6" fill="none" stroke="{trama}" stroke-width=".8"/></pattern>'
    defs, faces = cubos_original()
    c = R('url(#f)') + faces + R('url(#t)')
    c += cubo(367, 58, 28, tinta, 4) + chip(50, 93, 54, 41, chip_metal) + onda(133, 114, 33, tinta, .9) + bandeira
    salva(nome, 428, 270, c, grad('f', [(0, c1), (1, c2)], 0, 0, 1, 0) + pat + defs)

# ---------------- Revolut ----------------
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
    d = grad('f', [(0, '#00d872'), (.5, '#00e88c'), (1, '#00c776')], 0, 0, 1, 1)
    c = R('url(#f)') + picpay(30, 54, 92, '#062b18') + T('platinum', 398, 50, 19, 'r', '#062b18', 0, 'end')
    c += chip(48, 93, 55, 43) + onda(133, 114, 30, '#062b18') + master(366, 207, 25)
    salva('picpay-platinum', 428, 270, c, d)
def pp_card():
    d = grad('f', [(0, '#00c96a'), (.35, '#009c4c'), (.65, '#046330'), (1, '#033b1d')], 0, 0, 1, .7)
    c = R('url(#f)') + picpay(30, 54, 92, '#04150c') + chip(48, 93, 55, 43) + onda(133, 114, 30, '#04150c') + master(366, 207, 25)
    salva('picpay-card', 428, 270, c, d)
# C6, Next, XP e Rico: a partir das imagens dos próprios apps na App Store (dez/2026).
def c6_carbon():
    d = grad('f', [(0, '#1c1c1e'), (.5, '#141416'), (1, '#1a1a1c')], 0, 0, 1, 1)
    d += '<pattern id="trama" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.5" height="2.5" fill="#fff" fill-opacity=".035"/></pattern>'
    c = R('url(#f)') + R('url(#trama)') + T('Carbon', 30, 48, 17, 's', '#e9e9ea') + T('Black', 89, 48, 17, 'sr', '#c4c5c7')
    c += logo(arquivo(f'{REPO}/tools/c6bank-logo.svg'), 286, 28, 112, 29, '#a9abaf')
    c += chip(48, 93, 55, 43) + onda(133, 114, 30, '#e4e5e7') + master(366, 207, 25, 'prata')
    salva('c6-carbon', 428, 270, c, d)
def next_visa():
    d = grad('f', [(0, '#12f86a'), (.55, '#00ef5f'), (1, '#00dc55')], 0, 0, 1, .7)
    c = R('url(#f)') + logo(arquivo(f'{REPO}/tools/next-logo.svg'), 28, 22, 76, 39, '#fff')
    c += '<path transform="translate(108 -87) scale(.78)" d="M285 158L89 355L74 282L235 409Z" fill="none" stroke="#0b0b0b" stroke-width="12.5" stroke-linejoin="round" stroke-linecap="round"/>'
    c += chip(48, 93, 55, 43) + onda(133, 114, 30, '#fff') + visa(336, 220, 64, '#fff')
    salva('next-visa', 428, 270, c, d)
def xp_visa():
    d = '<clipPath id="faixa"><path d="M196 0C262 22 318 74 352 140C376 188 398 214 428 228V0ZM318 270C350 236 388 214 428 208V270Z"/></clipPath>'
    d += grad('v', [(0, '#fff', 0), (.55, '#fff', .5), (1, '#fff', .14)], 190, 130, 428, 20, True)
    fios = ''.join(f'M{x} -10l190 300' for x in range(40, 440, 7))
    c = R('#19191a') + f'<g clip-path="url(#faixa)"><path d="{fios}" stroke="url(#v)" stroke-width="1.6" fill="none"/></g>'
    vb, m = arquivo(f'{REPO}/assets/bancos/icones/xp.svg')
    m = m.replace('#fff', '#LETRA').replace('#121212', '#fff').replace('#111', '#fff').replace('#LETRA', '#19191a')
    c += f'<svg x="28" y="26" width="34" height="34" viewBox="{vb}">{m}</svg>'
    c += chip(30, 92, 52, 40, 'prata', 'pads') + onda(112, 112, 28, '#fff') + visa(360, 228, 42, '#fff')
    salva('xp-visa', 428, 270, c, d)
def xp_one():
    # o Infinite One, do print do app da XP que ele mandou: cinza claro em dobras
    d = grad('b', [(0, '#a4a4a5'), (1, '#b4b4b5')], 0, 0, 1, 1)
    c = R('url(#b)') + '<path d="M118 0H333.5L245 113.5Z" fill="#d5d5d6"/>'
    c += '<path d="M118 0L266 133.5L169 270H0V0Z" fill="#000" fill-opacity=".07" transform="translate(3 0)"/>'
    c += '<path d="M0 0H118L266 133.5L169 270H0Z" fill="#dededf"/>'
    vb, m = arquivo(f'{REPO}/assets/bancos/icones/xp.svg')
    c += f'<svg x="22" y="23" width="25" height="25" viewBox="{vb}">{m}</svg>'
    c += '<path d="M54 27v18" stroke="#151515" stroke-width="1.2"/>' + T('Infinite One', 62, 40.5, 14.5, 'sr', '#151515')
    c += visa(367, 202, 36, '#151515') + T('Infinite', 403, 220, 7, 'sr', '#151515', 0, 'end')
    salva('xp-one', 428, 270, c, d)
def rico_visa():
    # o cartão físico, da foto da página da Rico que ele mandou
    d = grad('f', [(0, '#4b5999'), (.7, '#475595'), (1, '#3d4a86')], 0, 0, 1, .5) + grad('p', METAL_PRATA)
    c = R('url(#f)') + logo(arquivo(f'{REPO}/tools/rico-logo.svg'), 30, 20, 98, 47, '#ff5200')
    c += chip(48, 93, 55, 43) + onda(133, 114, 32, '#e6e8ef') + visa(312, 206, 86, 'url(#p)', 'Infinite')
    salva('rico-visa', 428, 270, c, d)
# Ourocard (Banco do Brasil): os quatro da imagem que ele mandou
def ourocard(nome, fundo_def, ouro, linha, nivel=None):
    d = fundo_def + grad('o', [(0, ouro[0]), (.35, ouro[1]), (.55, ouro[2]), (.75, ouro[0]), (1, ouro[1])], 0, 0, 1, .4)
    vb, m = arquivo(f'{REPO}/assets/bancos/icones/bb.svg')
    m = re.sub(r'<rect[^>]*/>', '', m).replace('#465EFF', 'url(#o)')
    c = R('url(#f)') + f'<svg x="26" y="22" width="44" height="44" viewBox="90 90 332 332">{m}</svg>'
    c += logo(arquivo(f'{REPO}/tools/ourocard-logo.svg'), 294, 30, 106, 28, 'url(#o)')
    # o fio do cartão, medido na foto em pé (286 x 453) e deitado junto
    p = [f2(v * (428 / 286 if k % 2 == 0 else 270 / 453)) for k, v in enumerate(linha)]
    c += f'<path d="M{p[0]} {p[1]}L{p[2]} {p[3]}Q{p[4]} {p[5]} {p[6]} {p[7]}L{p[8]} {p[9]}" fill="none" stroke="url(#o)" stroke-width="1.9"/>'
    c += chip(48, 93, 55, 43, 'champanhe')
    c += visa(322, 208, 78, 'url(#o)', nivel) if nivel else visa(318, 216, 82, 'url(#o)')
    salva(f'bb-{nome}', 428, 270, c, d)
def ourocards():
    ouro = ('#a8854a', '#c9ad78', '#e8dcc0')
    ourocard('ourocard', grad('f', [(0, '#fcfc30'), (1, '#fcfc30')]), ouro, (0, 357, 150, 257, 170, 247, 189, 257, 286, 323))
    ourocard('gold', grad('f', [(0, '#ffeccc'), (.45, '#ffeccc'), (1, '#d5bd94')], 0, 0, .9, 1), ouro, (0, 323, 14, 334, 24, 340, 35, 333, 286, 182), 'Gold')
    claro = ('#c2a66c', '#e6d5ac', '#fbf4de')
    ourocard('platinum', grad('f', [(0, '#9aa7ae'), (.55, '#d3d7db'), (1, '#d3d7db')], 0, 0, 0, 1), ('#97803f', '#c4ad74', '#f2e8c8'), (0, 185, 73, 137, 88, 128, 103, 137, 286, 256), 'Platinum')
    ourocard('infinite', grad('f', [(0, '#3c3c3a'), (1, '#070707')], 1, 0, .2, 1), ('#a8854a', '#d9c08c', '#fbf0d4'), (0, 257, 22, 272, 37, 281, 52, 272, 286, 121), 'Infinite')

def rico_virtual():
    # o cartão virtual, como no app da Rico, com o ∞ branco no alto
    d = grad('f', [(0, '#000040'), (.35, '#2d0a3c'), (.6, '#77222a'), (.82, '#c4411f'), (1, '#f05a28')], 30, -20, 400, 290, True)
    c = R('url(#f)')
    s = open(f'{REPO}/tools/rico-logo.svg').read()
    vb = re.search(r'viewBox="([^"]+)"', s).group(1)
    miolo = s[s.index('>') + 1:s.rindex('</svg>')]
    # só o ∞: a metade da direita do logotipo
    _, _, lw, lh = [float(v) for v in vb.split()]
    c += f'<svg x="28" y="28" width="40" height="23" viewBox="{lw*.38:.1f} {lh*.33:.1f} {lw*.61:.1f} {lh*.67:.1f}" preserveAspectRatio="xMinYMid meet"><g fill="#fff">{miolo}</g></svg>'
    c += chip(30, 92, 52, 40, 'prata', 'pads') + onda(112, 112, 28, '#fff')
    c += visa(350, 222, 52, '#fff', 'Infinite')
    salva('rico-virtual', 428, 270, c, d)

sx()
premium('santander-elite', 'ELITE', ('#48474a', '#2c2b2e'), .09, '#fff', master(366, 207, 25, 'cor'))
santander_free()
c6_carbon(); next_visa(); rico_visa(); ourocards()
signature(); uniclass()
roxinho(); ultravioleta()
pp_card(); pp_platinum()
xp_visa(); xp_one(); rico_virtual()
mc_cor = master(366, 207, 25)
original('original-verde', '#015c2b', '#019244', '#35b56a4d', mc_cor)
original('original-gold', '#7b6231', '#9a7942', '#f1dca040', mc_cor)
original('original-platinum', '#4d4e51', '#585a5e', '#ffffff1c', mc_cor)
print(len(os.listdir(OUT)))
