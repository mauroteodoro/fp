"""Urbanist (OFL) com algarismos de largura igual: cria o recurso 'tnum', que a letra não traz, e conserta º e ª.
Sem ele, as colunas de valores (font-variant-numeric: tabular-nums) ficam tortas.
Uso: python3 tools/gerar-fonte.py <urbanist-latin-wght-normal.woff2> app/fonte/urbanist.woff2
Precisa de fonttools e brotli."""
import copy, sys
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables as ot
from fontTools.otlLib import builder
from fontTools.varLib.iup import iup_delta

f = TTFont(sys.argv[1])
glyf, hmtx, gvar, cmap = f['glyf'], f['hmtx'], f['gvar'], f.getBestCmap()
nomes = [cmap[ord(c)] for c in '0123456789']

def coords(n):
    pts, ctrl = glyf._getCoordinatesAndControls(n, hmtx.metrics)
    return pts, ctrl

inteiros = {}
for n in nomes:
    pts, ctrl = coords(n)
    lista = []
    for v in gvar.variations[n]:
        d = v.coordinates
        if None in d:
            d = iup_delta(d, pts, list(ctrl.endPts))
        lista.append((v, [(0, 0) if x is None else x for x in d]))
    inteiros[n] = (pts, lista)
eixos = [tuple(sorted(v.axes.items())) for v, _ in inteiros[nomes[0]][1]]
assert all([tuple(sorted(v.axes.items())) for v, _ in inteiros[n][1]] == eixos for n in nomes)
# a largura comum: a do zero, um pouco mais justa, em cada peso
larg = round(hmtx[nomes[0]][0] * .95)
dl = [(d[-3][0] - d[-4][0]) * .95 for _, d in inteiros[nomes[0]][1]]
ordem = f.getGlyphOrder()[:]
troca = {}
for n in nomes:
    novo = n + '.tnum'
    pts, lista = inteiros[n]
    g = copy.deepcopy(glyf[n]); assert not g.isComposite()
    ad, lsb = hmtx[n]
    s = round((larg - ad) / 2)
    g.coordinates.translate((s, 0)); g.recalcBounds(glyf)
    glyf.glyphs[novo] = g; ordem.append(novo)
    hmtx.metrics[novo] = (larg, lsb + s)
    vs = []
    for (v, d), dw in zip(lista, dl):
        e = d[-3][0] - d[-4][0]; sh = (dw - e) / 2
        v2 = copy.deepcopy(v)
        v2.coordinates = [(round(x + sh), round(y)) for x, y in d[:-4]] + [(0, 0), (round(dw), 0), (0, 0), (0, 0)]
        vs.append(v2)
    gvar.variations[novo] = vs
    troca[n] = novo
# º e ª vêm do tamanho de uma letra normal ("13o"): encolhe e sobe, em todos os pesos
for u, base in ((0xba, 'o'), (0xaa, 'a')):
    n, k, sobe = cmap[u], .56, 640
    g = copy.deepcopy(glyf[cmap[ord(base)]]); assert not g.isComposite()
    g.coordinates.scale((k, k)); g.coordinates.translate((0, sobe)); g.coordinates.toInt(); g.recalcBounds(glyf)
    glyf.glyphs[n] = g
    ad, lsb = hmtx[cmap[ord(base)]]; hmtx.metrics[n] = (round(ad * k), round(lsb * k))
    vs = copy.deepcopy(gvar.variations[cmap[ord(base)]])
    for v in vs: v.coordinates = [None if c is None else (round(c[0] * k), round(c[1] * k)) for c in v.coordinates]
    gvar.variations[n] = vs
f.setGlyphOrder(ordem); glyf.glyphOrder = ordem
f['maxp'].numGlyphs = len(ordem)
if 'HVAR' in f: del f['HVAR']  # as larguras passam a vir do próprio desenho
gsub = f['GSUB'].table
lk = builder.buildLookup([builder.buildSingleSubstSubtable(troca)])
gsub.LookupList.Lookup.append(lk); gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
fr = ot.FeatureRecord(); fr.FeatureTag = 'tnum'; fr.Feature = ot.Feature(); fr.Feature.FeatureParams = None
fr.Feature.LookupListIndex = [len(gsub.LookupList.Lookup) - 1]; fr.Feature.LookupCount = 1
gsub.FeatureList.FeatureRecord.append(fr); gsub.FeatureList.FeatureCount = len(gsub.FeatureList.FeatureRecord)
i = len(gsub.FeatureList.FeatureRecord) - 1
for s in gsub.ScriptList.ScriptRecord:
    for ls in [s.Script.DefaultLangSys] + [x.LangSys for x in s.Script.LangSysRecord]:
        if ls: ls.FeatureIndex.append(i); ls.FeatureCount = len(ls.FeatureIndex)
if 'GDEF' in f and f['GDEF'].table.GlyphClassDef:
    for n in troca.values(): f['GDEF'].table.GlyphClassDef.classDefs[n] = 1
f.flavor = 'woff2'; f.save(sys.argv[2])
