import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import {
  ItemDaSacola,
  MAXIMO_DA_OBSERVACAO,
  MAXIMO_POR_PRODUTO,
  RestauranteDaSacola,
  Sacola,
  subtotalDoItem,
  totais,
} from '../../core/sacola/sacola';
import { formatarReais } from '../../shared/moeda';
import { anuncioDoItem, anuncioDoLimite } from './anuncios';

/** O painel "Sua sacola", ao lado do cardápio de um restaurante. */
@Component({
  selector: 'app-painel-da-sacola',
  imports: [MatButtonModule, RouterLink],
  templateUrl: './painel-da-sacola.html',
  styleUrl: './painel-da-sacola.scss',
})
export class PainelDaSacola {
  /** O restaurante do cardápio na tela. */
  readonly codigo = input.required<string>();
  readonly aberto = input.required<boolean>();

  private readonly sacola = inject(Sacola);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly injector = inject(Injector);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly titulo = viewChild.required<ElementRef<HTMLElement>>('titulo');
  protected readonly maximoDaObservacao = MAXIMO_DA_OBSERVACAO;

  protected readonly vista = computed(() => {
    const sacola = this.sacola.atual();
    if (!sacola) return null;
    const { subtotal, total } = totais(sacola);
    return {
      restaurante: sacola.restaurante,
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

  protected observar(codigo: string, campo: EventTarget | null): void {
    this.sacola.observar(codigo, (campo as HTMLInputElement).value);
  }
}
