import { Component, input, output } from '@angular/core';

/** A barra fixa do celular, que abre a sacola sem rolar o cardápio. */
@Component({
  selector: 'app-barra-da-sacola',
  templateUrl: './barra-da-sacola.html',
  styleUrl: './barra-da-sacola.scss',
})
export class BarraDaSacola {
  readonly unidades = input.required<number>();
  /** "1 item", "4 itens". */
  readonly contagem = input.required<string>();
  readonly total = input.required<string>();
  readonly abrir = output<void>();
}
