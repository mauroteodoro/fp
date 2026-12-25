# Gera os cartões do Bradesco a partir das imagens oficiais (baixadas do site do banco, fora do repositório).
# Uso: python3 tools/gerar-bradesco.py . <node_modules> <pasta com os PNGs oficiais>
# Letreiros e desenhos são curvas traçadas sobre a imagem oficial (potrace); o logotipo é o SVG oficial
# (tools/bradesco-logo.svg); o chip é o padrão do app. Depende do potrace, de opencv e de fontTools.
import sys, re, base64, subprocess
import numpy as np, cv2

REPO, NPM, REF = sys.argv[1:4]
base = open(f'{REPO}/tools/gerar-cartoes.py').read()
sys.argv = ['', REPO, NPM, '']
exec(base[:base.index('# ---------------- Santander')])

S = 428 / 480   # as medidas abaixo são em pixels da imagem oficial (480 x 302)
SY = 270 / 302

def ler(nome):
    im = cv2.imread(f'{REF}/{nome}.png', cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4:
        a = im[:, :, 3:] / 255.0
        im = (im[:, :, :3] * a + 20 * (1 - a)).astype(np.uint8)
    return im

def potrace(mask, x0, y0, k, fill, t=6):
    h, w = mask.shape
    pbm = b'P4\n%d %d\n' % (w, h) + np.packbits(mask, axis=1).tobytes()
    svg = subprocess.run(['potrace', '-s', '-t', str(t), '-O', '0.3', '-u', '1', '-o', '-'], input=pbm, capture_output=True, check=True).stdout.decode()
    g = svg[svg.index('<g '):svg.rindex('</g>') + 4]
    g = re.sub(r'fill="#000000" stroke="none"', f'fill="{fill}"', g).replace('\n', ' ')
    return f'<g transform="translate({f2(x0)} {f2(y0)}) scale({1/k:.6f})">{g}</g>'

def traco(nome, caixa, fill, claro=True, limiar=.45, k=8):
    """Traça o que está dentro da caixa (letras, ondas) exatamente como na imagem oficial."""
    x0, y0, x1, y1 = caixa
    g = cv2.cvtColor(ler(nome)[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY)
    g = cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC).astype(float)
    borda = np.concatenate([g[:6].ravel(), g[-6:].ravel(), g[:, :6].ravel(), g[:, -6:].ravel()])
    fundo_v = np.median(borda)
    tinta = np.percentile(g, 97 if claro else 3)
    corte = fundo_v + (tinta - fundo_v) * limiar
    return potrace(g > corte if claro else g < corte, x0, y0, k, fill)

def raster(im, q=90):
    ok, j = cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, q])
    return f'<image width="{im.shape[1]}" height="{im.shape[0]}" preserveAspectRatio="none" href="data:image/jpeg;base64,{base64.b64encode(j).decode()}"/>'

def limpo(nome, caixas, raio=4):
    """A imagem oficial sem números, nomes, chip e marcas (para servir de textura de fundo)."""
    im = ler(nome); m = np.zeros(im.shape[:2], np.uint8)
    for x0, y0, x1, y1 in caixas: m[y0:y1, x0:x1] = 255
    return cv2.inpaint(im, m, raio, cv2.INPAINT_TELEA)

def liso(im, peso, grau=5):
    """A cor de fundo, sem grão: um polinômio ajustado só aos pontos limpos."""
    h, w = im.shape[:2]; y, x = np.mgrid[0:h, 0:w]; x = x / w * 2 - 1; y = y / h * 2 - 1
    A = np.stack([x**i * y**j for i in range(grau + 1) for j in range(grau + 1 - i)], -1)
    p = peso > 0
    return np.stack([A @ np.linalg.lstsq(A[p], im[:, :, c][p], rcond=None)[0] for c in range(3)], -1)

def refazer(nome, marcas, caixas, fonte):
    """Como limpo, para texturas: na faixa dos números a cor vem de liso() e o grão de uma faixa limpa."""
    im = limpo(nome, marcas, 6).astype(np.float32); m = np.zeros(im.shape[:2], np.uint8)
    for x0, y0, x1, y1 in caixas: m[y0:y1, x0:x1] = 255
    fora = m.copy()
    for x0, y0, x1, y1 in marcas: fora[y0:y1, x0:x1] = 255
    cor = liso(im, (fora == 0).astype(np.uint8))
    y0, y1, x0, x1 = fonte
    grao = (im - cor)[y0:y1, x0:x1]
    grao = np.concatenate([grao, grao[:, ::-1]] * 2, 1)[:, :480]
    grao = np.concatenate([grao, grao[::-1]] * (302 // (2 * (y1 - y0)) + 1))[:302]
    mole = (cv2.GaussianBlur(cv2.dilate(m, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 4) / 255)[:, :, None]
    return np.clip(im * (1 - mole) + (cor + grao) * mole, 0, 255).astype(np.uint8)

def marca(x, y, w, fill):
    """Logotipo oficial: (x, y) é o canto de cima à esquerda do símbolo, w a largura."""
    return f'<g transform="translate({x} {y}) scale({w/129:.5f})" fill="{fill}">' + ''.join(f'<path d="{d}"/>' for d in BRA_P) + '</g>'

def chip_em(cx, cy, metal='prata'):
    return chip(cx * S - 28, cy * SY - 21, 56, 42, metal)

PRATA = grad('p', METAL_PRATA, 0, 0, 0, 1)
# prata na horizontal, para o logotipo (o brilho corre ao longo da palavra)
LISA = grad('m', [(0, '#e9e9ea'), (.35, '#a9abae'), (.62, '#e4e5e6'), (1, '#9b9da0')], 0, 0, 1, 0)

def cartao(nome, fundo_svg, frente, chips, defs=''):
    corpo = f'<g transform="scale({S:.6f} {SY:.6f})">{fundo_svg}{frente}</g>{chips}'
    salva(f'bradesco-{nome}', 428, 270, corpo, PRATA + LISA + defs)

# ---- Elo ----
def elo_mais():
    fundo_i = refazer('bradesco-elo-mais', [(14, 16, 196, 68), (428, 28, 472, 68), (38, 94, 112, 154), (340, 220, 472, 292)], [(34, 172, 440, 268)], (70, 94, 120, 400))
    f = (marca(20, 23, 169, '#fff') + traco('bradesco-elo-mais', (434, 32, 468, 64), '#fff')
         + traco('bradesco-elo-mais', (346, 226, 467, 268), 'url(#m)', limiar=.4) + traco('bradesco-elo-mais', (398, 268, 462, 286), '#fff'))
    cartao('elomais', raster(fundo_i), f, chip_em(74.8, 122.5, 'ouro'))
def elo_grafite():
    fundo_i = refazer('bradesco-elo-grafite', [(14, 16, 196, 68), (428, 30, 472, 70), (36, 96, 110, 154), (340, 220, 472, 292)], [(34, 172, 438, 268)], (72, 95, 20, 460))
    f = (marca(21, 23, 168, '#fff') + traco('bradesco-elo-grafite', (436, 36, 468, 68), '#fff')
         + traco('bradesco-elo-grafite', (346, 224, 467, 266), 'url(#m)', limiar=.4) + traco('bradesco-elo-grafite', (350, 266, 462, 286), '#fff'))
    cartao('elografite', raster(fundo_i), f, chip_em(72.3, 125.5))

# ---- Visa ----
def neo():
    g = grad('f', [(0, '#d50d3c'), (.22, '#c8204c'), (.45, '#94305f'), (.68, '#5e3880'), (.86, '#373c8f'), (1, '#27388f')], 0, 0, 1, 0)
    # as riscas finas em diagonal, em três leques como no plástico
    a = ''.join(f'M0 {y}L265 {y - 156}' for y in range(170, 320, 9))
    b = ''.join(f'M225 {y}L480 {y - 150}' for y in range(178, 420, 9))
    fundo_n = (R('url(#f)', 480, 302) + grad_def('g1', [(0, '#e4103c', 0), (1, '#f07a52', .95)]) +
               f'<clipPath id="ca"><path d="M0 0H265V162L40 302H0Z"/></clipPath><path clip-path="url(#ca)" d="{a}M0 62L56 29M0 92L172 -9" stroke="url(#g1)" stroke-width="1.5" fill="none"/>'
               f'<path d="{b}" stroke="#d51745" stroke-opacity=".55" stroke-width="1.3" fill="none"/><path d="M430 290L480 259" stroke="#e0103c" stroke-width="2"/>')
    f = (marca(20, 27.5, 167, '#fff') + traco('bradesco-visa-neo', (424, 26, 466, 72), '#fff')
         + traco('bradesco-visa-neo', (124, 108, 216, 136), '#fff') + visa(356, 229, 105) + traco('bradesco-visa-neo', (390, 266, 464, 286), '#fff', limiar=.4))
    cartao('neo', fundo_n, f, chip_em(78, 123), g)
def grad_def(i, cores):
    return f'<defs>{grad(i, cores, 0, 302, 300, 100, True)}</defs>'
def platinum():
    g = grad('f', [(0, '#707172'), (.14, '#5c5d5e'), (.3, '#76777a'), (.42, '#98999a'), (.55, '#565758'), (.7, '#7a7b7d'), (.86, '#616263'), (1, '#6e6f70')], 0, 0, 1, .12)
    pts = []
    for j in range(31):
        for i in range(49):
            x, y = 10 * i + (5 if j % 2 else 0), 10 * j
            r = .8 + 2.5 * (0.5 + 0.5 * math.cos((x - 70 + 34 * math.sin(y / 52)) / 33)) ** 1.5
            pts.append(f'M{x} {f2(y - r)}l{f2(r)} {f2(r)}l{f2(-r)} {f2(r)}l{f2(-r)} {f2(-r)}Z')
    aba = '<path d="M0 98C9 99 13 104 13 112V264C13 272 9 276 0 277Z" fill="url(#p)"/>'
    fundo_p = R('url(#f)', 480, 302) + f'<path d="{"".join(pts)}" fill="none" stroke="#d7d8da" stroke-opacity=".55" stroke-width=".8"/>' + aba
    n = 'bradesco-visa-platinum-internacional'
    f = (marca(25, 21, 167, '#fff') + traco(n, (430, 18, 468, 61), '#fff', limiar=.55)
         + visa(360, 235, 103) + '<g>' + traco(n, (392, 270, 464, 290), '#fff', limiar=.6) + '</g>')
    cartao('platinum', fundo_p, f, chip_em(79, 124), g)
def signature_b():
    linhas = ('<g fill="none" stroke="#47484a" stroke-width="1.4"><path d="M188 302L338 0"/>'
              '<path d="M0 226C50 236 86 252 124 251C170 249 210 208 244 176C290 130 326 92 348 76C368 62 388 59 404 60C430 63 456 68 480 74"/></g>')
    f = (linhas + marca(24.5, 20, 168, 'url(#m)') + traco('signature', (127, 115, 165, 159), '#c4c5c7', limiar=.4)
         + visa(358, 227, 105, 'url(#p)') + traco('signature', (389, 265, 466, 286), '#a0a1a3', limiar=.4))
    cartao('signature', R('#56585a', 480, 302), f, chip_em(87, 137))





# ---- American Express: textura e gravura oficiais, com os traços refeitos em curvas ----
def reconstruir(im, m, lado=9, alcance=34):
    """Preenche o que está na máscara copiando retalhos da própria gravura (assim as hachuras continuam)."""
    im = im.copy(); m = (m > 0).astype(np.uint8); r = lado // 2
    fonte_ok = (cv2.dilate(m, np.ones((lado, lado), np.uint8)) == 0)
    while m.any():
        borda = np.argwhere((m > 0) & (cv2.erode(m, np.ones((3, 3), np.uint8)) == 0))
        sabidos = cv2.boxFilter((1 - m).astype(np.float32), -1, (lado, lado), normalize=False)
        y, x = borda[np.argmax(sabidos[borda[:, 0], borda[:, 1]])]
        alvo = im[y - r:y + r + 1, x - r:x + r + 1]; falta = m[y - r:y + r + 1, x - r:x + r + 1]
        y0, x0 = max(y - alcance, r), max(x - alcance, r); y1, x1 = y + alcance, x + alcance
        area = im[y0 - r:y1 + r + 1, x0 - r:x1 + r + 1]
        peso = cv2.merge([(1 - falta).astype(np.float32)] * 3)
        d = cv2.matchTemplate(area.astype(np.float32), alvo.astype(np.float32), cv2.TM_SQDIFF, mask=peso)
        d[~fonte_ok[y0:y0 + d.shape[0], x0:x0 + d.shape[1]]] = np.inf
        yy, xx = np.mgrid[0:d.shape[0], 0:d.shape[1]]
        d += 40 * ((yy + y0 - y) ** 2 + (xx + x0 - x) ** 2)     # entre iguais, o mais perto
        py, px = np.unravel_index(np.argmin(d), d.shape)
        novo = area[py:py + lado, px:px + lado]
        alvo[falta > 0] = novo[falta > 0]
        falta[:] = 0
    return im

def sem_numeros(ref):
    """Tira só o traço dos números gravados (cinza neutro sobre papel colorido) e refaz a gravura por baixo."""
    im = ler(ref)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    r = hsv[164:198, 172:300]
    claro = np.zeros(im.shape[:2], np.uint8)
    claro[164:198, 172:300] = ((r[:, :, 1] < 55) & (r[:, :, 2] > 90)).astype(np.uint8) * 255
    k = np.ones((3, 3), np.uint8)
    escuro = ((hsv[:, :, 2] < 60) & (cv2.dilate(claro, k, iterations=2) > 0)).astype(np.uint8) * 255   # a sombra do relevo
    return reconstruir(im, cv2.dilate(claro, k, iterations=2) | escuro)

def amex(nome, ref):
    im = sem_numeros('bradesco-amex-gold')
    if 'gold' not in ref:
        # a gravura é a mesma: a faixa sob os números vem da dourada, já limpa, nas cores desta
        outra = ler(ref)
        g1 = cv2.cvtColor(ler('bradesco-amex-gold'), cv2.COLOR_BGR2GRAY); g2 = cv2.cvtColor(outra, cv2.COLOR_BGR2GRAY)
        r = cv2.matchTemplate(g2[94:176, 190:290], g1[100:160, 196:284], cv2.TM_CCOEFF_NORMED)
        _, _, _, (px, py) = cv2.minMaxLoc(r); dx, dy = 190 + px - 196, 94 + py - 100
        ca = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
        amostra = [g1[100:160, 196:284].ravel(), outra[100 + dy:160 + dy, 196 + dx:284 + dx].reshape(-1, 3)]
        tom = np.stack([np.interp(np.arange(256), np.arange(0, 256, 16) + 8,
                        [np.median(amostra[1][(amostra[0] // 16) == k][:, c]) if ((amostra[0] // 16) == k).any() else k * 16 for k in range(16)]) for c in range(3)], -1).astype(np.uint8)
        oval = np.zeros(ca.shape, np.uint8); cv2.ellipse(oval, (240, 159), (53, 69), 0, 0, 360, 255, -1)
        ys, xs = np.where(oval[164:198, 181:298] > 0)
        outra[164 + dy + ys, 181 + dx + xs] = tom[ca[164 + ys, 181 + xs]]
        im = outra
    # textura limpa debaixo das marcas e das linhas de nome, validade e ano
    m = np.zeros(im.shape[:2], np.uint8)
    caixas = [(312, 82, 446, 122), (374, 124, 412, 160), (50, 100, 126, 160), (40, 204, 140, 242), (44, 254, 200, 284), (300, 218, 384, 256),
              (42, 164, 181, 200), (298, 164, 414, 200)]
    for x0, y0, x1, y1 in caixas: m[y0:y1, x0:x1] = 255
    for x0, y0, x1, y1 in caixas:
        w, h = x1 - x0, y1 - y0
        patch = ler(ref)[236:256, 150:290]
        patch = np.concatenate([patch, patch[::-1]] * (h // 40 + 1))[:h]
        patch = np.concatenate([patch, patch[:, ::-1]] * 2, 1)[:, :w]
        im[y0:y1, x0:x1] = patch
    im = cv2.inpaint(im, cv2.morphologyEx(m, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)), 2, cv2.INPAINT_TELEA)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    g = cv2.resize(g, None, fx=5, fy=5, interpolation=cv2.INTER_CUBIC).astype(float)
    g += (g - cv2.GaussianBlur(g, (0, 0), 3)) * .6
    gravura = potrace(g < np.median(g) * .56, 0, 0, 5, '#1d1b14', 8)
    f = marca(315, 85, 126.5, '#171717') + traco(ref, (372, 122, 414, 162), '#171717', claro=False, limiar=.4)
    cartao(nome, raster(im, 93) + gravura, f, chip_em(88, 130))

elo_mais(); elo_grafite(); neo(); platinum(); signature_b()
amex('amexgold', 'bradesco-amex-gold')
amex('amexgreen', 'bradesco-amex-green')

# ---- Inter: imagens da página oficial (inter.co/pra-voce/cartoes), endireitadas para 856 x 540 ----
def inter(nome):
    im = ler(f'inter-{nome}')
    logo_i = traco('inter-gold', (472, 66, 798, 146), '#fff', limiar=.5, k=4)
    fundo_i = limpo(f'inter-{nome}', [(468, 50, 802, 150), (96, 186, 222, 290), (620, 362, 830, 505)], 9)
    # a moldura clara da foto sai: só o miolo, um fio ampliado
    fundo_i = cv2.resize(fundo_i[12:528, 14:842], (856, 540), interpolation=cv2.INTER_CUBIC)
    corpo = f'<g transform="scale(.5)">{raster(fundo_i, 92)}{logo_i}</g>' + chip(79 - 28, 119 - 21, 56, 42) + master(366, 222, 25, 'cor')
    salva(f'inter-{nome}', 428, 270, corpo)
inter('gold'); inter('platinum')
