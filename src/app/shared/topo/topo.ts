import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { Usuario } from '../../core/auth/token';

/** Cabeçalho das telas do site, as do visitante e do cliente. Vai num `<header>`. */
@Component({
  selector: 'header[appTopo]',
  imports: [MatButtonModule, MatMenuModule, RouterLink, RouterLinkActive],
  template: `
    <span class="marca">
      <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 11h18a9 9 0 0 1-18 0z" />
        <path d="M8 7c0-1 1-1.5 1-2.5M12 7c0-1 1-1.5 1-2.5M16 7c0-1 1-1.5 1-2.5" />
      </svg>
      Fominha
    </span>
    <nav aria-label="Principal">
      @if (dentroDeRestaurantes()) {
        <a routerLink="/" aria-current="true">Restaurantes</a>
      } @else {
        <a
          routerLink="/"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="soOCaminho"
          >Restaurantes</a
        >
      }
      @if (perfil() === 'Cliente') {
        <a
          routerLink="/pedidos"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="soOCaminho"
          >Meus pedidos</a
        >
        <a routerLink="/minha-conta" routerLinkActive ariaCurrentWhenActive="page">Minha conta</a>
      }
    </nav>

    @if (perfil() === 'Cliente') {
      <button mat-button type="button" class="usuario" [matMenuTriggerFor]="menu">
        <span class="inicial" aria-hidden="true">{{ inicial() }}</span>
        <span class="nome">{{ nome() }}</span>
      </button>
      <mat-menu #menu="matMenu" xPosition="before">
        <button mat-menu-item type="button" (click)="sair.emit()">Sair</button>
      </mat-menu>
    } @else if (perfil()) {
      <button mat-stroked-button type="button" class="acao" (click)="sair.emit()">Sair</button>
    } @else {
      <a mat-stroked-button class="acao" routerLink="/entrar">Entrar</a>
    }
  `,
  styleUrl: './topo.scss',
})
export class Topo {
  /** `null` é o visitante. */
  readonly perfil = input.required<Usuario['perfil'] | null>();
  readonly nome = input('');
  /** Numa tela filha da lista, como o cardápio, o link continua marcado. */
  readonly dentroDeRestaurantes = input(false);
  readonly sair = output<void>();

  /** Busca e página vão no endereço e não tiram o destaque do link. */
  protected readonly soOCaminho: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };

  protected readonly inicial = computed(() => this.nome().trim().charAt(0).toUpperCase());
}
