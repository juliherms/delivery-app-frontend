import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { RestauranteApi } from '../../core/api/restaurante-api';
import { RestauranteResponse } from '../../core/api/restaurante.models';
import { Mascara } from '../../shared/mascara';
import * as v from '../../shared/validadores';
import { Cabecalho } from '../../shared/cadastro/cabecalho';
import { interpretarErro } from '../../shared/cadastro/erros-da-api';
import { focarPrimeiroErro, marcarCampos, mensagemDeErro } from '../../shared/cadastro/formulario';
import { CAMPOS, CONFLITOS } from './mapa-da-api';
import { CadastroForm, montarRequest } from './montar-request';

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
  private readonly pagina = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly tituloSucesso = viewChild<ElementRef<HTMLElement>>('tituloSucesso');

  protected readonly ufs = UFS;
  protected readonly enviando = signal(false);
  protected readonly cadastrado = signal<RestauranteResponse | null>(null);

  protected readonly aviso = signal<string | null>(null);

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

  constructor() {
    // Levar o foco ao título faz o leitor de tela anunciar o resultado.
    effect(() => this.tituloSucesso()?.nativeElement.focus());
  }

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }

  protected enviar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) return focarPrimeiroErro(this.pagina, this.form);
    this.enviando.set(true);
    this.aviso.set(null);
    const enviado = this.form.getRawValue();
    this.api.cadastrar(montarRequest(enviado)).subscribe({
      next: (restaurante) => this.cadastrado.set(restaurante),
      error: (erro: HttpErrorResponse) => this.mostrarErro(erro, enviado),
    });
  }

  private mostrarErro(erro: HttpErrorResponse, enviado: CadastroForm): void {
    const { campos, aviso } = interpretarErro(erro, CAMPOS, CONFLITOS);
    marcarCampos(this.form, enviado, campos);
    this.aviso.set(aviso);
    focarPrimeiroErro(this.pagina, this.form);
    this.enviando.set(false);
  }
}
