import { Component, OnInit, effect, inject, input, linkedSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Categoria, Produto } from '../../core/api/cardapio.models';
import { formatarValor, lerValor } from '../../shared/moeda';
import * as v from '../../shared/validadores';
import { FormularioDoCardapio } from './formulario-do-cardapio';

const CAMPOS = {
  categoriaCodigo: 'categoria',
  nome: 'nome',
  preco: 'preco',
  descricao: 'descricao',
} as const;
/** O `detail` do 409, que não diz o nome da categoria. */
const NOME_EM_USO = 'Já existe um produto com esse nome na categoria.';

/** Cria um produto, ou altera o recebido em `produto`. */
@Component({
  selector: 'app-produto-form',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './produto-form.html',
  styleUrls: ['../../shared/restaurante/icone.scss', './formulario.scss'],
  providers: [
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { hideRequiredMarker: true, subscriptSizing: 'dynamic' },
    },
  ],
})
export class ProdutoForm extends FormularioDoCardapio<Produto> implements OnInit {
  readonly produto = input.required<Produto | null>();
  /** A que vem escolhida num produto novo. */
  readonly categoriaInicial = input.required<string>();
  /** `null` enquanto não se sabe quais são, depois de uma busca que falhou. */
  readonly categorias = input.required<Categoria[] | null>();

  /** A última lista sabida: uma busca que falha não esvazia o campo. */
  protected readonly conhecidas = linkedSignal<Categoria[] | null, Categoria[]>({
    source: () => this.categorias(),
    computation: (lista, anterior) => lista ?? anterior?.value ?? [],
  });

  readonly form = inject(NonNullableFormBuilder).group({
    categoria: ['', v.obrigatorio],
    nome: ['', v.obrigatorio],
    preco: ['', v.preco],
    descricao: [''],
    disponivel: [true],
  });

  constructor() {
    super();
    // O nome só é repetido dentro de uma categoria: trocada a categoria, o erro do 409 não vale.
    this.form.controls.categoria.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.nome.updateValueAndValidity());
    // A categoria escolhida pode deixar de existir com o formulário aberto.
    effect(() => {
      const categorias = this.conhecidas();
      const escolhida = this.form.controls.categoria;
      if (!categorias.some((c) => c.codigo === escolhida.value)) {
        escolhida.setValue('');
      }
    });
  }

  ngOnInit(): void {
    const produto = this.produto();
    this.form.reset(
      produto
        ? {
            categoria: produto.categoriaCodigo,
            nome: produto.nome,
            preco: formatarValor(produto.preco),
            descricao: produto.descricao ?? '',
            disponivel: produto.disponivel,
          }
        : { categoria: this.categoriaInicial() },
    );
  }

  /** O nome recusado era o da categoria enviada; em outra, pode valer. */
  protected override aindaVale(campo: string, enviado: Record<string, unknown>): boolean {
    return campo !== 'nome' || enviado['categoria'] === this.form.controls.categoria.value;
  }

  protected enviar(): void {
    const enviado = this.form.getRawValue();
    const descricao = enviado.descricao.trim();
    const dados = {
      categoriaCodigo: enviado.categoria,
      nome: enviado.nome.trim(),
      ...(descricao && { descricao }),
      preco: lerValor(enviado.preco)!,
      disponivel: enviado.disponivel,
    };
    const categoria = this.conhecidas().find((c) => c.codigo === enviado.categoria)?.nome;
    const produto = this.produto();
    this.acompanhar(
      produto ? this.api.alterarProduto(produto.codigo, dados) : this.api.criarProduto(dados),
      enviado,
      CAMPOS,
      { [NOME_EM_USO]: ['nome', `Já existe um produto com esse nome em ${categoria}.`] },
    );
  }
}
