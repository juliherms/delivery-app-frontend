import { DestroyRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Sessao } from './sessao';

/** Leva ao login quando a sessão vence com a tela aberta. Chamar no construtor da tela. */
export function vigiarVencimento(venceEm: number): void {
  const sessao = inject(Sessao);
  const router = inject(Router);
  const vencer = () => {
    sessao.expirar();
    void router.navigate(['/entrar']);
  };
  const relogio = setTimeout(vencer, venceEm - Date.now());
  // O temporizador pode atrasar se o computador dormir: confere de novo ao voltar à aba.
  const conferir = () => Date.now() >= venceEm && vencer();
  document.addEventListener('visibilitychange', conferir);
  inject(DestroyRef).onDestroy(() => {
    clearTimeout(relogio);
    document.removeEventListener('visibilitychange', conferir);
  });
}
