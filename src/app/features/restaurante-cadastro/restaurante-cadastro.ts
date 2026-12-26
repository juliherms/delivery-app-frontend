import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { Mascara } from '../../shared/mascara';
import * as v from '../../shared/validadores';
import { Cabecalho } from '../../shared/cadastro/cabecalho';
import { criarEnvio } from '../../shared/cadastro/envio';
import { mensagemDeErro } from '../../shared/cadastro/formulario';
import { CAMPOS, CONFLITOS } from './mapa-da-api';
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
    Cabecalho,
    Mascara,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './restaurante-cadastro.html',
  styleUrl: '../../shared/cadastro/cadastro.scss',
  providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { hideRequiredMarker: true } }],
})
export class RestauranteCadastro {
  private readonly api = inject(RestauranteApi);
  private readonly tituloSucesso = viewChild<ElementRef<HTMLElement>>('tituloSucesso');

  protected readonly ufs = UFS;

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

  protected readonly envio = criarEnvio({
    form: this.form,
    cadastrar: (valores) => this.api.cadastrar(montarRequest(valores)),
    campos: CAMPOS,
    conflitos: CONFLITOS,
    tituloSucesso: this.tituloSucesso,
  });

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }
}
