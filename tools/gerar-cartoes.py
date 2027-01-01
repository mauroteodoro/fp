# Gera a arte vetorial de cada cartão (assets/cartoes/arte/*.svg).
# Uso: python3 tools/gerar-cartoes.py . <pasta com simple-icons, payment-icons e logos-bancos-br> <imagem do Santander Free>
# Cada arte sai na orientação do cartão de verdade: 428 x 270 a deitada, 360 x 570 a em pé.
# A bandeira vai marcada com id="bandeira"; para cada arte sai também a mesma SEM a bandeira
# (<nome>-sem.svg) e a vaga dela em app/js/ui/cartoes-vagas.js, para trocar de bandeira sem redesenhar.
# Depende de fontTools, numpy, opencv e das fontes em FD.
import sys, re, os, random, math, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

REPO, NPM = sys.argv[1:3]
FREE = sys.argv[3] if len(sys.argv) > 3 else None  # sem a foto, o Santander Free fica como está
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
    """O chip de contato, igual em todos: 11,6 x 8,9 mm no tamanho do cartão, como nas fotos. (x, y, w, h) diz só onde fica o centro."""
    cx, cy = x + w / 2, y + h / 2
    kx, ky = (59 / 34, 77 / 40) if vertical else (58 / 40, 44.5 / 34)   # em pé a arte tem 6,67 pontos por mm; deitada, 5
    x, y = (cx - 17 * kx, cy - 20 * ky) if vertical else (cx - 20 * kx, cy - 17 * ky)
    a, b = ('#f1f1ee', '#abacaa') if metal == 'prata' else ('#98999b', '#909193') if metal == 'cinza' else ('#f4e4c2', '#d2b684') if metal == 'champanhe' else ('#f4dd95', '#c9a24c')
    i = f'chip-{metal}'
    giro = ' transform="translate(34 0) rotate(90)"' if vertical else ''
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({kx:.4f} {ky:.4f})"><defs>{grad(i, [(0, a), (.6, b), (1, a)])}</defs><g{giro}>'
            f'<rect x=".3" y=".3" width="39.4" height="33.4" rx="5.4" fill="url(#{i})" stroke="#000" stroke-opacity=".38" stroke-width=".6"/><path d="M0 11.3H13V22.7H0M13 11.3V0M13 4.500H27V0M14 34V29.500H27M27 4.500V29.500M27 11.3H40M27 22.7H40" fill="none" stroke="#000" stroke-opacity=".5" stroke-width=".8"/></g></g>')

def onda(x, y, h, cor='#fff', op=1):
    """Pagamento por aproximação: quatro arcos; (x, y) é o centro do conjunto, h a altura do maior."""
    R = h / 1.3; arcos = []
    for j, q in enumerate((.3, .53, .77, 1)):
        r = R * q; a = math.radians(40)
        cx = x - R * .62
        arcos.append(f'M{f2(cx + r*math.cos(a))} {f2(y - r*math.sin(a))}A{f2(r)} {f2(r)} 0 0 1 {f2(cx + r*math.cos(a))} {f2(y + r*math.sin(a))}')
    return f'<path d="{"".join(arcos)}" fill="none" stroke="{cor}" stroke-opacity="{op}" stroke-width="{f2(h*.095)}" stroke-linecap="round"/>'

VAGA = []   # [x, y, w, h] da bandeira da arte que está sendo desenhada
def bandeira(svg, x, y, w, h, nivel=''):
    """Marca o que é bandeira (e o nível escrito junto dela), para a versão sem bandeira e para a vaga."""
    VAGA[:] = [x, y, w, h]
    return f'<g id="bandeira">{svg}{nivel}</g>'

def master(cx, cy, r, modo='cor', empilhado=False):
    """O símbolo da Mastercard, sempre igual: colorido ou prata, sem o nome escrito
    (conferido em 25/dez/2026 nas fotos oficiais: nenhum destes cartões traz "mastercard").
    Dois círculos lado a lado; um sobre o outro só onde o cartão real é assim (PicPay)."""
    r = 27 if RAIO[0] == 'deitado' else 35  # medido nas fotos dos bancos: 20,5% da largura deitado, 32% em pé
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
    if empilhado: s = f'<g transform="rotate(90 {cx} {cy})">{s}</g>'
    l, h = (r, r + d) if empilhado else (r + d, r)
    return bandeira(s, cx - l, cy - h, 2 * l, 2 * h)

RAIO = ['deitado']

VISA_D = re.search(r'class="cc-visa"[^>]*><path d="([^"]+)"', open(f'{REPO}/app/js/ui/cartao-visual.js').read()).group(1)
def visa(x, y, w, fill='#fff', nivel=None, nivel_fonte='r', nx=None):
    """(x, y): canto de cima à esquerda da palavra VISA."""
    h = w * 7.6 / 24
    s = f'<svg x="{x}" y="{f2(y)}" width="{w}" height="{f2(h)}" viewBox="0 8.2 24 7.6" overflow="visible"><path fill="{fill}" d="{VISA_D}"/></svg>'
    return bandeira(s, x, y, w, h, T(nivel, x + w, y + h + w * .19, w * .185, nivel_fonte, fill, 0, 'end') if nivel else '')

def junto(b, nivel):
    """Põe o nível escrito junto da bandeira: trocou a bandeira, ele sai com ela."""
    return b[:-4] + nivel + '</g>'

def arquivo(caminho):
    s = open(caminho).read()
    s = re.sub(r'<\?xml.*?\?>|<!--.*?-->|<desc>.*?</desc>|<title>.*?</title>', '', s, flags=re.S)
    vb = re.search(r'viewBox="([^"]+)"', s).group(1)
    miolo = s[s.index('>', s.index('<svg')) + 1:s.rindex('</svg>')]
    return vb, miolo

def marca(nome, x, y, w, fill='#fff'):
    """Logotipo oficial de tools/<nome>.svg: (x, y) no canto de cima à esquerda, na largura w."""
    vb, m = arquivo(f'{REPO}/tools/{nome}.svg')
    _, _, vw, vh = [float(v) for v in vb.split()]
    return f'<svg x="{f2(x)}" y="{f2(y)}" width="{f2(w)}" height="{f2(w * vh / vw)}" viewBox="{vb}" fill="{fill}">{m}</svg>'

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
    return marca('santander-nome', x, y, w, cor)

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

VAGAS = {}
def sem_bandeira(s):
    """Tira o grupo da bandeira, com tudo o que tem dentro."""
    i = s.find('<g id="bandeira">')
    if i < 0: return s
    fundo_, j = 0, i
    for m in re.finditer(r'<g\b[^>]*?(/?)>|</g>', s[i:]):
        fundo_ += 0 if m.group(1) else -1 if m.group(0) == '</g>' else 1
        if not fundo_: j = i + m.end(); break
    return s[:i] + s[j:]
def salva(nome, W, H, corpo, defs=''):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W*2}" height="{H*2}" viewBox="0 0 {W} {H}" text-rendering="geometricPrecision" shape-rendering="geometricPrecision"><defs>{defs}</defs>{corpo}</svg>'
    open(f'{OUT}/{nome}.svg', 'w').write(s)
    tem = 'id="bandeira"' in s
    if tem: open(f'{OUT}/{nome}-sem.svg', 'w').write(sem_bandeira(s))
    vaga = VAGA[:] if tem else ([300, 222, 98, 30] if W > H else [222, 500, 104, 34])
    x, y, w, h = vaga
    # [em pé?, traz bandeira?, x, y, largura e altura em % do cartão]
    VAGAS[nome] = [int(H > W), int(tem), *[round(v, 2) for v in (x / W * 100, y / H * 100, w / W * 100, h / H * 100)]]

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
    """Em pé, como se lê: diagonais escuras e o "SX" enorme no meio."""
    W, H = 360, 570
    c = R('#e2231a', W, H) + '<path fill="#121c24" d="M360 120V399L259 257ZM126 570H0V373Z"/>'
    c += chama(30, 22, 52, '#fff') + chip(180, 55, 58, 78, 'prata', 'pads', True) + onda(322, 47, 44)
    c += T('S', 90, 319, 149, 'b', '#fff', larg=77) + T('X', 173, 319, 149, 'b', '#121c24', larg=93)
    c += visa(212, 500, 118, '#fff')
    salva('santander-sx', W, H, c)
def premium(nome, texto, base, veio, logo_cor, bandeira, larg, chip_metal='prata', chip_estilo='pads'):
    d = grad('f', [(0, base[0]), (1, base[1])], 0, 0, 1, 1) + grad('p', METAL_PRATA, 0, 0, 0, 1)
    c = R('url(#f)') + (riscos(900, 428, 270, '#fff', veio, 3) if veio else '')
    c += santander(31.5, 25.5, 142, logo_cor) + chip(44, 91, 58, 44, chip_metal, chip_estilo)
    c += onda(388, 113, 34, logo_cor) + T(texto, 214, 119, 15.5, 's', logo_cor, 9, 'middle', larg=larg) + bandeira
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
    c += onda(385, 108, 34) + master(366, 222, 25, 'cinza')
    salva('santander-aadvantage', 428, 270, c, d)


def santander_free():
    """A pintura da foto do banco, separada em tons: cada tom vira uma mancha de curvas."""
    W, H = 360, 570
    import numpy as np, cv2, potrace
    from PIL import Image
    im = Image.open(FREE).convert('RGBA'); a = np.array(im)
    ys, xs = np.where(a[..., 3] > 200); im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    fundo_ = Image.new('RGBA', im.size, (0, 0, 0, 255)); fundo_.alpha_composite(im)
    K = 3; m = cv2.resize(np.array(fundo_.convert('RGB')), (W * K, H * K), interpolation=cv2.INTER_CUBIC)
    m = cv2.bilateralFilter(m, 9, 30, 5)
    # o que é chama, chip e ondas sai daqui: são desenhados por cima
    m[:int(H * K * .155), :int(W * K * .47)] = 0; m[:int(H * K * .155), :int(W * K * .7)] = 0
    x0, x1, y0, y1 = [int(v) for v in (W * K * .48, W * K * .69, H * K * .09, H * K * .26)]; m[y0:y1, x0:x1] = 0
    br = (m.min(-1) > 120) & (np.arange(H * K)[:, None] < H * K * .26); m[cv2.dilate(br.astype(np.uint8), np.ones((9, 9))) > 0] = 0
    px = m.reshape(-1, 3).astype(np.float32); cor_ = px[px.max(1) > 45]
    cv2.setRNGSeed(5); amostra = cor_[np.random.RandomState(5).choice(len(cor_), 30000)]
    _, _, centros = cv2.kmeans(amostra, 6, None, (3, 40, .5), 3, cv2.KMEANS_PP_CENTERS)
    centros = np.vstack([[0, 0, 0], centros]); centros = centros[np.argsort(centros.sum(1))]
    rot = np.argmin(((px[:, None] - centros[None]) ** 2).sum(-1), 1).reshape(H * K, W * K)
    c = R('#000', W, H); n = lambda v: f'{v:.1f}'.removesuffix('.0').replace('0.', '.', 1) if abs(v) < 1 else f'{v:.1f}'.removesuffix('.0')
    for j in range(1, len(centros)):
        # do escuro ao claro, cada mancha leva também o que fica por cima: não sobra fresta
        msk = cv2.medianBlur((rot >= j).astype(np.uint8), 5) > 0; d = ''
        for cu in potrace.Bitmap(~msk).trace(turdsize=90, alphamax=1.2, opttolerance=2):
            at = [round(cu.start_point.x / K, 1), round(cu.start_point.y / K, 1)]; d += f'M{n(at[0])} {n(at[1])}'
            for g in cu.segments:   # em coordenadas relativas, que ocupam a metade
                pts = [(round(v.x / K, 1), round(v.y / K, 1)) for v in ((g.c, g.end_point) if g.is_corner else (g.c1, g.c2, g.end_point))]
                if g.is_corner: d += 'l' + ' '.join(f'{n(x)} {n(y)}' for x, y in ((pts[0][0] - at[0], pts[0][1] - at[1]), (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])))
                else: d += 'c' + ' '.join(f'{n(x - at[0])} {n(y - at[1])}' for x, y in pts)
                at = pts[-1]
            d += 'z'
        c += '<path fill="#%02x%02x%02x" fill-rule="evenodd" d="%s"/>' % (*[int(v) for v in centros[j]], re.sub(r' -', '-', d))
    c += chama(30, 30, 56, '#ea1d25') + chip(181, 59, 58, 77, 'prata', 'pads', True) + onda(278, 97, 48)
    salva('santander-free', W, H, c)
# ---------------- Bradesco ----------------
# os cartões da página oficial do banco saem de tools/gerar-bradesco.py


# ---------------- Caixa ----------------

# ---------------- Itaú ----------------
def nivel_master(cx, cy, r, modo, texto, cor='#fff'):
    """O símbolo com o nível do cartão embaixo ("platinum", "black"), como nos cartões do Itaú."""
    return master(cx, cy, r, modo) + T(texto, cx, cy + 73, 24, 'r', cor, 0, 'middle')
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
    c += nivel_master(84, 76, 34, 'cinza', 'black', '#8d8e91') + chip(172, 44, 62, 79, 'prata', 'pads', True)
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
    c = R('url(#f)', W, H) + nivel_master(97, 83, 34, 'cor', 'platinum', '#fff')
    c += chip(183, 70, 57, 74, 'prata', 'pads', True) + f'<g transform="rotate(-90 318 101)">{T("Uniclass", 318, 112, 33, "r", "#fff", .4, "middle")}</g>'
    c += itau(61, 386, 130, '#fff', '#0433a8')
    salva('itau-uniclass', W, H, c, grad('f', [(0, '#0637ae'), (1, '#032c97')], 0, 0, 1, 1))
def azul():
    W, H = 360, 570
    d = (grad('f', [(0, '#b5d0e0'), (.3, '#dde5e8'), (1, '#eef0ea')], 0, 0, 1, .12, False) + radial('l', [(0, '#fff'), (.2, '#cfe4ff', .8), (1, '#cfe4ff', 0)], 64, 50, 46, .4))
    c = R('url(#f)', W, H) + nivel_master(80, 80, 34, 'cinza', 'skyline', '#86888c')
    c += chip(181, 61, 57, 74, 'prata', 'pads', True) + onda(266, 98, 32, '#9a9c9f')
    c += T('Azul', 25, 541, 55, 's', '#14224a', 0, larg=116)
    mapa = [(10,0,9,6),(20,2,10,7),(0,8,12,9),(13,9,13,10),(27,10,12,8),(6,18,9,7),(16,20,14,9),(31,19,8,8),(22,30,10,7),(17,37,8,6),(12,18,4,5),(33,1,5,5),(28,38,5,5)]
    c += ''.join(f'<rect x="{155+x}" y="{497+y}" width="{w-1}" height="{h-1}" fill="#14224a"/>' for x, y, w, h in mapa)
    c += itau(283, 488, 59, '#1b2457')
    salva('itau-azul', W, H, c, d)
def pda():
    W, H = 360, 570
    c = R('#121213', W, H) + nivel_master(80, 80, 34, 'cinza', 'black', '#d2d3d5') + chip(180, 60, 57, 73, 'prata', 'pads', True) + onda(272, 96, 34)
    c += '<g fill="none" stroke="#fff" stroke-width="1.7"><path d="M31 509C29 476 50 438 71 439C90 440 101 474 97 489C91 512 50 517 31 509Z"/><path d="M65 509C62 494 79 466 100 468C118 470 133 494 130 508C118 518 79 517 65 509Z"/></g>'
    c += T('Pão de Açúcar', 24, 538, 17, 'wi', '#fff', 0, larg=112) + itau(290, 494, 52, '#f2f2f2', '#141415')
    salva('itau-pda', W, H, c)
def worldlegend():
    r = random.Random(4)
    pontos = ''.join(f'<circle cx="{r.uniform(0,428):.1f}" cy="{r.uniform(0,270):.1f}" r="{r.choice([.4,.5,.6,.7,.8,1.1,1.6])}" fill="{r.choice(["#8d8d8a","#6f6f6d","#b0b0ac","#fff"])}"/>' for _ in range(1300))
    c = R('#dcdcd8') + pontos + T('the', 46, 37, 17, 'r', '#55565a') + T('world legend', 46, 53, 17, 'b', '#55565a', 0, larg=117)
    c += chip(46, 91, 55, 43) + itau(338, 24, 38, '#6d6e72', '#fff') + '<path stroke="#d9632c" stroke-width="1.6" d="M307 72h99"/>' + T('Personnalité', 357, 94, 17, 'r', '#55565a', 0, 'middle', larg=100)
    c += master(366, 222, 25, 'cinza')
    salva('itau-worldlegend', 428, 270, c)

# ---------------- Nubank, Inter ----------------
def nu(x, y, w, fill):
    return si('nubank', x, f2(y - w*.22), w, w, fill)
NU_PRATA = [(0, '#dcdade'), (.5, '#b9b6bf'), (1, '#d8d5dc')]
def roxinho():
    W, H = 360, 570
    d = grad('f', [(0, '#8248bd'), (.45, '#7c3fba'), (.8, '#6430a3'), (1, '#4b2189')], 30, 0, 250, 570, True) + grad('n', NU_PRATA, 0, 0, 1, .4)
    c = R('url(#f)', W, H) + master(99, 82, 34, 'cor') + chip(191, 60, 57, 76, 'prata', 'curva', True) + nu(39, 452, 104, 'url(#n)')
    salva('nubank-roxinho', W, H, c, d)
def ultravioleta():
    """Quase preto no alto, violeta embaixo, como na página do banco."""
    W, H = 360, 570
    d = grad('f', [(0, '#1b0b38'), (.3, '#2f1160'), (.65, '#4f1b8d'), (.88, '#5f22a6'), (1, '#55209a')], 250, 0, 110, 570, True) + grad('n', NU_PRATA, 0, 0, 1, .4)
    c = R('url(#f)', W, H) + chip(191, 60, 57, 76, 'prata', 'curva', True) + nu(39, 452, 104, 'url(#n)')
    salva('nubank-ultravioleta', W, H, c, d)
def croma():
    """Metal areia, deitado, com o nu em degradê roxo (foto do cartão, 2026)."""
    d = grad('f', [(0, '#a5988a'), (.35, '#b9ac9d'), (.6, '#a89a8a'), (1, '#9a8b7b')], 0, 0, 1, 1) + grad('n', [(0, '#8a5fc8'), (.45, '#4c1f85'), (.7, '#7d4fc0'), (1, '#3a1466')], 0, 0, 1, .5)
    c = R('url(#f)') + riscos(500, 428, 270, '#fff', .05, 21) + riscos(400, 428, 270, '#4a3f33', .05, 22)
    c += nu(18, 23, 92, 'url(#n)') + master(360, 49, 25) + chip(324, 135, 58, 44)
    salva('nubank-croma', 428, 270, c, d)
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
    c += logo(REVOLUT, 25, 24, 126, 30, '#b9bbbf') + chip(48, 89, 54, 41) + master(366, 222, 25, 'cinza')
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
def PP_ALTO(cor):
    """Chip e aproximação, no mesmo lugar em todos os cartões do PicPay."""
    return chip(196.5, 45.5, 59, 77, 'prata', 'pads', True) + onda(331, 33, 30, cor)
def pp_platinum():
    W, H = 360, 570
    d = grad('f', [(0, '#10cf78'), (.5, '#0fdb86'), (1, '#0bbd70')], 0, 0, .6, 1)
    c = R('url(#f)', W, H) + T('platinum', 34, 91, 24, 'r', '#0a3a22') + PP_ALTO('#0a5233')
    c += picpay(33, 527, 140, '#0a3a22') + master(283, 496, 34, 'cor')
    salva('picpay-platinum', W, H, c, d)
def pp_card():
    """O verde do dia a dia, da foto da página do banco: traz "gold" no alto."""
    W, H = 360, 570
    d = grad('f', [(0, '#35bd80'), (.5, '#2fb67c'), (1, '#28a56e')], 0, 0, .6, 1)
    c = R('url(#f)', W, H) + T('gold', 34, 91, 24, 'r', '#c9efdd') + PP_ALTO('#d3f2e3')
    c += picpay(33, 527, 140, '#eef8f3') + master(283, 496, 34, 'cor')
    salva('picpay-card', W, H, c, d)
# C6, Next, XP e Rico: a partir das imagens dos próprios apps na App Store (dez/2026).
def c6_carbon():
    W, H = 360, 570
    d = grad('f', [(0, '#1c1c1e'), (.5, '#141416'), (1, '#1a1a1c')], 0, 0, 1, 1)
    d += '<pattern id="trama" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.5" height="2.5" fill="#fff" fill-opacity=".035"/></pattern>'
    c = R('url(#f)', W, H) + R('url(#trama)', W, H)
    c += T('Carbon', 28, 45, 21, 's', '#e9e9ea') + T('Black', 101, 45, 21, 'sr', '#c4c5c7')
    c += chip(182, 57, 52, 71, 'prata', 'pads', True) + onda(268, 92, 32, '#e4e5e7')
    c += logo(arquivo(f'{REPO}/tools/c6bank-logo.svg'), 176, 472, 157, 41, '#a9abaf') + master(83, 494, 34, 'prata')
    salva('c6-carbon', W, H, c, d)
def marca_next(x, y, w): return logo(arquivo(f'{REPO}/tools/next-logo.svg'), x, y, w, 46, '#fff')
def next_visa():
    """O contorno do símbolo do next atravessa o cartão inteiro; chip e Visa embaixo."""
    W, H = 360, 570
    pts = [(.28, .16), (.86, .47), (.89, .25), (.10, .94)]
    c = R('#12ff63', W, H) + marca_next(24, 19, 98)
    c += '<path d="M' + 'L'.join(f'{f2(x * W)} {f2(y * H)}' for x, y in pts) + 'Z" fill="none" stroke="#0b0b0b" stroke-width="16" stroke-linejoin="round"/>'
    c += chip(131, 428, 59, 78, 'prata', 'pads', True) + visa(221, 506, 118, '#fff')
    salva('next-visa', W, H, c)
def xp_one():
    # o Infinite One, do print do app da XP que ele mandou: cinza claro em dobras
    d = grad('b', [(0, '#a4a4a5'), (1, '#b4b4b5')], 0, 0, 1, 1)
    c = R('url(#b)') + '<path d="M118 0H333.5L245 113.5Z" fill="#d5d5d6"/>'
    c += '<path d="M118 0L266 133.5L169 270H0V0Z" fill="#000" fill-opacity=".07" transform="translate(3 0)"/>'
    c += '<path d="M0 0H118L266 133.5L169 270H0Z" fill="#dededf"/>'
    vb, m = arquivo(f'{REPO}/assets/bancos/icones/xp.svg')
    c += f'<svg x="22" y="23" width="25" height="25" viewBox="{vb}">{m}</svg>'
    c += '<path d="M54 27v18" stroke="#151515" stroke-width="1.2"/>' + T('Infinite One', 62, 40.5, 14.5, 'sr', '#151515')
    c += junto(visa(344, 206, 56, '#151515'), T('Infinite', 400, 235, 11, 'sr', '#151515', 0, 'end'))
    salva('xp-one', 428, 270, c, d)
def rico_visa():
    """O cartão físico, das fotos da Rico: azul mais aceso embaixo à esquerda."""
    W, H = 360, 570
    d = grad('f', [(0, '#3a4a9e'), (.5, '#303f88'), (1, '#28356f')], 0, 420, 360, 200, True) + grad('p', METAL_PRATA)
    c = R('url(#f)', W, H) + junto(visa(38, 59, 126, 'url(#p)'), T('Infinite', 164, 119, 25, 'r', '#c3c7d6', 0, 'end'))
    c += chip(199.5, 41.5, 58, 77, 'prata', 'pads', True) + onda(298, 79, 44, '#e6e8ef')
    c += logo(arquivo(f'{REPO}/tools/rico-logo.svg'), 8, 440, 252, 108, '#ff5200')
    salva('rico-visa', W, H, c, d)
# Ourocard (Banco do Brasil): os quatro da imagem que ele mandou
def ourocard(nome, fundo_def, ouro, linha, nivel=None):
    W, H = 360, 570
    d = fundo_def + grad('o', [(0, ouro[0]), (.35, ouro[1]), (.55, ouro[2]), (.75, ouro[0]), (1, ouro[1])], 0, 0, 1, .4)
    vb, m = arquivo(f'{REPO}/assets/bancos/icones/bb.svg')
    m = re.sub(r'<rect[^>]*/>', '', m)
    azul = nome == 'ourocard'   # no amarelo, o símbolo azul do banco; nos metais, o dourado
    tinta = '#465EFF' if azul else 'url(#o)'
    m = m.replace('#465EFF', tinta)
    c = R('url(#f)', W, H) + f'<svg x="26" y="26" width="62" height="62" viewBox="90 90 332 332">{m}</svg>'
    c += logo(arquivo(f'{REPO}/tools/ourocard-logo.svg'), 213, 39, 128, 34, tinta)
    pontos = ' '.join(f2(v) for v in linha)
    c += f'<g transform="scale({360/286:.5f})"><path d="M{f2(linha[0])} {f2(linha[1])}L{f2(linha[2])} {f2(linha[3])}Q{f2(linha[4])} {f2(linha[5])} {f2(linha[6])} {f2(linha[7])}L{f2(linha[8])} {f2(linha[9])}" fill="none" stroke="url(#o)" stroke-width="1.7"/></g>'
    c += chip(124, 434.5, 52, 71, 'champanhe', 'pads', True)
    if nivel: c += visa(225, 488, 112, 'url(#o)', nivel)
    else: c += visa(206, 506, 130, tinta)
    salva(f'bb-{nome}', W, H, c, d)
def ourocards():
    ouro = ('#8a6a33', '#a8854a', '#9a7638')   # no fundo claro o dourado claro sumia
    ourocard('ourocard', grad('f', [(0, '#fcfc30'), (1, '#fcfc30')]), ouro, (0, 357, 150, 257, 170, 247, 189, 257, 286, 323))
    ourocard('gold', grad('f', [(0, '#ffeccc'), (.45, '#ffeccc'), (1, '#d5bd94')], 0, 0, .9, 1), ouro, (0, 323, 14, 334, 24, 340, 35, 333, 286, 182), 'Gold')
    claro = ('#c2a66c', '#e6d5ac', '#fbf4de')
    ourocard('platinum', grad('f', [(0, '#9aa7ae'), (.55, '#d3d7db'), (1, '#d3d7db')], 0, 0, 0, 1), ('#6f5a24', '#8f7638', '#7d672d'), (0, 185, 73, 137, 88, 128, 103, 137, 286, 256), 'Platinum')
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

# ---------------- BTG Pactual ----------------
# Medidas tiradas da imagem do cartão no app do BTG (o cartão tem 1155 px de largura nela).
BTG_D = re.search(r'<path[^>]*?\sd="([^"]+)"', open(f'{REPO}/assets/bancos/icones/btg.svg').read()).group(1)
# "pactual", letra por letra, em traço de espessura única como no logotipo
PACTUAL = ('M861 549V418C861 366 879 343 924 343S987 366 987 418 969 493 924 493 861 470 861 418'
           'M1034 344H1074C1121 344 1141 364 1141 412V448M1141 448C1141 413 1123 403 1083 403S1025 413 1025 448 1043 493 1083 493 1141 483 1141 448'
           'M1286 344H1253C1203 344 1182 368 1182 418S1203 493 1253 493H1286M1321 295V440C1321 479 1337 493 1372 493H1396M1321 344H1396'
           'M1429 336V432C1429 475 1447 493 1486 493S1543 475 1543 432V336'
           'M1591 344H1633C1680 344 1700 364 1700 412V448M1700 448C1700 413 1682 403 1642 403S1584 413 1584 448 1602 493 1642 493 1700 483 1700 448'
           'M1745 274V501')
def btg_logo(x, y, w, cor):
    """O logotipo inteiro, na horizontal: (x, y) é o canto de cima à esquerda, w a largura."""
    k = w / 1711  # largura do logotipo no traçado
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({k:.5f}) translate(-43.5 -53.5)"><g transform="translate(377 386.7) scale(2.2745) translate(-238.35 -255.67)">'
            f'<path fill="{cor}" fill-rule="evenodd" d="{BTG_D}"/></g><path fill="none" stroke="{cor}" stroke-width="16.5" d="{PACTUAL}"/></g>')
def btg_frente(cor_onda):
    """Chip e aproximação, no mesmo lugar em todos os cartões do BTG."""
    return chip(50, 97, 55, 41) + onda(127, 117, 28, cor_onda)
def btg(nome, cores, cor, cor_onda):
    """Gold e Platinum: o arco grande some para a esquerda e passa por trás da bandeira."""
    k = 428 / 1155
    X, Y = lambda v: (v - 67) * k, lambda v: (v - 45) * k
    forca = [(620, 0), (634, .01), (695, .042), (767, .088), (844, .152), (921, .24), (992, .335), (1054, .41), (1101, .455), (1141, .5)]
    d = grad('f', [(0, cores[0]), (1, cores[1])], 0, 0, 1, 0) + grad('arco', [(f2((x - 620) / 521), cor, o) for x, o in forca], f2(X(620)), 0, f2(X(1141)), 0, True)
    c = R('url(#f)') + f'<circle cx="{f2(X(843.7))}" cy="{f2(Y(410.5))}" r="{f2(297.2*k)}" fill="none" stroke="url(#arco)" stroke-width="{f2(5.8*k)}"/>'
    c += btg_logo(X(630.9), Y(323.4), 427.75 * k, cor) + btg_frente(cor_onda) + master(366, 222, 25)
    salva(nome, 428, 270, c, d)
def btg_black():
    # no lugar do arco, uma lente azul que acende para a direita
    d = grad('l', [(0, '#061c2d'), (.12, '#051e31'), (.5, '#06253b'), (.78, '#072f4a'), (1, '#0c3a5c')], 246, 0, 402, 0, True)
    c = R('#061c2d') + '<circle cx="288.5" cy="135" r="113.5" fill="url(#l)"/>'
    c += btg_logo(209, 103.2, 158.5, '#bccde9') + btg_frente('#5b6b7a') + master(366, 222, 25, 'cinza')
    salva('btg-black', 428, 270, c, d)
def btg_ultrablue():
    # azul escovado: claro numa faixa que desce da direita para a esquerda, escuro no canto de baixo
    d = (grad('f', [(0, '#0f2b53'), (.2, '#153869'), (.42, '#28508a'), (.55, '#1f457b'), (.7, '#103160'), (.82, '#091f41'), (1, '#061a36')], 0, 0, 206, 388, True)
         + grad('e', [(0, '#0a2348', .55), (1, '#0a2348', 0)], 0, 0, 110, 0, True))
    c = R('url(#f)') + R('url(#e)') + riscos(900, 428, 270, '#a9c8f5', .085, 11) + riscos(450, 428, 270, '#020c1e', .16, 12)
    c += T('Ultrablue', 45, 57, 17, 'sr', '#e3eaf6', 0, larg=67) + btg_logo(269, 31.5, 139.5, '#dbe6f8')
    c += btg_frente('#e3eaf6') + master(366, 222, 25, 'cinza')
    salva('btg-ultrablue', 428, 270, c, d)

# ---------------- Neon, Agibank, BMG e Pan ----------------
# Medidas tiradas das imagens dos próprios bancos (apps na App Store e sites, dez/2026).
NEON = arquivo(f'{REPO}/tools/neon-logo.svg')
def neon_card():
    """O cartão de plástico: verde-água em cima, azul embaixo, com o nome quase na borda."""
    W, H = 360, 570
    d = grad('f', [(0, '#00d9ca'), (.22, '#00cfcd'), (.5, '#00a9d0'), (.78, '#007fc8'), (1, '#0066c0')], 150, 0, 210, 570, True)
    c = R('url(#f)', W, H) + visa(36, 74, 98, '#fff', 'Gold') + chip(176, 53, 52, 71, 'prata', 'pads', True) + onda(272, 88, 34, '#fff')
    c += logo(NEON, 24, 462, 312, 78, '#fff')
    salva('neon-gold', W, H, c, d)
def neon_virtual():
    d = grad('f', [(0, '#12f0ee'), (.3, '#17c0ec'), (.62, '#1a86e4'), (1, '#0b58c4')], 30, 280, 330, -40, True)
    c = R('url(#f)') + logo(NEON, 25, 48.5, 146, 33.7, '#fff') + chip(30, 112, 52, 40) + onda(111, 132, 28, '#fff') + visa(332, 215, 72, '#fff')
    salva('neon-virtual', 428, 270, c, d)

AGI = arquivo(f'{REPO}/assets/bancos/icones/agibank.svg')
def agi(nome, cores):
    d = grad('f', cores, 428, 0, 90, 330, True)
    c = R('url(#f)') + chip(30, 95, 56, 41, 'ouro') + onda(111, 115, 29, '#fff') + master(366, 222, 25)
    vb, m = AGI
    c += logo((vb, m.replace('#0068ff', '#fff')), 314, 32, 72, 52)
    salva(nome, 428, 270, c, d)

BMG_D = re.findall(r'<path[^>]*?\sd="([^"]+)"', open(f'{REPO}/assets/bancos/icones/bmg.svg').read())
def bmg_marca(x, y, k, cor_a, cor_b):
    """As duas peças do símbolo: (x, y) é o canto de cima à esquerda, k a escala."""
    return (f'<g transform="translate({f2(x)} {f2(y)}) scale({k:.4f}) translate(-160 -106.67)"><path fill="{cor_a}" d="{BMG_D[1]}"/>'
            f'<path fill="{cor_b}" d="{BMG_D[0]}"/></g>')
def elo_novo(x, y, w):
    """A marca nova da Elo, prateada, medida no cartão do BMG: (x, y) é o canto de cima à esquerda."""
    d = ('M44 222H136A190 192 0 0 1 506 296H212A118 120 0 0 0 425 326L482 380A190 192 0 0 1 134 296H44Z M212 222H428A118 120 0 0 0 212 222Z'
         'M555 66H639V367H781V446H630A75 75 0 0 1 555 371Z M1172 222H1262V296H1172A192 192 0 1 1 1172 222Z M1097 257A114 114 0 1 0 869 257A114 114 0 0 0 1097 257Z')
    g = grad('elo', [(0, '#d8d5d6'), (.24, '#cbdde5'), (.45, '#9fb3bd'), (.62, '#b9bdc1'), (.9, '#cfccd3'), (1, '#c8d9e3')], 44, 0, 1262, 0, True)
    mais = ''.join(T(l, lx, 550, 17.6, 's', '#fff', 0, 'middle') for l, lx in zip('MAIS', (277.1, 297.5, 312.6, 326.6)))
    return bandeira(f'<g transform="translate({x} {y}) scale({w/1218:.5f}) translate(-44 -66)"><defs>{g}</defs><path fill="url(#elo)" fill-rule="evenodd" d="{d}"/></g>', x, y, w, w * .315, mais)
def bmg(nome, base, brilho, cor_b, forca):
    W, H = 360, 570
    d = grad('m', [(0, brilho, 0), (.5, brilho, forca), (1, brilho, 0)], 0, 106, 0, 410, True)
    c = R(base, W, H) + bmg_marca(-16.5, -26.6, 1.955, 'url(#m)', 'url(#m)')
    c += chip(180, 63, 52, 71, 'prata', 'pads', True) + onda(284, 99, 45, '#fff')
    c += bmg_marca(93, 217, .1722, '#fff', cor_b) + logo(arquivo(f'{REPO}/tools/bmg-nome.svg'), 134.5, 209, 131, 79.2)
    c += elo_novo(204.9, 484, 135.4)
    salva(nome, W, H, c, d)

PAN_D = re.findall(r'<path[^>]*?\sd="([^"]+)"', open(f'{REPO}/assets/bancos/icones/pan.svg').read())
def pan_marca(x, y, w, letra, quadrado):
    k = w / 149.6
    return f'<g transform="translate({x} {y}) scale({k:.4f}) translate(-181 -121)"><path fill="{letra}" d="{PAN_D[0]}"/><path fill="{quadrado}" d="{PAN_D[1]}"/></g>'
def pan(nome, cor, quadrado):
    W, H = 360, 570
    c = R(cor, W, H) + pan_marca(44, 44.6, 41, '#fff', quadrado) + chip(180, 61, 52, 71, 'prata', 'pads', True) + onda(272, 96, 34, '#fff') + master(98, 470, 34)
    salva(nome, W, H, c)
def pan_estelar():
    """Metade céu azul, metade noite estrelada, como no cartão de plástico."""
    W, H = 360, 570
    d = grad('f', [(0, '#00a4ec'), (.16, '#0093da'), (.36, '#0068a6'), (.52, '#033a62'), (.68, '#0a2136'), (1, '#0b1119')], 0, 0, 360, 0, True)
    r = random.Random(23); p = []
    for _ in range(330):   # poeira de estrelas, mais densa do lado da noite
        x = 360 - abs(r.gauss(0, 95)); y = r.uniform(0, H)
        if x > 120: p.append(f'<circle cx="{f2(x)}" cy="{f2(y)}" r="{f2(r.uniform(.3, 1.05))}" fill="{r.choice(["#fff", "#cfe6ff", "#ffe2bd"])}" opacity="{f2(r.uniform(.25, .85))}"/>')
    d += radial('b', [(0, '#fff', .9), (.1, '#d9ecff', .5), (.35, '#8cc4f5', .14), (1, '#8cc4f5', 0)], 0, 0, 16)
    raios = 'M0-15Q.25-.25 15 0 .25.25 0 15-.25.25-15 0-.25-.25 0-15Z'
    for x, y, k in ((317, 339, 1.15), (234, 370, 1.2), (213, 290, .9), (280, 176, .9), (281, 234, 1), (262, 246, .5), (326, 141, .7), (302, 218, .45), (190, 330, .45), (247, 222, .4), (346, 48, .6), (276, 20, .5), (335, 455, .8), (296, 418, .5)):
        p.append(f'<g transform="translate({x} {y}) scale({k})"><circle r="16" fill="url(#b)"/><path d="{raios}" fill="#fff" opacity=".6"/><path d="{raios}" transform="rotate(45) scale(.5)" fill="#fff" opacity=".5"/><circle r="1.7" fill="#fff"/></g>')
    c = R('url(#f)', W, H) + ''.join(p) + chip(180, 61, 52, 71, 'prata', 'pads', True) + onda(272, 96, 34, '#fff')
    c += pan_marca(26, 436, 59, '#fff', '#fff') + master(275, 487, 34)
    salva('pan-estelar', W, H, c, d)

# ---------------- PJ simples e alta renda (dez/2026) ----------------
# PJ: apps Inter Empresas, Itaú Empresas e PicPay Empresas na App Store e página do Nu Empresas.
# Alta renda: um por banco, sempre no fim da lista do banco.
FINA = {  # letras finas do "empresas" e do "prime" do Inter: traço único, x-altura 40
    'e': (39, 'M1.8 19H37.6C37 8.4 29.4 1.8 19.8 1.8 9.5 1.8 1.8 9.5 1.8 20S9.5 38.2 19.8 38.2C27.5 38.2 33.6 34.5 36.6 28.4'),
    'm': (44.6, 'M1.8 1.8V38.2M1.8 14C1.8 6 6.5 1.8 12.3 1.8S22.3 6 22.3 13V38.2M22.3 13C22.3 6 27 1.8 32.6 1.8S42.8 6 42.8 13V38.2'),
    'p': (37.8, 'M1.8 1.8V51M1.8 20C1.8 9.5 9 1.8 19 1.8S36 9.5 36 20 29 38.2 19 38.2 1.8 30.5 1.8 20'),
    'r': (15, 'M1.8 1.8V38.2M1.8 14C1.8 6 6 1.8 14.5 1.8'),
    's': (21, 'M19 1.8H11.5C6 1.8 2.8 4.6 2.8 9S6 15 10 18 19.4 24.4 19.4 29.8 16 38.2 10 38.2H1.8'),
    'a': (27, 'M3 10.6C4.4 5 8.4 1.8 14 1.8 21.5 1.8 25.2 6 25.2 14V38.2M25.2 28C25.2 21.6 20 17.5 13.5 17.5S1.8 21.6 1.8 28 7 38.2 13.5 38.2 25.2 34.4 25.2 28'),
    'i': (3.6, 'M1.8 1.8V38.2M1.8-10.2V-10.1')}
def fina(texto, x_fim, y_base, larg, cor):
    """(x_fim, y_base): fim da palavra e linha de base."""
    total = sum(FINA[c][0] for c in texto) + 6.4 * (len(texto) - 1); k = larg / total; x = 0; s = ''
    for c in texto:
        s += f'<path transform="translate({f2(x)} 0)" d="{FINA[c][1]}"/>'; x += FINA[c][0] + 6.4
    return f'<g transform="translate({f2(x_fim - larg)} {f2(y_base)}) scale({k:.4f}) translate(0 -40)" fill="none" stroke="{cor}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">{s}</g>'
def inter_logo(x, y, w, cor):
    """O leque e o nome juntos, como no cartão."""
    leque = 'M20.0 212.0L20.0 323.7L-95.7 323.7L-95.7 318.7L-36.4 318.7L-36.8 316.9L-94.3 305.1L-92.9 298.9L-34.7 310.9L-35.3 309.3L-89.0 286.0L-87.1 279.6L-32.5 301.6L-31.7 300.2L-79.3 263.8L-74.9 256.9L-26.8 292.6L-25.3 291.0L-62.4 242.2L-54.8 235.5L-16.7 281.0L-15.3 279.5L-35.7 223.7L-23.3 218.6L-2.5 272.9L-1.0 272.9L-1.0 212.0Z'
    return logo(('-96 185 554 141', INTER[1] + f'<path fill="{cor}" d="{leque}"/>'), x, y, w, f2(w * 141 / 554), cor)
def inter_empresas():
    d = grad('f', [(0, '#f3f0eb'), (.45, '#efeada'), (.8, '#ece2c4'), (1, '#e9dbb2')], 60, 0, 370, 270, True)
    c = R('url(#f)') + inter_logo(230, 31.5, 170, '#ec7a17') + fina('empresas', 392, 103, 97, '#a29a9f') + chip(46, 97, 56, 41)
    salva('inter-empresas', 428, 270, c + master(366, 222, 25), d)
def inter_prime():
    d = grad('f', [(0, '#101213'), (.45, '#1a1c1d'), (.66, '#4a4b4c'), (.8, '#2a2b2c'), (1, '#121314')], 0, 60, 428, 190, True)
    c = R('url(#f)') + inter_logo(234, 26, 166, '#fff') + fina('prime', 400, 93, 65, '#f1f1f1') + chip(56, 91, 58, 44)
    c += master(364, 212, 25)
    salva('inter-prime', 428, 270, c, d)
def itau_empresas():
    W, H = 360, 570
    c = R('#16204b', W, H) + master(90, 82, 34) + chip(184, 60, 52, 71, 'prata', 'pads', True) + onda(266, 96, 30, '#8b90a8')
    c += f'<g transform="rotate(-90 331 185)">{T("Empresas", 331, 185, 31, "r", "#fff", .3, larg=143)}</g>' + itau(61, 386, 130, '#fff', '#16204b')
    salva('itau-empresas', W, H, c)
def itau_black():
    W, H = 360, 570
    c = R('#0c0c0d', W, H) + nivel_master(97, 83, 34, 'cinza', 'black', '#a5a6a9') + chip(186, 60, 52, 71, 'prata', 'pads', True) 
    c += itau(79.5, 371, 85, '#fff', '#0c0c0d') + '<path stroke="#d9632c" stroke-width="2.4" d="M51 457h142"/>' + T('Personnalité', 122, 488, 24, 'r', '#fff', .3, 'middle', larg=142)
    salva('itau-black', W, H, c)
def nu_empresas():
    W, H = 360, 570
    d = grad('f', [(0, '#efedf2'), (.5, '#e6e2ea'), (1, '#dcd6e2')], 0, 0, .7, 1)
    c = R('url(#f)', W, H) + master(99, 82, 34, 'cor') + chip(191, 60, 57, 76, 'prata', 'curva', True)
    c += nu(39, 452, 104, '#6d2fb5') + T('business', 320, 483, 20, 's', '#7d47bd', .8, 'end', larg=112)
    salva('nubank-empresas', W, H, c, d)
def pp_empresas():
    W, H = 360, 570
    c = R('#203226', W, H) + PP_ALTO('#e9efea')
    c += picpay(32, 514, 142, '#fff') + T('Empresas', 103, 543, 23, 'r', '#dfe6e1', 0, 'middle', larg=98) + master(283, 496, 34, 'cor')
    salva('picpay-empresas', W, H, c)
def pp_black():
    W, H = 360, 570
    d = grad('f', [(0, '#0e0e0f'), (.42, '#131314'), (.62, '#2b2b2d'), (.8, '#161617'), (1, '#0d0d0e')], 0, 0, 1, .9)
    c = R('url(#f)', W, H) + T('black', 34, 91, 24, 'r', '#e4e4e5') + PP_ALTO('#cfd0d2')
    c += picpay(33, 527, 140, '#fff') + master(283, 496, 34, 'cinza')
    salva('picpay-black', W, H, c, d)
def bradesco_infinite():
    """Preto com três lâminas de luz, como no cartão."""
    d = grad('a', [(0, '#4a4a4c'), (1, '#1a1a1c')], 0, 0, 0, 1) + grad('b', [(0, '#1b1b1d'), (1, '#474749')]) + grad('c', [(0, '#5a5a5c'), (1, '#1d1d1f')]) + grad('p', METAL_PRATA, 0, 0, 0, 1)
    c = R('#050507') + '<path fill="url(#a)" d="M235 0H249L222 132Z"/><path fill="url(#b)" d="M328 11L428 77V97Z"/><path fill="url(#c)" d="M211 197L373 140L208 220Z"/>'
    c += bradesco(22, 17, 154, '#e9e9ea') + chip(52, 100, 56, 41) + onda(134, 121, 36, '#e9e9ea') + junto(visa(313, 201, 98, 'url(#p)'), T('Infinite', 411, 251, 15.5, 'r', '#e9e9ea', 0, 'end', larg=50))
    salva('bradesco-infinite', 428, 270, c, d)

# ---------------- Sicoob, Sicredi, Banrisul e Digio (25/12/2026) ----------------
# Medidas e cores tiradas das imagens dos cartões que os bancos divulgaram (Sicoob: linha em pé
# da Mastercard, 2024, e a de alta renda, 2026; Sicredi, Banrisul: linha de 2026; Digio: foto).
# Os símbolos são os oficiais do Open Finance; os nomes saíram das imagens (tools/<banco>-nome.svg).
OF = f'{NPM}/logos-bancos-br/package/logos/svg/'
nome_de = lambda banco: arquivo(f'{REPO}/tools/{banco}-nome.svg')
SICOOB = arquivo(OF + '02038232.svg')[1]; SICREDI = re.sub(r'<rect[^>]*/>', '', re.sub(r'<defs>.*?</defs>|</?g[^>]*>', '', arquivo(OF + '01181521.svg')[1], flags=re.S), count=1)
BANRI_D = re.findall(r'\sd="([^"]+)"', open(OF + '92702067.svg').read()); BANRI_C = re.findall(r'<path class="cls-(\d)"', open(OF + '92702067.svg').read())
DIGIO_D = re.findall(r'\sd="([^"]+)"', open(OF + '27098060.svg').read())

def sicoob_simbolo(x, y, w, cor):
    """Numa cor só, as três peças ficam separadas por um fio, como no cartão."""
    m = re.sub(r'\sfill="[^"]*"', '', SICOOB)
    return (f'<svg x="{x}" y="{y}" width="{w}" height="{f2(w * .94)}" viewBox="90 132 332 312"><mask id="sc"><g fill="#fff">{m}</g><g fill="none" stroke="#000" stroke-width="13">{m}</g></mask>'
            f'<rect x="80" y="122" width="352" height="332" fill="{cor}" mask="url(#sc)"/></svg>')
def sicoob(nome, fundo, sombra, forca, cor='#fff', modo='cor', defs=''):
    W, H = 360, 570
    faixa = lambda i, x1, y1, x2, y2: grad(i, [(0, sombra, 0), (1, sombra, forca)], x1, y1, x2, y2, True)
    d = defs + faixa('a', 0, 382, 36, 370) + faixa('b', 0, 440, 60, 420) + faixa('c', 45, 400, 172, 400) + faixa('d', 10, 520, 128, 480) + faixa('e', 160, 570, 118, 500)
    c = R(fundo, W, H)
    c += '<path fill="url(#a)" d="M0 318L38 382H0Z"/><path fill="url(#b)" d="M0 382H38L60 417L6 508L0 498Z"/>'
    c += '<path fill="url(#c)" d="M38 382H165Q181 382 173 402L133 474H92L60 417Z"/><path fill="url(#d)" d="M44 474H133L76 572H43L6 508Z"/><path fill="url(#e)" d="M133 474L190 572H76Z"/>'
    c += chip(182, 66, 52, 71, 'prata', 'pads', True) + onda(314, 48, 37, cor)
    c += sicoob_simbolo(70, 261, 56, cor) + logo(nome_de('sicoob'), 127, 270, 164, 35.5, cor) + master(283, 515, 34, modo)
    salva(nome, W, H, c, d)
def sicoob_merith():
    W, H = 360, 570
    c = R('#050506', W, H) + T('MERITH', 32, 97, 17, 'sr', '#8d8e90', 5.5, larg=112) + chip(190, 57, 52, 71, 'prata', 'pads', True) + onda(290, 91, 38, '#9b9c9e')
    c += sicoob_simbolo(66, 259, 56, '#a5a6a8') + logo(nome_de('sicoob'), 124, 268, 166, 36, '#a5a6a8')
    salva('sicoob-merith', W, H, c)

def sicredi(nome, cores, agua, forca, nivel, cor='#fff', metal='prata', visao=None, modo='cor'):
    d = grad('f', cores, 40, -30, 330, 290, True)
    c = R('url(#f)') + f'<g opacity="{forca}">' + logo(('91 91 330 330', SICREDI), -52, -16, 292, 292, agua) + '</g>'
    c += logo(('91 91 330 330', SICREDI), 43, 33, 34, 35, cor) + logo(nome_de('sicredi'), 82.5, 38.5, 101, 24, cor)
    c += chip(43, 92, 56, 41, metal) + onda(407, 50, 23, cor)
    if nivel: c += T(nivel, 416, 136.5, 17.5, 'r', cor, .2, 'end')
    c += visa(313, 199, 92, '#fff', 'platinum') if visao else master(366, 222, 25, modo)
    salva(nome, 428, 270, c, d)

def banri_simbolo(x, y, w, cor=None):
    cores = {'1': '#9a86c4', '2': '#54b9a4', '3': '#0a94d6'}
    g = ''.join(f'<path fill="{cor or cores[k]}" d="{p}"/>' for k, p in zip(BANRI_C, BANRI_D))
    return f'<svg x="{x}" y="{y}" width="{w}" height="{f2(w)}" viewBox="0 0 512 512" overflow="visible">{g}</svg>'
def banrisul(nome, cores, faixa, forca, letra, simbolo, nivel, metal, modo='cor', linhas=False):
    d = grad('f', cores, 20, 300, 350, -20, True)
    c = R('url(#f)')
    if linhas:
        d += grad('l', [(0, '#0a86b8', 0), (.6, '#0a86b8')], 302, 71, 326, 112, True)
        d += grad('m', [(0, '#3a9c90', 0), (.09, '#3a9c90'), (.6, '#3a9c90'), (.76, '#8d7fae'), (.93, '#0a86b8')], 137, 0, 328, 0, True)
        d += grad('n', [(0, '#0a86b8'), (.13, '#0a86b8'), (.3, '#8d7fae'), (.48, '#4cb6a4'), (.9, '#4cb6a4'), (1, '#4cb6a4', 0)], 218, 0, 408, 0, True)
        c += ('<g fill="none" stroke-width="2.6"><path stroke="url(#l)" d="M302 71L325 111"/><path stroke="url(#m)" d="M325 111Q329 118 325 126L275 224Q268 235 255 235H151Q143 235 137 227"/>'
              '<path stroke="url(#n)" d="M408 172Q402 163 395 163H293Q280 163 273 174L217 271"/></g>')
    else:
        c += f'<path fill="none" stroke="{faixa}" stroke-opacity="{forca}" stroke-width="36.5" stroke-linejoin="round" d="M136 -20L128 8Q126 16 131 26L205 166Q212 179 226 179H305L336 128Q341 120 351 120H440M180 120H70M80 120L-6 270M303 179L352 280"/>'
    c += banri_simbolo(219, 20, 47, simbolo) + logo(nome_de('banrisul'), 267, 31, 130.5, 25.2, letra) + T(nivel, 396.5, 79, 15.5, 'r', letra, .8, 'end')
    c += chip(42, 98.5, 56, 41, metal) + onda(119, 119, 32, '#fff' if linhas else '#0b1c5a') + master(360, 222, 25, modo)
    salva(nome, 428, 270, c, d)

DIGIO_VB = '22 155 472 206'  # só o nome
def digio():
    """Azul com purpurina: verde-azulado do lado do chip, azul forte do outro."""
    d = grad('f', [(0, '#0aa0cc'), (.35, '#0b76c8'), (.7, '#0a44bd'), (1, '#0a2fb0')], 0, 90, 428, 180, True)
    r = random.Random(7)
    pontos = ''.join(f'<circle cx="{f2(r.uniform(0, 428))}" cy="{f2(r.uniform(0, 270))}" r="{f2(r.uniform(.4, 1.1))}" fill="{r.choice(["#7fd4ff", "#3fb0f0", "#06237f"])}" opacity="{f2(r.uniform(.1, .38))}"/>' for _ in range(900))
    c = R('url(#f)') + pontos + logo((DIGIO_VB, ''.join(f'<path d="{p}"/>' for p in DIGIO_D)), 264, 24, 135, 56, '#fff') + chip(47, 93, 56, 41) + onda(128, 114, 25, '#fff') + visa(317, 225, 96)
    salva('digio-azul', 428, 270, c, d)
# ---------------- Os que têm pedido e descrição próprios do dono (01/01/2027) ----------------
def relevo(arq, claro, escuro, corpo, onde='scale(.36)'):
    """Desenho tom sobre tom, quase invisível: quina clara em cima, sombra embaixo."""
    m = arquivo(f'{REPO}/tools/{arq}.svg')[1]
    return (f'<g transform="{onde}"><defs><g id="rl">{m}</g></defs><use href="#rl" x="-3" y="-4" fill="{claro[0]}" fill-opacity="{claro[1]}"/>'
            f'<use href="#rl" x="3" y="5" fill="{escuro[0]}" fill-opacity="{escuro[1]}"/><use href="#rl" fill="{corpo}"/></g>')
def revolut_standard():
    """Do cartão que ele tem: roxo escuro, com o vinho à esquerda e o índigo à direita."""
    d = grad('f', [(0, '#7d2f86'), (.3, '#52206f'), (.6, '#331857'), (1, '#2a2476')], 0, 190, 428, 90, True)
    c = R('url(#f)') + logo(REVOLUT, 22, 28, 132, 30, '#d3cdee').replace('#000', '#d3cdee') + chip(322, 128, 58, 44) + visa(308, 214, 90, '#d3cdee')
    salva('revolut-standard', 428, 270, c, d)
def mp_preto():
    """O que ele tem e as fotos: "MER CADO PAGO" quase invisível começa no alto e passa por baixo do chip."""
    W, H = 360, 570
    d = grad('f', [(0, '#1d1e20'), (1, '#151617')], 0, 0, .6, 1)
    c = R('url(#f)', W, H) + relevo('mp-relevo', ('#fff', .07), ('#000', .6), '#111213', 'translate(0 6) scale(.3225)')
    c += chip(176.5, 64.5, 59, 77, 'prata', 'pads', True) + onda(310, 102, 48) + marca('mp-simbolo', 32, 477, 96) + visa(215, 490, 117)
    salva('mp-preto', W, H, c, d)
def mp_novo():
    """O da página do banco em 2026: as mãos em relevo no meio e o nome embaixo."""
    W, H = 360, 570
    d = radial('f', [(0, '#34363a'), (.5, '#232427'), (1, '#17181a')], 110, 250, 380)
    mao = lambda dx, dy, cor, op: f'<g opacity="{op}">{marca("mp-simbolo", 97 + dx, 211 + dy, 166, cor)}</g>'
    c = R('url(#f)', W, H) + mao(-1.5, -2, '#fff', .1) + mao(2, 3, '#000', .55) + marca('mp-simbolo', 97, 211, 166, '#1b1c1f')
    c += chip(160, 58, 59, 77, 'prata', 'pads', True) + onda(294, 96, 36, '#9b9da1') + marca('mp-nome', 34, 452, 142, '#dcdcde') + visa(208, 466, 118, '#dcdcde')
    salva('mp-novo', W, H, c, d)
def itau_platinum():
    W, H = 360, 570
    c = R('#f97000', W, H) + junto(visa(34, 80, 119), T('Platinum', 153, 139, 19, 'r', '#fff', 0, 'end'))
    c += chip(172, 69.5, 59, 77, 'prata', 'pads', True) + itau(53, 364, 130, '#14307f')
    salva('itau-platinum', W, H, c)
def itau_debito():
    """O cartão da conta dele: a Mastercard colorida com "débito" embaixo."""
    W, H = 360, 570
    c = R('#f97000', W, H) + nivel_master(97, 83, 34, 'cor', 'débito') + chip(186, 69.5, 59, 77, 'prata', 'pads', True) + itau(53, 386, 130, '#14307f')
    salva('itau-debito', W, H, c)
PAGBANK = arquivo(A + 'pagbank.svg')
def pagbank(nome, fundo_, claro, escuro, corpo, tinta, metal, conta=False):
    W, H = 360, 570
    c = R('url(#f)', W, H) + relevo('pagbank-relevo', claro, escuro, corpo)
    c += visa(24, 24, 124, '#fff') + chip(169, 63, 59, 77, metal, 'pads', True) + onda(254, 101, 32, tinta)
    if conta:
        c += T('CONTA', 336, 36, 15, 'b', tinta, .8, 'end')
        c += T('UTILIZAR NA FUNÇÃO CRÉDITO', 24, 545, 10.5, 'b', tinta, 0, larg=166)
    c += logo(PAGBANK, 20, 465, 205, 63, tinta)
    if conta: c += logo(('90 90 331 331', re.sub(r'<rect[^>]*/>', '', arquivo(f'{REPO}/assets/bancos/icones/pagbank.svg')[1], count=1)), 20.8, 466.5, 58.5, 58.5)   # o símbolo em cores, como no de verdade
    salva(nome, W, H, c, grad('f', fundo_, 0, 0, .6, 1))
def caixa_azul():
    """Azul liso com o X do logotipo; o de débito (o dele) traz "Poupança" e "Electron"."""
    c = R('#1b3f93') + logo(CAIXA_T, 318, 22, 74, 52) + chip(42, 99, 58, 44, 'ouro')
    salva('caixa-azul', 428, 270, c + visa(308, 190, 92))
    salva('caixa-debito', 428, 270, c + T('POUPANÇA', 23, 42, 11.5, 'sr', '#fff', .4) + visa(308, 190, 92, '#fff', 'Electron'))
def caixa_infinite():
    """Preto, com o X em cinza e a malha de pontos iluminada embaixo."""
    d = (grad('f', [(0, '#202022'), (.7, '#1b1c1d'), (1, '#161617')]) + radial('b', [(0, '#fff', .32), (1, '#fff', 0)], 150, 222, 190, .28) + grad('p', METAL_PRATA, 0, 0, 0, 1)
         + '<pattern id="m" width="5" height="4" patternUnits="userSpaceOnUse"><rect width="2.400" height="2" fill="#000" fill-opacity=".5"/></pattern>')
    c = R('url(#f)') + R('url(#b)') + '<path d="M0 214H428V270H0Z" fill="url(#m)"/>'
    vb, m = CAIXA_T
    c += logo((vb, m.replace('#f7931e', '#8c8d8f')), 327, 24, 84, 60) + chip(46, 91, 58, 44) + onda(122, 113, 26) + visa(299, 193, 106, 'url(#p)', 'Infinite')
    salva('caixa-infinite', 428, 270, c, d)
CAIXA_T = arquivo(A + 'caixa-x.svg')
def caixa_logo(x, y, w):
    """CAIXA em branco, com o X do logotipo oficial e o laranja dele."""
    h = w * .215
    return T('CAI', x, y + h, h * 1.38, 's', '#fff', 0, larg=w * .5) + logo(CAIXA_T, f2(x + w * .525), f2(y - h * .06), f2(w * .235), f2(h * 1.12)) + T('A', x + w * .78, y + h, h * 1.38, 's', '#fff', 0, larg=w * .22)

def inter_novo(nome, cores, metal='prata'):
    """Linha atual (página do banco): leque e "inter" no alto à direita, a Mastercard embaixo."""
    d = grad('f', cores, 0, 0, 428, 200, True)
    c = R('url(#f)') + inter_logo(240, 28, 156, '#fff') + chip(44, 100, 58, 44, metal) + master(364, 212, 25)
    salva(nome, 428, 270, c, d)
def c6_black():
    c = R('#161617') + chip(48, 100, 56, 41) + onda(128, 121, 30, '#e4e5e7') + logo(arquivo(f'{REPO}/tools/c6bank-logo.svg'), 206, 200, 188, 48, '#fff') + master(366, 52, 25, 'cor')
    salva('c6-black', 428, 270, c)
def xp_infinite():
    """Em pé, liso, com a luz no alto; o quadrado da XP grande e o fio dourado embaixo dele."""
    W, H = 360, 570
    d = grad('f', [(0, '#3b3a34'), (.22, '#262623'), (.55, '#1a1a19'), (1, '#121212')], 0, 0, .35, 1) + grad('p', METAL_PRATA)
    c = R('url(#f)', W, H) + junto(visa(25, 26, 124, 'url(#p)'), T('Infinite', 149, 89, 22, 'r', '#b9b9b6', 0, 'end'))
    c += chip(179, 63, 59, 77, 'prata', 'pads', True) + onda(269, 101, 34, '#b9b9b6')
    c += marca('xp-simbolo', 39, 427, 107, '#f1f1ee') + '<path d="M77 544h32" stroke="#c9a44e" stroke-width="3"/>'
    salva('xp-infinite', W, H, c, d)
def safra_infinite():
    """Preto com o brasão prateado no meio e o nome no alto (os dois do logotipo oficial)."""
    vb, m = arquivo(OF + '58160789.svg')
    d = grad('p', METAL_PRATA, 0, 0, 0, 1) + grad('f', [(0, '#2b2b2d'), (.42, '#1c1c1e'), (.43, '#0f0f10'), (1, '#0a0a0b')], 0, 0, 1, .35)
    partes = re.findall(r'\sd="([^"]+)"', m); alto = lambda p: float(re.match(r'M\s*[\d.]+[ ,]([\d.]+)', p).group(1)) < 300
    brasao, nome = [''.join(f'<path d="{p}"/>' for p in partes if alto(p) == v) for v in (True, False)]
    c = R('url(#f)') + f'<svg x="180" y="92" width="68" height="84" viewBox="178 88 160 198" fill="url(#p)">{brasao}</svg><svg x="308" y="22" width="102" height="34" viewBox="99 317 314 106" fill="#e9e9ea">{nome}</svg>'
    c += chip(50, 105, 58, 44) + onda(127, 127, 24, '#cfd0d2') + visa(318, 203, 94, 'url(#p)', 'Infinite')
    salva('safra-infinite', 428, 270, c, d)
def carrefour_gold():
    d = grad('f', [(0, '#22b9cc'), (.5, '#2bbccd'), (1, '#1aa0b8')], 0, 0, 428, 270, True) + grad('p', [(0, '#fff'), (.5, '#d9dfe2'), (1, '#fff')], 0, 0, 1, 1)
    c = R('url(#f)') + '<g fill="#fff" fill-opacity=".09"><path d="M0 30C60 60 78 120 60 180S20 250 0 270Z"/><path d="M330 0H428V150C400 190 370 230 350 270H300C352 190 362 90 330 0Z"/></g>'
    c += si('carrefour', 172, 14, 84, 84, 'url(#p)') + marca('carrefour-nome', 154, 94, 120) + T('gold', 408, 34, 17, 'r', '#fff', 0, 'end')
    c += chip(40, 90, 58, 44) + master(364, 212, 25)
    salva('carrefour-gold', 428, 270, c, d)

# ---------------- Bancos que estavam no neutro (01/01/2027) ----------------
# Medidos nas fotos de frente divulgadas; os nomes saíram das próprias fotos (tools/<banco>-nome.svg).
def em_pe_alto(metal='prata', x=207, y=99, cor='#fff', onda_x=271): return chip(x - 29.5, y - 38.5, 59, 77, metal, 'pads', True) + onda(onda_x, y, 44, cor)
def brb(nome, defs, nivel, metal, connect=False):
    W, H = 360, 570
    c = R('url(#f)', W, H) + (T('connect', 32, 50, 21, 's', '#fff') if connect else '') + em_pe_alto(metal)
    c += marca('brb-nome', 34, 478, 134) + visa(218, 496 if connect else 490, 121, '#fff', nivel)
    salva(nome, W, H, c, defs)
def bv(nome, cores):
    W, H = 360, 570
    c = R('url(#f)', W, H) + em_pe_alto(x=202)
    c += '<path d="M164 275L180 231Q185 217 198 217H238L221 275M152 332L122 387H150Q172 387 178 372L193 332" fill="none" stroke="#fff" stroke-width="2.600"/>' + marca('bv-nome', 27, 476, 94)
    salva(nome, W, H, c, grad('f', cores, 40, 0, 320, 570, True))
def cresol(nome, cores, escuro, nivel, alto, modo='cor', tinta='#fff'):
    """O X do símbolo, enorme e tom sobre tom, passa por trás de tudo."""
    W, H = 360, 570
    P = lambda pts: 'M' + 'L'.join(f'{f2(x * W)} {f2(y * H)}' for x, y in pts) + 'Z'
    c = R('url(#f)', W, H) + f'<g fill="{escuro}">'
    c += f'<path fill-opacity=".10" d="{P([(0, .19), (.06, .175), (.31, .335), (.19, .44), (.19, .5), (.24, .6), (0, .8)])}"/>'
    c += f'<path fill-opacity=".12" d="{P([(.94, .175), (1, .21), (1, .77), (.94, .8), (.7, .66), (.82, .56), (.84, .5), (.83, .43), (.76, .4), (.6, .4)])}"/>'
    c += f'<path fill-opacity=".26" d="{P([(0, .77), (.06, .8), (.76, .4), (.81, .41), (.84, .46), (.84, .5), (.82, .55), (.7, .66), (.94, .8), (1, .77), (1, 1), (0, 1)])}"/>'
    c += f'<path fill-opacity=".30" d="{P([(.14, 1), (.5, .775), (.86, 1)])}"/></g>'
    c += T(nivel, 34, 56 if alto else 535, 20, 'sr', tinta) + em_pe_alto(x=222 if alto else 198, y=78, cor=tinta, onda_x=296 if alto else 264)
    c += marca('cresol-nome', 35, 273 if alto else 228, 246, tinta) + master(283, 518, 34, modo)
    salva(nome, W, H, c, grad('f', cores, 0, 0, .5, 1))
def recargapay():
    W, H = 360, 570
    salva('recargapay-platinum', W, H, R('#516a81', W, H) + master(91, 69, 34) + marca('recargapay-nome', 32, 468, 222))
def wise():
    """O recorte redondo da borda é furado de verdade, como no cartão."""
    d = grad('f', [(0, '#b3e884'), (.5, '#a3e36f'), (1, '#9bdd68')], 0, 0, 1, 1)
    c = '<path fill="url(#f)" d="M0 0H428V163A60 60 0 0 0 428 231V270H0Z"/>' + marca('wise-nome', 229, 26, 170, '#173318') + chip(37, 89, 58, 44) + onda(114, 111, 24, '#173318')
    salva('wise-debito', 428, 270, c, d)
def magalu():
    d = grad('a', [(0, '#ffc21a'), (.12, '#ff6a00'), (.27, '#ff1f5a'), (.42, '#ff14c0'), (.56, '#8a1bff'), (.7, '#1a66ff'), (.83, '#00c0ff'), (.95, '#00e05a'), (1, '#00e05a')], 0, 0, 1, 0)
    c = R('#008cff') + '<rect y="258" width="428" height="12" fill="url(#a)"/>' + visa(317, 18, 96, '#fff', 'Platinum') + chip(45, 92, 58, 44) + onda(125, 115, 32, '#4fc8ff') + marca('magalu-nome', 242, 209, 171)
    salva('magalupay-platinum', 428, 270, c, d)
def c6_branco():
    W, H = 360, 570
    c = R('url(#f)', W, H) + chip(166, 62, 59, 77, 'champanhe', 'pads', True) + onda(268, 100, 44, '#c3c5c8') + master(95, 497, 34)
    c += logo(arquivo(f'{REPO}/tools/c6bank-logo.svg'), 192, 474, 140, 44, '#8d9099')
    salva('c6-branco', W, H, c, grad('f', [(0, '#fdfdfc'), (1, '#f1f2f1')], 0, 0, 1, 1))
def sicredi_black():
    """Em pé, ao contrário dos outros da Sicredi: a flor enorme sai pela direita."""
    W, H = 360, 570
    c = R('#060606', W, H) + '<g opacity=".24">' + logo(('91 91 330 330', SICREDI), 148, 74, 430, 430, '#c9c9c9') + '</g>'
    c += master(88, 64, 34, 'cinza') + em_pe_alto(x=208, y=99, onda_x=268)
    c += logo(('91 91 330 330', SICREDI), 31, 488, 44, 44, '#e6e6e4') + logo(nome_de('sicredi'), 82, 494, 131, 31, '#e6e6e4')
    salva('sicredi-black', W, H, c)
def cooperativas_e_regionais():
    RAIO[0] = 'em-pe'
    sicoob('sicoob-classico', '#00b09b', '#00594f', .55); sicoob('sicoob-debito', '#7fbc03', '#3f6300', .6)
    sicoob('sicoob-gold', 'url(#f)', '#7a5c10', .42, defs=grad('f', [(0, '#ac8400'), (.45, '#bb9a38'), (1, '#ccae62')], 340, 0, 60, 570, True))
    sicoob('sicoob-platinum', 'url(#f)', '#2c2d30', .42, defs=grad('f', [(0, '#4f5155'), (.45, '#707173'), (1, '#97989a')], 340, 0, 60, 570, True))
    sicoob_merith()
    RAIO[0] = 'deitado'
    sicredi('sicredi-internacional', [(0, '#8ee483'), (.3, '#5ac54c'), (.65, '#38a93b'), (1, '#1f9a3c')], '#1c7d1c', .2, 'internacional')
    sicredi('sicredi-gold', [(0, '#eee4bc'), (.35, '#d9c78d'), (.7, '#c4a964'), (1, '#b3924d')], '#a5833b', .22, 'gold', metal='ouro')
    sicredi('sicredi-platinum', [(0, '#c9cdc7'), (.4, '#a6aca4'), (1, '#7a8077')], '#6d746b', .22, '', visao=True)
    RAIO[0] = 'em-pe'; sicredi_black(); RAIO[0] = 'deitado'
    banrisul('banrisul-gold', [(0, '#ab893a'), (.35, '#c39f45'), (.65, '#dfbb59'), (1, '#ecca78')], '#fff3bd', .42, '#0b4a78', '#0b4a78', 'gold', 'ouro')
    banrisul('banrisul-platinum', [(0, '#a6a6a6'), (.35, '#bdbdbd'), (.65, '#dcdcdb'), (1, '#ececeb')], '#fff', .5, '#0b4a78', None, 'platinum', 'prata')
    banrisul('banrisul-black', [(0, '#0a0d0a'), (.5, '#131612'), (1, '#474a48')], None, 0, '#f1f1f1', '#f1f1f1', 'black', 'cinza', 'cinza', True)
    digio()

if os.environ.get('SO') == 'novos':  # só os de 25/12/2026, sem refazer os outros
    cooperativas_e_regionais(); sys.exit()
cooperativas_e_regionais()
premium('santander-elite', 'ELITE', ('#48474a', '#2c2b2e'), .09, '#cfcfd1', master(366, 222, 25, 'cor'), 88)
premium('santander-unique', 'UNIQUE', ('#332d28', '#1f1b18'), .05, '#efedea', visa(322, 209, 94, 'url(#p)', 'Infinite'), 120)
inter_empresas(); inter_prime(); bradesco_infinite()
RAIO[0] = 'em-pe'; sx(); FREE and santander_free(); RAIO[0] = 'deitado'
RAIO[0] = 'em-pe'
mp_preto(); mp_novo(); itau_platinum(); itau_debito(); xp_infinite()
pagbank('pagbank-credito', [(0, '#26272a'), (1, '#1a1b1d')], ('#fff', .06), ('#000', .5), '#1b1c1e', '#fff', 'champanhe')
pagbank('pagbank-conta', [(0, '#d9de49'), (1, '#e3e457')], ('#fff', .55), ('#8d8f1f', .12), '#e6e97c', '#2b2c1c', 'prata', True)
c6_carbon(); next_visa(); rico_visa(); ourocards()
signature(); uniclass()
roxinho(); ultravioleta()
pp_card(); pp_platinum(); pp_empresas(); pp_black()
itau_empresas(); itau_black(); nu_empresas()
RAIO[0] = 'deitado'
xp_one(); rico_virtual(); croma(); wise(); magalu(); caixa_infinite()
RAIO[0] = 'em-pe'
brb('brb-connect', radial('f', [(0, '#00a6ea'), (.35, '#0090d6'), (.75, '#045aa0'), (1, '#043a7d')], 20, 200, 480), None, 'prata', True)
brb('brb-gold', grad('f', [(0, '#75571b'), (.3, '#94762f'), (.55, '#a48a41'), (.8, '#bba95e'), (1, '#a88f49')], 0, 60, 330, 520, True), 'Gold', 'ouro')
bv('bv-indigo', [(0, '#7f9fd6'), (.5, '#5670bd'), (1, '#33469b')]); bv('bv-mercurio', [(0, '#b9bdbb'), (.5, '#979b99'), (1, '#6f7372')]); bv('bv-onix', [(0, '#202020'), (.5, '#0e0e0e'), (1, '#030303')])
cresol('cresol-classico', [(0, '#e98a0a'), (1, '#e5780f')], '#a83200', 'clássico', False)
cresol('cresol-platinum', [(0, '#7f8688'), (1, '#666d6f')], '#0c1214', 'Platinum', True); cresol('cresol-black', [(0, '#3b3c37'), (1, '#33342f')], '#000', 'Black', True, 'cinza', '#dcdcd8')
recargapay(); c6_branco()
RAIO[0] = 'deitado'
revolut_standard(); caixa_azul(); c6_black(); carrefour_gold(); safra_infinite()
inter_novo('inter-gold', [(0, '#ee8a1c'), (.4, '#f4922a'), (.72, '#fba24a'), (.85, '#ee8014'), (1, '#e87405')]); inter_novo('inter-platinum', [(0, '#8b8b8b'), (.45, '#a3a3a3'), (.65, '#bdbdbd'), (1, '#858585')])
btg('btg-platinum', ('#405263', '#4a5c6b'), '#d6dfe1', '#a3aeb8')
btg('btg-gold', ('#001f87', '#122e8d'), '#eef1fa', '#98a2cc')
btg_black(); btg_ultrablue()
neon_virtual()
agi('agibank-azul', [(0, '#2583ff'), (.35, '#0a65f2'), (.7, '#0257ea'), (1, '#014fdf')])
agi('agibank-consignado', [(0, '#2cc96d'), (.35, '#17b457'), (.7, '#0cab4c'), (1, '#04a344')])
RAIO[0] = 'em-pe'
neon_card()
bmg('bmg-mais', '#f26322', '#fff', '#462a71', .25); bmg('bmg-consignado', '#37404e', '#fff', '#f26322', .1)
pan('pan-azul', '#00b0ff', '#fff'); pan('pan-grafite', '#3b404b', '#00b0ff'); pan_estelar()
RAIO[0] = 'deitado'
mc_cor = master(366, 222, 25)
original('original-verde', '#015c2b', '#019244', '#35b56a4d', mc_cor)
original('original-gold', '#7b6231', '#9a7942', '#f1dca040', mc_cor)
original('original-platinum', '#4d4e51', '#585a5e', '#ffffff1c', mc_cor)

def bradesco_vagas():
    """As artes do Bradesco vêm de gerar-bradesco.py: aqui só a bandeira é separada do resto."""
    for nome in ('elomais', 'elografite', 'neo', 'platinum', 'signature'):
        s = open(f'{OUT}/bradesco-{nome}.svg').read()
        if 'id="bandeira"' not in s:
            # Elo: o penúltimo traçado é a marca e o último o nível; Visa: o <svg> da palavra e o nível depois dele
            grupos = [m.start() for m in re.finditer(r'<g transform="translate\([\d. ]+\) scale\(0\.125', s)]
            ini = grupos[-2] if 'elo' in nome else s.rindex('<svg x=')
            fim = s.index('</g></g>', grupos[-1]) + 8
            if s[fim - 20:fim].count('</g>') and s[ini - 3:ini] == '<g>': ini -= 3; fim += 4
            s = s[:ini] + '<g id="bandeira">' + s[ini:fim] + '</g>' + s[fim:]
            open(f'{OUT}/bradesco-{nome}.svg', 'w').write(s)
        open(f'{OUT}/bradesco-{nome}-sem.svg', 'w').write(sem_bandeira(s))
        VAGAS[f'bradesco-{nome}'] = [0, 1, 72, 76, 22, 12]
    for nome in ('amexgold', 'amexgreen'): VAGAS[f'bradesco-{nome}'] = [0, 0, 72, 76, 22, 12]
bradesco_vagas()
def santander_free_vaga(): VAGAS.setdefault('santander-free', [1, 0, 61.6, 87.7, 28.9, 6])
santander_free_vaga()
linhas = ',\n  '.join(f"'{k}': {json.dumps(v)}" for k, v in sorted(VAGAS.items()))
print(len(os.listdir(OUT)))
open(f'{REPO}/app/js/ui/cartoes-vagas.js', 'w').write(
    '// Gerado por tools/gerar-cartoes.py: não editar. Para cada arte: [em pé?, traz a bandeira?,\n'
    '// x, y, largura e altura da vaga da bandeira, em % do cartão].\n'
    f'export const VAGAS = {{\n  {linhas},\n}};\n')
