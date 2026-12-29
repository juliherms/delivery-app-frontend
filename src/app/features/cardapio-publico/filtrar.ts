/** Sem acentos, maiúsculas nem pontuação: "Coca-Cola" é "coca cola". */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Os produtos com todas as palavras do termo no próprio nome ou no da categoria.
 * As categorias sem nenhum somem; sem termo, o cardápio volta inteiro.
 */
export function filtrar<P extends { nome: string }, C extends { nome: string; produtos: P[] }>(
  categorias: C[],
  termo: string,
): C[] {
  const palavras = normalizar(termo).split(' ').filter(Boolean);
  if (!palavras.length) return categorias;
  return categorias
    .map((c) => ({
      ...c,
      produtos: c.produtos.filter((p) => {
        const onde = normalizar(`${p.nome} ${c.nome}`);
        return palavras.every((palavra) => onde.includes(palavra));
      }),
    }))
    .filter((c) => c.produtos.length);
}
