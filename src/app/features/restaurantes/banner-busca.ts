import { Component, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';

/** O banner laranja da lista, com o título e a busca. */
@Component({
  selector: 'app-banner-busca',
  imports: [ReactiveFormsModule],
  templateUrl: './banner-busca.html',
  styleUrl: './banner-busca.scss',
})
export class BannerBusca {
  readonly form =
    input.required<FormGroup<{ nome: FormControl<string>; cidade: FormControl<string> }>>();
  readonly buscar = output<void>();
}
