# A cor principal de cada logo de assets/marcas, para a capa do "Fique de olho", e quais logos
# são redondos (esses não vão dentro de um quadrado). Uso: python3 tools/gerar-cores.py
import colorsys, glob, os
from collections import Counter
from PIL import Image
raiz = os.path.join(os.path.dirname(__file__), '..')
pts_de = lambda im: im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()
cores, redondas, uma_cor, escuras, some_claro, some_escuro = [], [], [], [], [], []
for arq in sorted(glob.glob(f'{raiz}/assets/marcas/*.webp')):
    nome, im = os.path.basename(arq)[:-5], Image.open(arq).convert('RGBA')
    L, A = im.size
    conta = Counter()
    for r, g, b, a in pts_de(im):
        if a < 200: continue
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if s > .35 and v > .25: conta[(round(h * 24) % 24)] += 1
    cheios = sum(1 for p in pts_de(im) if p[3] > 200)
    if conta and sum(conta.values()) > cheios * .12:
        tom = conta.most_common(1)[0][0]
        pts = [p for p in pts_de(im) if p[3] >= 200 and (lambda t: t[1] > .35 and t[2] > .25 and round(t[0] * 24) % 24 == tom)(colorsys.rgb_to_hsv(*(c / 255 for c in p[:3])))]
        cores.append(f"{nome}:{''.join('%02x' % (sum(p[i] for p in pts) // len(pts)) for i in range(3))}")
    # de uma cor só e com fundo vazio: pode ir em branco sobre a cor da marca; escura: vai em branco no tema escuro
    op = [p[:3] for p in pts_de(im) if p[3] > 200]
    med = [sum(p[i] for p in op) / len(op) for i in range(3)]
    igual = sum(1 for p in op if max(abs(p[i] - med[i]) for i in range(3)) < 60) / len(op)
    if igual > .93 and len(op) < L * A * .8:
        uma_cor.append(nome)
        if max(med) < 110: escuras.append(nome)
    # cantos vazios (ou brancos) e o resto do círculo pintado
    vazio = lambda x, y: (lambda p: p[3] < 40 or min(p[:3]) > 245)(im.getpixel((x, y)))
    cantos = all(vazio(x, y) for x in (4, L - 5) for y in (4, A - 5))
    meios = not any(vazio(x, y) for x, y in ((L // 2, 4), (L // 2, A - 5), (4, A // 2), (L - 5, A // 2), (18, 18), (L - 19, 18), (18, A - 19), (L - 19, A - 19)))
    if cantos and meios: redondas.append(nome)
    # o contorno do desenho: claro demais some no fundo branco, escuro demais some no preto
    from PIL import ImageFilter
    alfa = im.getchannel('A').point(lambda a: 255 if a > 150 else 0)
    from PIL import ImageOps
    dentro = ImageOps.expand(alfa, 2, 0).filter(ImageFilter.MinFilter(5)).crop((2, 2, L + 2, A + 2))
    beira = [p[:3] for p, a, d in zip(pts_de(im), pts_de(alfa), pts_de(dentro)) if a and not d]
    if sum(min(p) > 215 for p in beira) > len(beira) * .3: some_claro.append(nome)
    if sum(max(p) < 75 for p in beira) > len(beira) * .3: some_escuro.append(nome)
with open(f'{raiz}/app/js/dados/logos-cores.js', 'w') as f:
    f.write("// Gerado por tools/gerar-cores.py: a cor principal de cada logo de assets/marcas e os logos redondos.\n")
    f.write(f"export const CORES = '{' '.join(cores)}';\nexport const REDONDAS = '{' '.join(redondas)}';\nexport const UMA_COR = '{' '.join(uma_cor)}';\nexport const ESCURAS = '{' '.join(escuras)}';\nexport const SOME_NO_CLARO = '{' '.join(some_claro)}';\nexport const SOME_NO_ESCURO = '{' '.join(some_escuro)}';\n")
