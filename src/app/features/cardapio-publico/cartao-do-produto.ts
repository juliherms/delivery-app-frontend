import { Component, input, output } from '@angular/core';

/** Um produto do cardápio. A área do botão "Adicionar" cobre o cartão inteiro. */
@Component({
  selector: 'app-cartao-do-produto',
  templateUrl: './cartao-do-produto.html',
  styleUrl: './cartao-do-produto.scss',
})
export class CartaoDoProduto {
  readonly nome = input.required<string>();
  readonly descricao = input.required<string | null>();
  readonly preco = input.required<string>();
  /** O restaurante está fechado. */
  readonly fechado = input.required<boolean>();
  readonly noLimite = input.required<boolean>();
  /** Mostra o "✓". */
  readonly adicionado = input.required<boolean>();
  /** Leva o botão, para o foco poder voltar a ele. */
  readonly adicionar = output<EventTarget | null>();
}
