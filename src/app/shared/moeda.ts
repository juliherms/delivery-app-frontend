/** "7", "7,9", "7.90" e "1.234,56". Ponto de milhar só vale com vírgula: "1.000" é ambíguo. */
const FORMATO = /^(\d{1,3}(\.\d{3})+,\d{1,2}|\d+([.,]\d{1,2})?)$/;
const MAXIMO = 100_000_000; // até 8 dígitos inteiros

export function lerValor(texto: string): number | null {
  const limpo = texto.trim();
  if (!FORMATO.test(limpo)) return null;
  const valor = Number(limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo);
  return valor < MAXIMO ? valor : null;
}

const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarReais(valor: number): string {
  return REAIS.format(valor);
}

const VALOR = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 });

/** Sem o "R$", no formato que `lerValor` aceita: para preencher um campo. */
export function formatarValor(valor: number): string {
  return VALOR.format(valor);
}
