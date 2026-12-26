import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { ClienteApi } from '../../core/api/cliente-api';
import { Cabecalho } from '../../shared/cadastro/cabecalho';
import { criarEnvio } from '../../shared/cadastro/envio';
import { EMAIL_EM_USO } from '../../shared/cadastro/erros-da-api';
import { mensagemDeErro } from '../../shared/cadastro/formulario';
import { CamposEndereco } from '../../shared/endereco/campos-endereco';
import { controlesDeEndereco } from '../../shared/endereco/endereco';
import { Mascara } from '../../shared/mascara';
import * as v from '../../shared/validadores';
import { CAMPOS, CONFLITOS, CPF_EM_USO } from './mapa-da-api';
import { montarRequest } from './montar-request';

@Component({
  selector: 'app-cliente-cadastro',
  imports: [
    ReactiveFormsModule,
    Cabecalho,
    CamposEndereco,
    Mascara,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './cliente-cadastro.html',
  styleUrls: ['../../shared/cadastro/cadastro.scss', './cliente-cadastro.scss'],
  providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { hideRequiredMarker: true } }],
})
export class ClienteCadastro {
  private readonly api = inject(ClienteApi);
  private readonly tituloSucesso = viewChild<ElementRef<HTMLElement>>('tituloSucesso');
  private readonly avisoNoTopo = viewChild<ElementRef<HTMLElement>>('avisoNoTopo');

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', v.obrigatorio],
    email: ['', v.email],
    telefone: ['', v.telefone],
    cpf: ['', v.cpf],
    senha: ['', v.senha],
    ...controlesDeEndereco(),
  });

  protected readonly envio = criarEnvio({
    form: this.form,
    cadastrar: (valores) => this.api.cadastrar(montarRequest(valores)),
    campos: CAMPOS,
    conflitos: CONFLITOS,
    tituloSucesso: this.tituloSucesso,
    conflitoNoTopo: {
      casos: { [EMAIL_EM_USO]: 'email', [CPF_EM_USO]: 'cpf' },
      aviso: this.avisoNoTopo,
    },
  });

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }
}
