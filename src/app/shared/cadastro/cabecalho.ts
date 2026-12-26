import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** O logotipo não é link: um clique descartaria o que foi digitado. */
@Component({
  selector: 'app-cabecalho',
  imports: [RouterLink],
  template: `
    <header>
      <span class="marca">
        <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 11h18a9 9 0 0 1-18 0z" />
          <path d="M8 7c0-1 1-1.5 1-2.5M12 7c0-1 1-1.5 1-2.5M16 7c0-1 1-1.5 1-2.5" />
        </svg>
        Fominha
        @if (publico()) {
          <small>para {{ publico() }}</small>
        }
      </span>
      <span class="entrar">Já tem conta? <a routerLink="/entrar">Entrar</a></span>
    </header>
  `,
  styleUrl: './cabecalho.scss',
})
export class Cabecalho {
  /** Ausente no cadastro de cliente. */
  readonly publico = input<string>();
}
