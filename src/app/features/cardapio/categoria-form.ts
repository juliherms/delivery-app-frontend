import { Component, OnInit, inject, input } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Categoria } from '../../core/api/cardapio.models';
import * as v from '../../shared/validadores';
import { FormularioDoCardapio } from './formulario-do-cardapio';

const CAMPOS = { nome: 'nome', ordemExibicao: 'ordem' } as const;
const NOME_EM_USO = 'Já existe uma categoria com esse nome.';

/** Cria a categoria, ou altera a recebida em `categoria`. */
@Component({
  selector: 'app-categoria-form',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './categoria-form.html',
  styleUrls: ['../../shared/restaurante/icone.scss', './formulario.scss'],
  providers: [
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { hideRequiredMarker: true, subscriptSizing: 'dynamic' },
    },
  ],
})
export class CategoriaForm extends FormularioDoCardapio<Categoria> implements OnInit {
  readonly categoria = input.required<Categoria | null>();

  readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', v.obrigatorio],
    ordem: ['', v.ordem],
  });

  ngOnInit(): void {
    const categoria = this.categoria();
    if (categoria) {
      this.form.reset({ nome: categoria.nome, ordem: `${categoria.ordemExibicao ?? ''}` });
    }
  }

  /** Ao criar não há o que ter sumido. */
  protected override podeSumir(): boolean {
    return this.categoria() !== null;
  }

  protected enviar(): void {
    const enviado = this.form.getRawValue();
    const ordem = enviado.ordem.trim();
    const dados = {
      nome: enviado.nome.trim(),
      ...(ordem && { ordemExibicao: Number(ordem) }),
    };
    const categoria = this.categoria();
    this.acompanhar(
      categoria
        ? this.api.alterarCategoria(categoria.codigo, dados)
        : this.api.criarCategoria(dados),
      enviado,
      CAMPOS,
      { [NOME_EM_USO]: ['nome', NOME_EM_USO] },
    );
  }
}
