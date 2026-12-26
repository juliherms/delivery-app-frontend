import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { EntregadorApi } from '../../core/api/entregador-api';
import { CadastrarEntregadorRequest } from '../../core/api/entregador.models';
import { Cabecalho } from '../../shared/cadastro/cabecalho';
import { criarEnvio } from '../../shared/cadastro/envio';
import { CONFLITO_EMAIL } from '../../shared/cadastro/erros-da-api';
import { mensagemDeErro } from '../../shared/cadastro/formulario';
import { Mascara } from '../../shared/mascara';
import * as v from '../../shared/validadores';

/** A API aceita texto livre; a lista é a do design. */
const VEICULOS = ['Moto', 'Bicicleta', 'Carro'];

function montarRequest(form: CadastrarEntregadorRequest): CadastrarEntregadorRequest {
  return {
    nome: form.nome.trim(),
    email: form.email.trim(),
    senha: form.senha,
    cpf: form.cpf.trim(),
    veiculo: form.veiculo,
  };
}

@Component({
  selector: 'app-entregador-cadastro',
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
  templateUrl: './entregador-cadastro.html',
  styleUrls: ['../../shared/cadastro/cadastro.scss', './entregador-cadastro.scss'],
  providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { hideRequiredMarker: true } }],
})
export class EntregadorCadastro {
  private readonly api = inject(EntregadorApi);
  private readonly tituloSucesso = viewChild<ElementRef<HTMLElement>>('tituloSucesso');

  protected readonly veiculos = VEICULOS;

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', v.obrigatorio],
    email: ['', v.email],
    senha: ['', v.senha],
    cpf: ['', v.cpf],
    veiculo: ['', v.veiculo],
  });

  protected readonly envio = criarEnvio({
    form: this.form,
    cadastrar: (valores) => this.api.cadastrar(montarRequest(valores)),
    campos: { nome: 'nome', email: 'email', senha: 'senha', cpf: 'cpf', veiculo: 'veiculo' },
    conflitos: {
      'CPF já cadastrado.': ['cpf', 'Este CPF já está cadastrado.'],
      ...CONFLITO_EMAIL,
    },
    tituloSucesso: this.tituloSucesso,
  });

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }
}
