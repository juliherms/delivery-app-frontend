import { MAXIMO_POR_PRODUTO, SacolaAtual, totais } from '../../core/sacola/sacola';
import { formatarReais } from '../../shared/moeda';

/** O que dizer depois de uma ação sobre um produto: o que houve com ele e o total, numa frase só. */
export function anuncioDoItem(
  sacola: SacolaAtual | null,
  { codigo, nome }: { codigo: string; nome: string },
): string {
  if (!sacola) return `${nome} saiu da sacola. A sacola está vazia.`;
  const item = sacola.itens.find((i) => i.codigo === codigo);
  const houve = item ? `${nome}: ${item.quantidade} na sacola.` : `${nome} saiu da sacola.`;
  return `${houve} Total ${formatarReais(totais(sacola).total)}.`;
}

export function anuncioDoLimite(nome: string): string {
  return `${nome}: a sacola já tem o máximo de ${MAXIMO_POR_PRODUTO}.`;
}

export function contagemDeItens(unidades: number): string {
  return unidades === 1 ? '1 item' : `${unidades} itens`;
}
