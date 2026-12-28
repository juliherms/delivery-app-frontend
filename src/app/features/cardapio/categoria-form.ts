import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CardapioApi } from '../../core/api/cardapio-api';
import { Categoria } from '../../core/api/cardapio.models';
import { interpretarErro } from '../../shared/cadastro/erros-da-api';
import { focarPrimeiroErro, marcarCampos, mensagemDeErro } from '../../shared/cadastro/formulario';
import * as v from '../../shared/validadores';

const CAMPOS = { nome: 'nome', ordemExibicao: 'ordem' } as const;
const NOME_EM_USO = 'Já existe uma categoria com esse nome.';
const FALHA_AO_SALVAR = 'Não foi possível salvar. Tente novamente.';

/** Cria a categoria, ou altera a recebida em `categoria`. */
@Component({
  selector: 'app-categoria-form',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  templateUrl: './categoria-form.html',
  styleUrls: ['../../shared/restaurante/icone.scss', './categoria-form.scss'],
  providers: [
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { hideRequiredMarker: true, subscriptSizing: 'dynamic' },
    },
  ],
})
export class CategoriaForm implements OnInit {
  readonly categoria = input.required<Categoria | null>();
  readonly salva = output<Categoria>();
  readonly fechado = output<void>();
  /** A categoria em edição já não existe na API. */
  readonly sumiu = output<void>();

  private readonly api = inject(CardapioApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly enviando = signal(false);
  /** Enquanto for `true` o formulário não pode ser fechado: a resposta se perderia. */
  readonly salvando = this.enviando.asReadonly();
  protected readonly aviso = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: ['', v.obrigatorio],
    ordem: ['', v.ordem],
  });

  constructor() {
    afterNextRender(() => this.focar());
  }

  ngOnInit(): void {
    const categoria = this.categoria();
    if (categoria) {
      this.form.reset({ nome: categoria.nome, ordem: `${categoria.ordemExibicao ?? ''}` });
    }
  }

  focar(): void {
    this.tela.querySelector('input')!.focus();
  }

  protected erro(campo: keyof typeof this.form.controls): string {
    return mensagemDeErro(this.form.controls[campo]);
  }

  protected fechar(): void {
    if (!this.salvando()) this.fechado.emit();
  }

  protected salvar(): void {
    if (this.salvando()) return;
    if (this.form.invalid) return focarPrimeiroErro(this.tela, this.form);
    this.enviando.set(true);
    this.aviso.set(null);
    const enviado = this.form.getRawValue();
    const ordem = enviado.ordem.trim();
    const dados = {
      nome: enviado.nome.trim(),
      ...(ordem && { ordemExibicao: Number(ordem) }),
    };
    const categoria = this.categoria();
    (categoria
      ? this.api.alterarCategoria(categoria.codigo, dados)
      : this.api.criarCategoria(dados)
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (salva) => this.salva.emit(salva),
        error: (erro: HttpErrorResponse) => this.aoFalhar(erro, enviado),
      });
  }

  private aoFalhar(erro: HttpErrorResponse, enviado: { nome: string; ordem: string }): void {
    this.enviando.set(false);
    // No 401 o interceptor já encerra a sessão e leva ao login.
    if (erro.status === 401) return;
    if (erro.status === 404 && this.categoria()) return this.sumiu.emit();
    const falha = interpretarErro(
      erro,
      CAMPOS,
      { [NOME_EM_USO]: ['nome', NOME_EM_USO] },
      FALHA_AO_SALVAR,
    );
    marcarCampos(this.form, enviado, falha.campos);
    this.aviso.set(falha.aviso);
    focarPrimeiroErro(this.tela, this.form);
  }
}
