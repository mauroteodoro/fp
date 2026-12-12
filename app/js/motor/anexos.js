// Lista de comprovantes de um lançamento, sem depender do Firebase.
// `anexos` (Norte) é a lista; `anexo` (app atual) guarda a URL do primeiro.

/** Lista atual de comprovantes de um documento cru (inclui o anexo antigo). */
export function anexosDoDoc(doc) {
  const lista = Array.isArray(doc?.anexos) ? doc.anexos.filter((a) => a && a.url) : [];
  // Se o app atual trocou o anexo depois, ele aparece primeiro como "legado".
  if (doc?.anexo && !lista.some((a) => a.url === doc.anexo)) {
    const pdf = /\.pdf(\?|$)/i.test(doc.anexo) || doc.anexo.startsWith('data:application/pdf') || /%2F[^?]+\.pdf/i.test(doc.anexo);
    return [{ url: doc.anexo, nome: 'Comprovante', tipo: pdf ? 'pdf' : 'imagem', legado: true }, ...lista];
  }
  return lista;
}

/** Aplica a lista ao documento: `anexos` completo e `anexo` = URL do primeiro. */
export function comAnexos(doc, lista) {
  return { ...doc, anexos: lista, anexo: lista[0]?.url ?? null };
}
