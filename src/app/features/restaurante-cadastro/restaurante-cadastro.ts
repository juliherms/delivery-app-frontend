import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { RestauranteResponse } from '../../core/api/restaurante.models';
import { Mascara } from '../../shared/mascara';
import * as v from '../../shared/validadores';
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
    Mascara,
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
    nomeResponsavel: ['', v.obrigatorio],
    email: ['', v.email],
    senha: ['', v.senha],
    nomeRestaurante: ['', v.obrigatorio],
    cnpj: ['', v.cnpj],
    taxaEntrega: ['', v.taxa],
    cep: ['', v.cep],
    logradouro: ['', v.obrigatorio],
    numero: ['', v.obrigatorio],
    complemento: '',
    bairro: ['', v.obrigatorio],
    cidade: ['', v.obrigatorio],
    uf: ['', v.uf],
  });

  protected erro(campo: keyof typeof this.form.controls): string {
    const erros = this.form.controls[campo].errors;
    return erros?.['mensagem'] ?? (erros ? 'Valor muito longo.' : '');
  }

  protected enviar(): void {
    if (this.enviando() || this.form.invalid) return;
    this.enviando.set(true);
    this.api.cadastrar(montarRequest(this.form.getRawValue())).subscribe({
      next: (restaurante) => this.cadastrado.set(restaurante),
      // As mensagens de erro entram na feat 3 do plano.
      error: () => this.enviando.set(false),
    });
  }
}
