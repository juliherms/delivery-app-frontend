import { Component, computed, input, output } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { Usuario } from '../../core/auth/token';

/** Cabeçalho das telas do visitante e do cliente. Vai num `<header>`. */
@Component({
  selector: 'header[appCabecalho]',
  imports: [MatMenuModule, RouterLink, RouterLinkActive],
  templateUrl: './cabecalho.html',
  styleUrl: './cabecalho.scss',
})
export class Cabecalho {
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
