import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { RestauranteResponse } from '../../core/api/restaurante.models';
import { montarRequest } from './montar-request';

const UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];

@Component({
  selector: 'app-restaurante-cadastro',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './restaurante-cadastro.html',
  styleUrl: './restaurante-cadastro.scss',
})
export class RestauranteCadastro {
  private readonly api = inject(RestauranteApi);

  protected readonly ufs = UFS;
  protected readonly enviando = signal(false);
  protected readonly cadastrado = signal<RestauranteResponse | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    nomeResponsavel: '',
    email: '',
    senha: '',
    nomeRestaurante: '',
    cnpj: '',
    taxaEntrega: '',
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
  });

  protected enviar(): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.api.cadastrar(montarRequest(this.form.getRawValue())).subscribe({
      next: (restaurante) => this.cadastrado.set(restaurante),
      // As mensagens de erro entram na feat 3 do plano.
      error: () => this.enviando.set(false),
    });
  }
}
