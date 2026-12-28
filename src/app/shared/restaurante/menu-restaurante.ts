import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Sessao } from '../../core/auth/sessao';

/** Menu lateral das telas do restaurante. Vai num `<nav>`, para a tela posicioná-lo. */
@Component({
  selector: 'nav[appMenuRestaurante]',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <span class="marca">
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 11h18a9 9 0 0 1-18 0z" />
        <path d="M8 7c0-1 1-1.5 1-2.5M12 7c0-1 1-1.5 1-2.5M16 7c0-1 1-1.5 1-2.5" />
      </svg>
      Fominha
    </span>
    <a
      routerLink="/meu-restaurante"
      routerLinkActive
      ariaCurrentWhenActive="page"
      [routerLinkActiveOptions]="{ exact: true }"
      >Meu restaurante</a
    >
    <a routerLink="/meu-restaurante/cardapio" routerLinkActive ariaCurrentWhenActive="page"
      >Cardápio</a
    >
    <button type="button" class="sair" (click)="sair()">Sair</button>
  `,
  styleUrl: './menu-restaurante.scss',
})
export class MenuRestaurante {
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);

  protected sair(): void {
    this.sessao.encerrar();
    void this.router.navigate(['/entrar']);
  }
}
