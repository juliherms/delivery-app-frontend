import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import {
  ItemDaSacola,
  MAXIMO_POR_PRODUTO,
  RestauranteDaSacola,
  Sacola,
  subtotalDoItem,
  totais,
} from '../../core/sacola/sacola';
import { formatarReais } from '../../shared/moeda';
import { Confirmar, Pergunta } from '../../shared/painel/confirmar';
import { anuncioDoItem, anuncioDoLimite, contagemDeItens } from './anuncios';
import { ObservacaoDoItem } from './observacao-do-item';

/** O painel "Sua sacola", ao lado do cardápio de um restaurante. */
@Component({
  selector: 'app-painel-da-sacola',
  imports: [MatButtonModule, ObservacaoDoItem, RouterLink],
  templateUrl: './painel-da-sacola.html',
  styleUrl: './painel-da-sacola.scss',
})
export class PainelDaSacola {
  /** O restaurante do cardápio na tela. */
  readonly codigo = input.required<string>();
  readonly aberto = input.required<boolean>();
  /** Aberto por cima do cardápio, o painel tem o X. */
  readonly comFechar = input(false);
  readonly fechar = output<void>();

  private readonly sacola = inject(Sacola);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly injector = inject(Injector);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  private readonly dialogos = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private pergunta?: MatDialogRef<Confirmar, boolean>;

  constructor() {
    // Outra aba esvaziou ou trocou a sacola: a pergunta era sobre a que sumiu.
    effect(() => {
      if (!this.minha()) this.pergunta?.close();
    });
    // De um cardápio para outro, a pergunta não pode ficar aberta.
    this.destroyRef.onDestroy(() => this.pergunta?.close());
  }

  protected readonly vista = computed(() => {
    const sacola = this.sacola.atual();
    if (!sacola) return null;
    const { subtotal, total } = totais(sacola);
    const unidades = sacola.itens.reduce((soma, i) => soma + i.quantidade, 0);
    return {
      restaurante: sacola.restaurante,
      contagem: contagemDeItens(unidades),
      itens: sacola.itens.map((item) => ({
        ...item,
        unitario: formatarReais(item.preco),
        subtotal: formatarReais(subtotalDoItem(item)),
        noLimite: item.quantidade >= MAXIMO_POR_PRODUTO,
        dados: item,
      })),
      subtotal: formatarReais(subtotal),
      taxa: formatarReais(sacola.restaurante.taxaEntrega),
      total: formatarReais(total),
    };
  });

  /** A confirmação de "Limpar" está aberta. */
  perguntando(): boolean {
    return !!this.pergunta;
  }

  protected limpar(): void {
    const data: Pergunta = {
      titulo: 'Limpar sacola?',
      texto: 'Todos os itens e suas observações serão removidos.',
      acao: 'Limpar sacola',
    };
    this.pergunta = this.dialogos.open(Confirmar, {
      data,
      maxWidth: 'min(480px, 100vw - 32px)',
      panelClass: 'dialogo-marca',
      // O primeiro botão é o "Cancelar": confirmar sem querer apagaria tudo.
      autoFocus: 'button',
      ariaDescribedBy: 'confirmar-texto',
    });
    this.pergunta
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmou) => {
        this.pergunta = undefined;
        if (this.minha()) {
          if (!confirmou) return;
          this.sacola.esvaziar();
          this.anunciar('A sacola está vazia.');
        }
        // O botão "Limpar" some junto com os itens, levando o foco.
        afterNextRender(() => this.titulo().nativeElement.focus(), { injector: this.injector });
      });
  }

  private minha(): boolean {
    return this.sacola.atual()?.restaurante.codigo === this.codigo();
  }

  /** O restaurante é o que estava na tela: se outra aba trocou a sacola, nada é somado. */
  protected somar(restaurante: RestauranteDaSacola, item: ItemDaSacola): void {
    if (!this.sacola.atual()) return;
    const resultado = this.sacola.adicionar(restaurante, item);
    if (resultado === 'limite') this.anunciar(anuncioDoLimite(item.nome));
    else if (resultado === 'adicionado') this.anunciar(anuncioDoItem(this.sacola.atual(), item));
  }

  protected diminuir(item: ItemDaSacola, posicao: number): void {
    this.sacola.diminuir(item.codigo);
    this.anunciar(anuncioDoItem(this.sacola.atual(), item));
    if (item.quantidade > 1) return;
    // O item sai junto com o botão: o foco segue para o próximo, ou para o título.
    afterNextRender(
      () => {
        const proximo = this.tela.querySelectorAll<HTMLElement>('.diminuir')[posicao];
        (proximo ?? this.titulo().nativeElement).focus();
      },
      { injector: this.injector },
    );
  }

  /** Tecla presa: o foco passa ao "−" seguinte, e a repetição removeria item após item. */
  protected semRepetir(tecla: KeyboardEvent): void {
    if (tecla.repeat) tecla.preventDefault();
  }

  private anunciar(frase: string): void {
    void this.anunciador.announce(frase);
  }

  protected observar(codigo: string, texto: string): void {
    this.sacola.observar(codigo, texto);
  }
}
