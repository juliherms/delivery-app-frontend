import { Router } from '@angular/router';

const CHAVE = 'fominha.destino';

/**
 * Para onde levar quem precisou entrar no meio de um caminho. Fica em `sessionStorage`: sobrevive
 * a um cadastro feito antes do login, mas só na mesma aba.
 */
export function lembrarDestino(caminho: string): void {
  try {
    sessionStorage.setItem(CHAVE, caminho);
  } catch {
    // Sem armazenamento não há login: não há o que lembrar.
  }
}

export function esquecerDestino(): void {
  try {
    sessionStorage.removeItem(CHAVE);
  } catch {
    // Idem.
  }
}

function destino(): string | null {
  try {
    return sessionStorage.getItem(CHAVE);
  } catch {
    return null;
  }
}

/** O que vem depois do login. O destino só é esquecido quando a página abre. */
export function abrirDestino(router: Router): Promise<void> {
  // O destino é um endereço, que pode ter parâmetros, e não uma lista de segmentos.
  return router.navigateByUrl(destino() ?? '/inicio').then(esquecerDestino);
}
