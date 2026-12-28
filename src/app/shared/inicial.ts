/** As cores de fundo da inicial de um restaurante; o estilo está em `_inicial.scss`. */
const CORES = 6;

/** A mesma para o mesmo nome, em qualquer tela. */
export function corDe(nome: string): number {
  return [...nome].reduce((soma, letra) => soma + letra.codePointAt(0)!, 0) % CORES;
}

export function inicialDe(nome: string): string {
  return nome.trim().charAt(0).toUpperCase();
}
