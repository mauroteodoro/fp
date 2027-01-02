"""Prepara os modelos do leitor de notas (assets/leitor).

Os originais são os do PaddleOCR, da página oficial no Hugging Face (Apache 2.0):
  PaddlePaddle/PP-OCRv6_tiny_det_onnx   acha onde há texto na foto
  PaddlePaddle/PP-OCRv6_tiny_rec_onnx    lê cada linha (ler.onnx)
  PaddlePaddle/PP-OCRv6_small_rec_onnx   relê as duvidosas: rodar com ele em outra pasta e copiar o ler.onnx como reler.onnx
Aqui eles ficam bem menores: a saída de leitura perde os milhares de letras de outros
alfabetos (o que também evita trocar um R por um ideograma parecido) e os pesos passam de
32 para 16 bits. Uso: python gerar-leitor.py <det.onnx> <rec.onnx> <inference.yml do rec> assets/leitor
Precisa de: onnx, numpy, pyyaml.
"""
import json
import sys
import numpy as np
import onnx
import yaml
from onnx import TensorProto, helper, numpy_helper

LETRAS = set(''.join(map(chr, range(33, 127))) + 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ°ºª²³€£§®©™×÷±·•–—“”‘’…½¼¾')


def cortar(modelo, letras):
    """Deixa só as colunas das letras que interessam, na ordem do dicionário."""
    todas = [''] + letras + [' ']  # 0 é o 'nada' da leitura; o espaço vem no fim
    fica = [0] + [i for i, c in enumerate(todas) if c in LETRAS] + [len(todas) - 1]
    pesos = {i.name: i for i in modelo.graph.initializer}
    feitas = 0
    for nome, t in pesos.items():
        if t.dims and t.dims[-1] == len(todas):
            t.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(t)[..., fica].copy(), nome))
            feitas += 1
    assert feitas == 2, feitas  # a matriz e o deslocamento da última camada
    return [todas[i] for i in fica]


def meia(modelo):
    """Guarda os pesos em 16 bits; o leitor os abre de volta em 32 ao carregar."""
    novos = []
    for t in modelo.graph.initializer:
        if t.data_type != TensorProto.FLOAT or np.prod(t.dims) < 64:
            continue
        nome = t.name
        t.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(t).astype(np.float16), f'{nome}_16'))
        novos.append(helper.make_node('Cast', [f'{nome}_16'], [nome], to=TensorProto.FLOAT))
    for n in reversed(novos):
        modelo.graph.node.insert(0, n)


def main(det, rec, yml, saida):
    d, r = onnx.load(det), onnx.load(rec)
    letras = cortar(r, [str(c) for c in yaml.safe_load(open(yml, encoding='utf-8'))['PostProcess']['character_dict']])
    for m in (d, r):
        meia(m)
        del m.metadata_props[:]
        del m.graph.value_info[:]  # os tamanhos anotados são os de antes do corte
        onnx.checker.check_model(m)
    for saida_v in r.graph.output:
        saida_v.type.tensor_type.shape.dim[-1].dim_value = len(letras)
    onnx.save(d, f'{saida}/achar.onnx')
    onnx.save(r, f'{saida}/ler.onnx')
    json.dump(letras, open(f'{saida}/letras.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(letras), 'letras')


main(*sys.argv[1:5])
