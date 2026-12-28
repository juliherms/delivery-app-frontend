/** O aviso dos produtos que saíram da sacola por não estarem mais disponíveis. */
export function frasesDosRetirados(nomes: string[]): string {
  if (!nomes.length) return '';
  if (nomes.length === 1) return `${nomes[0]} não está mais disponível e saiu da sacola.`;
  const lista = `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
  return `${lista} não estão mais disponíveis e saíram da sacola.`;
}
