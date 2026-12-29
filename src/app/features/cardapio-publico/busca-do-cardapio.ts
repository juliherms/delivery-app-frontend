import { Component, ElementRef, model, viewChild } from '@angular/core';

/** O campo que filtra o cardápio. */
@Component({
  selector: 'app-busca-do-cardapio',
  templateUrl: './busca-do-cardapio.html',
  styleUrl: './busca-do-cardapio.scss',
})
export class BuscaDoCardapio {
  readonly termo = model.required<string>();
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');

  /** Apaga o texto e devolve o foco ao campo: o botão acionado some. */
  limpar(): void {
    this.termo.set('');
    this.campo().nativeElement.focus();
  }
}
