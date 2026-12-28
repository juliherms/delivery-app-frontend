import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Sessao } from '../../core/auth/sessao';

/** Menu lateral das telas do Admin. Vai num `<nav>`, para a tela posicioná-lo. */
@Component({
  selector: 'nav[appMenuAdmin]',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <span class="marca">
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 11h18a9 9 0 0 1-18 0z" />
        <path d="M8 7c0-1 1-1.5 1-2.5M12 7c0-1 1-1.5 1-2.5M16 7c0-1 1-1.5 1-2.5" />
      </svg>
      Fominha <span class="perfil">Admin</span>
    </span>
    <a routerLink="/admin/restaurantes" routerLinkActive ariaCurrentWhenActive="page"
      >Restaurantes</a
    >
    <button type="button" class="sair" (click)="sair()">Sair</button>
  `,
  styleUrl: './menu.scss',
  styles: `
    .perfil {
      color: #53433f;
      font-size: 12px;
      font-weight: 500;
    }
  `,
})
export class MenuAdmin {
  private readonly sessao = inject(Sessao);
  private readonly router = inject(Router);

  protected sair(): void {
    this.sessao.encerrar();
    void this.router.navigate(['/entrar']);
  }
}
