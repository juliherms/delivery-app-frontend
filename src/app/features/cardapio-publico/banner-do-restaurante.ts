import { Component, input } from '@angular/core';
import { Params, RouterLink } from '@angular/router';

export interface RestauranteNoBanner {
  nome: string;
  local: string;
  taxa: string;
  aberto: boolean;
}

/** O banner do cardápio: quem é o restaurante, se está aberto e quanto custa a entrega. */
@Component({
  selector: 'app-banner-do-restaurante',
  imports: [RouterLink],
  templateUrl: './banner-do-restaurante.html',
  styleUrl: './banner-do-restaurante.scss',
})
export class BannerDoRestaurante {
  /** Ausente enquanto o cardápio não chega. */
  readonly restaurante = input<RestauranteNoBanner>();
  /** A busca em que a pessoa estava na lista. */
  readonly voltar = input.required<Params>();
}
