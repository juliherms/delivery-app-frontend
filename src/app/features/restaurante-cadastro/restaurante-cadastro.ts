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
import { interpretarErro } from './interpretar-erro';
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
    Mascara,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './restaurante-cadastro.html',
  styleUrl: './restaurante-cadastro.scss',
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
    const erros = this.form.controls[campo].errors;
    return erros?.['mensagem'] ?? (erros ? 'Valor muito longo.' : '');
  }

  protected enviar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) return this.focarPrimeiroErro();
    this.enviando.set(true);
    this.aviso.set(null);
    const enviado = this.form.getRawValue();
    this.api.cadastrar(montarRequest(enviado)).subscribe({
      next: (restaurante) => this.cadastrado.set(restaurante),
      error: (erro: HttpErrorResponse) => this.mostrarErro(erro, enviado),
    });
  }

  /** O erro posto no campo some sozinho quando ele é editado, pois os validadores rodam de novo. */
  private mostrarErro(erro: HttpErrorResponse, enviado: CadastroForm): void {
    const { campos, aviso } = interpretarErro(erro);
    for (const [campo, mensagem] of campos) {
      // Editado durante o envio: o erro se refere a um valor que já não está na tela.
      if (this.form.controls[campo].value !== enviado[campo]) continue;
      this.form.controls[campo].setErrors({ mensagem });
      this.form.controls[campo].markAsTouched();
    }
    this.aviso.set(aviso);
    this.focarPrimeiroErro();
    this.enviando.set(false);
  }

  /** Segue a ordem da tela, e não a do formulário. */
  private focarPrimeiroErro(): void {
    const campos = this.form.controls;
    [...this.pagina.querySelectorAll<HTMLElement>('[formcontrolname]')]
      .find((el) => campos[el.getAttribute('formcontrolname') as keyof typeof campos].invalid)
      ?.focus();
  }
}
