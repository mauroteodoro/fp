# O pote da tela Potes, em 3D (Blender, motor Cycles): vidro grosso, tampa preta e um líquido
# iluminado por trás, sobre fundo preto. Cada cor é uma sequência de quadros do vazio ao cheio; o
# app para no quadro da porcentagem da pessoa.
# Uso: pip install bpy; python3 tools/gerar-potes.py <pasta> <cor> <quadros, ex.: 0-40> [largura] [amostras] [claro]
import bpy, math, sys
from mathutils import Vector
saida, cor, faixa = sys.argv[1:4]
largura, amostras = int(sys.argv[4]) if len(sys.argv) > 4 else 420, int(sys.argv[5]) if len(sys.argv) > 5 else 64
CLARO = 'claro' in sys.argv
ULTIMO = 40
SO_TAMPA = 'so-tampa' in sys.argv
quadros = [int(x) for x in faixa.split(',')] if '-' not in faixa else list(range(int(faixa.split('-')[0]), int(faixa.split('-')[1]) + 1))
# o que o líquido deixa passar e a luz que vem de trás dele
CORES = {'ambar': ((1, .42, .06), (1, .62, .3)), 'azul': ((.05, .47, .95), (.45, .74, 1)), 'verde': ((.05, .72, .4), (.45, 1, .72)), 'rubi': ((.95, .09, .16), (1, .45, .42))}
passa, luz = CORES[cor]
if CLARO and cor == 'ambar': passa = (.97, .78, .32)  # contra o branco, o âmbar fechado vira vermelho
BRILHO = tuple(c ** 1.6 for c in passa)
bpy.ops.wm.read_factory_settings(use_empty=True); cena = bpy.context.scene

def material(nome, **k):
    m = bpy.data.materials.new(nome); m.use_nodes = True; n = m.node_tree.nodes['Principled BSDF']
    for c, v in k.items(): n.inputs[c.replace('_', ' ')].default_value = v
    return m
LADOS = 160
def malha(nome, aneis, mat, altura=None):
    """Anéis (raio, altura) em volta do eixo, fechados no centro."""
    v, f, n = [], [], len(aneis)
    for i in range(LADOS):
        a = 2 * math.pi * i / LADOS
        v += [(r * math.cos(a), r * math.sin(a), z + (altura(r, a, j) if altura else 0)) for j, (r, z) in enumerate(aneis)]
    for i in range(LADOS):
        for j in range(n - 1):
            a, b = i * n + j, ((i + 1) % LADOS) * n + j; f.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new(nome); me.from_pydata(v, [], f); me.validate()
    o = bpy.data.objects.new(nome, me); cena.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth(); o.select_set(False)
    me.materials.append(mat); return o
def curva(cx, cz, r, a0, a1, n=8): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

vidro = material('vidro', Base_Color=(.97, .985, 1, 1), Roughness=0, IOR=1.47, Transmission_Weight=1)
R, r = .92, .84
if not SO_TAMPA: malha('pote', [(0, 0)] + curva(R - .09, .09, .09, -90, 0) + [(R, 1.2)] + curva(R - .03, 2.33, .03, 0, 90) + curva(r + .03, 2.33, .03, 90, 180) + [(r, 1.2)] + list(reversed(curva(r - .1, .34, .1, -90, 0))) + [(0, .24)], vidro)
preto = material('tampa', Base_Color=(.012, .012, .014, 1), Metallic=1, Roughness=.32)
if 'aberto' not in sys.argv: malha('tampa', [(0, 2.66)] + curva(R - .035, 2.625, .035, 90, 0) + [(R, 2.38), (R - .02, 2.36), (r - .02, 2.36), (r - .02, 2.28), (0, 2.28)], preto)

liquido = bpy.data.materials.new('liquido'); liquido.use_nodes = True; nos = liquido.node_tree; b = nos.nodes['Principled BSDF']
b.inputs['Roughness'].default_value = 0; b.inputs['IOR'].default_value = 1.34; b.inputs['Transmission Weight'].default_value = 1
vol = nos.nodes.new('ShaderNodeVolumeAbsorption'); vol.inputs['Color'].default_value = (*passa, 1); vol.inputs['Density'].default_value = 3.4 if CLARO else 1.9
# um brilho próprio, mais forte perto da superfície: é o que dá o ar de luz dentro do vidro
brilho = nos.nodes.new('ShaderNodeEmission'); brilho.inputs[0].default_value = (*BRILHO, 1); soma = nos.nodes.new('ShaderNodeAddShader')
coord = nos.nodes.new('ShaderNodeTexCoord'); sep = nos.nodes.new('ShaderNodeSeparateXYZ'); faixa_ = nos.nodes.new('ShaderNodeMapRange')
nos.links.new(coord.outputs['Generated'], sep.inputs[0]); nos.links.new(sep.outputs[2], faixa_.inputs[0]); faixa_.interpolation_type = 'SMOOTHSTEP'
faixa_.inputs['From Min'].default_value = 0; faixa_.inputs['From Max'].default_value = 1; faixa_.inputs['To Min'].default_value = .05; faixa_.inputs['To Max'].default_value = .34 if CLARO else .5
nos.links.new(faixa_.outputs[0], brilho.inputs[1]); nos.links.new(vol.outputs[0], soma.inputs[0]); nos.links.new(brilho.outputs[0], soma.inputs[1])
nos.links.new(soma.outputs[0], nos.nodes['Material Output'].inputs['Volume'])
def encher(q):
    velho = bpy.data.objects.get('liq')
    if velho: bpy.data.objects.remove(velho)
    if q == 0: return
    t = q / ULTIMO; z = .25 + 2.0 * t; forca = .05 * (1 - .55 * t) * min(1, t * 6)
    def onda(x, a, j):
        if j < CORPO: return 0
        return forca * (math.sin(a * 1 + q * .62) * x / r + .42 * math.sin(a * 2 - q * .9) * (x / r) ** 2 + .3 * math.cos(x * 9 - q * 1.1) * (1 - x / r))
    corpo = [(0, .236)] + curva(r - .096, .336, .1, -90, 0); CORPO = len(corpo)
    if z < .36: corpo = [(0, .236), (r - .09, .237), (r - .03, .25)]; CORPO = 3
    e = r + .004
    malha('liq', corpo + [(e, z - .012), (e - .012, z)] + [(e * (1 - k / 26), z) for k in range(1, 27)], liquido, onda)

def painel(pos, tam, forca, alvo, c=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = tam; l.energy = forca; l.color = c
    o = bpy.data.objects.new('l', l); o.location = pos; o.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cena.collection.objects.link(o); o.visible_camera = False; return o
meio = (0, 0, 1.25)
painel((-2.6, 1.2, 1.6), (.35, 3.4), 90, meio); painel((2.6, 1.2, 1.6), (.35, 3.4), 90, meio)   # contorno do vidro
painel((-2.4, -3.2, 3.2), (.42, 3.6), 70, meio); painel((0, -.4, 5.2), (2.4, 1.2), 60, (0, 0, 2.6))  # reflexo da frente e tampa
tras = painel((0, 2.3, .9), (1.5, 1.9), 60, meio, luz); tras.visible_transmission = False; tras.visible_glossy = False
if CLARO:
    # no claro, duas chapas pretas ao lado desenham a beirada do vidro
    for x in (-2.1, 2.1):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x, .9, 1.5), rotation=(math.pi / 2, 0, math.pi / 2)); ch = bpy.context.object; ch.scale = (1.6, 4, 1); ch.visible_camera = False; ch.visible_shadow = False; ch.visible_diffuse = False
        ch.data.materials.append(material('chapa', Base_Color=(0, 0, 0, 1), Roughness=1))
# atrás, um brilho fraco na mesma cor; embaixo, um chão preto que espelha
bpy.ops.mesh.primitive_plane_add(size=40); chao = bpy.context.object; chao.data.materials.append(material('chao', Base_Color=(.86, .87, .9, 1) if CLARO else (.004, .004, .005, 1), Roughness=.24))
fundo = bpy.data.materials.new('fundo'); fundo.use_nodes = True; nf = fundo.node_tree; nf.nodes.clear()
geo = nf.nodes.new('ShaderNodeTexCoord'); g = nf.nodes.new('ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; em = nf.nodes.new('ShaderNodeEmission'); mapa = nf.nodes.new('ShaderNodeMapping'); pot = nf.nodes.new('ShaderNodeMath'); pot.operation = 'POWER'; pot.inputs[1].default_value = 2.2; mul = nf.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = .22 if CLARO else .3
nf.links.new(geo.outputs['Object'], mapa.inputs[0]); nf.links.new(mapa.outputs[0], g.inputs[0]); nf.links.new(g.outputs[1], pot.inputs[0]); nf.links.new(pot.outputs[0], mul.inputs[0]); nf.links.new(mul.outputs[0], em.inputs[1]); em.inputs[0].default_value = (*luz, 1)
if CLARO:
    branco = nf.nodes.new('ShaderNodeEmission'); branco.inputs[0].default_value = (.93, .94, .97, 1); branco.inputs[1].default_value = .9; mais = nf.nodes.new('ShaderNodeAddShader')
    nf.links.new(em.outputs[0], mais.inputs[0]); nf.links.new(branco.outputs[0], mais.inputs[1]); nf.links.new(mais.outputs[0], nf.nodes.new('ShaderNodeOutputMaterial').inputs[0])
else: nf.links.new(em.outputs[0], nf.nodes.new('ShaderNodeOutputMaterial').inputs[0]); mapa.inputs['Scale'].default_value = (.34, .34, .34)
bpy.ops.mesh.primitive_plane_add(size=30 if CLARO else 12, location=(0, 4, 1.5), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(fundo)
w = bpy.data.worlds.new('w'); cena.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.9, .91, .94, 1) if CLARO else (0, 0, 0, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .85 if CLARO else 0

cam = bpy.data.cameras.new('c'); cam.lens = 92; co = bpy.data.objects.new('c', cam); cena.collection.objects.link(co); cena.camera = co
co.location = (0, -10.4, 2.35); co.rotation_euler = (Vector((0, 0, 1.17)) - co.location).to_track_quat('-Z', 'Y').to_euler()
rd = cena.render; rd.engine = 'CYCLES'; cy = cena.cycles; cy.samples = amostras; cy.use_denoising = True; cy.max_bounces = 14; cy.transmission_bounces = 14; cy.sample_clamp_indirect = 5; cy.blur_glossy = .4
rd.use_persistent_data = True; rd.resolution_x, rd.resolution_y = largura, round(largura * 1.25); rd.image_settings.file_format = 'PNG'
cena.view_settings.view_transform = 'Standard' if CLARO else 'Filmic'; cena.view_settings.look = 'None' if CLARO else 'High Contrast'
if SO_TAMPA:
    rd.film_transparent = True; rd.image_settings.color_mode = 'RGBA'
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name != 'tampa': o.visible_camera = False
for q in quadros:
    encher(q); rd.filepath = f'{saida}/{cor}{"-claro" if CLARO else ""}-{q:02d}.png'; bpy.ops.render.render(write_still=True)
