import { Component, input } from '@angular/core';

export interface LinhaDoPedido {
  quantidade: number;
  nome: string;
  observacao?: string | null;
  /** O subtotal da linha, já em reais. */
  valor: string;
}

/** Os itens e os totais de um pedido, como o resumo os mostra. */
@Component({
  selector: 'app-itens-do-pedido',
  templateUrl: './itens-do-pedido.html',
  styleUrl: './itens-do-pedido.scss',
})
export class ItensDoPedido {
  readonly itens = input.required<LinhaDoPedido[]>();
  readonly subtotal = input.required<string>();
  readonly taxa = input.required<string>();
  readonly total = input.required<string>();
}
