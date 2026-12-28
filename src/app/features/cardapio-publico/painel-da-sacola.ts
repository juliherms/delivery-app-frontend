import { Component, ElementRef, computed, inject, input, viewChild } from '@angular/core';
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
    if (this.sacola.atual()) this.sacola.adicionar(restaurante, item);
  }

  protected diminuir(item: ItemDaSacola): void {
    // O item sai junto com o botão: o foco precisa de outro lugar.
    if (item.quantidade === 1) this.titulo().nativeElement.focus();
    this.sacola.diminuir(item.codigo);
  }

  protected observar(codigo: string, campo: EventTarget | null): void {
    this.sacola.observar(codigo, (campo as HTMLInputElement).value);
  }
}
