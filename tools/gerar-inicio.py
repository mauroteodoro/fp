"""Telas de lançamento do iPhone (apple-touch-startup-image): lisas, na cor de fundo de
cada tema, uma por tamanho de tela. Uso: python3 tools/gerar-inicio.py"""
from pathlib import Path
from PIL import Image

CORES = {'claro': '#F2EFE8', 'escuro': '#000000'}
TELAS = [(320, 568, 2), (375, 667, 2), (414, 736, 3), (375, 812, 3), (414, 896, 2), (414, 896, 3), (390, 844, 3),
         (428, 926, 3), (393, 852, 3), (430, 932, 3), (402, 874, 3), (420, 912, 3), (440, 956, 3)]

pasta = Path(__file__).resolve().parent.parent / 'app/marca/inicio'
pasta.mkdir(parents=True, exist_ok=True)
for tema, cor in CORES.items():
    for l, a, d in TELAS:
        Image.new('RGB', (l * d, a * d), cor).save(pasta / f'{tema}-{l * d}x{a * d}.png', optimize=True)
