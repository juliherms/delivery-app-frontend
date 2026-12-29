import { Component, computed, input, output } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { Usuario } from '../../core/auth/token';

/** Cabeçalho da lista com a marca nova. As outras telas continuam com o `header[appTopo]`. */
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
