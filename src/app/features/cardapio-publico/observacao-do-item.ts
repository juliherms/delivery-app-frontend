import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
} from '@angular/core';
import { MAXIMO_DA_OBSERVACAO } from '../../core/sacola/sacola';

/** A observação de um item: o campo cresce com o texto e conta os caracteres. */
@Component({
  selector: 'app-observacao-do-item',
  templateUrl: './observacao-do-item.html',
  styleUrl: './observacao-do-item.scss',
})
export class ObservacaoDoItem {
  /** Distingue o contador de cada item. */
  readonly codigo = input.required<string>();
  readonly nome = input.required<string>();
  readonly texto = input.required<string>();
  readonly mudou = output<string>();
  protected readonly maximo = MAXIMO_DA_OBSERVACAO;
  private readonly injector = inject(Injector);
  private readonly tela = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * O campo quebra o texto sozinho, mas a observação é uma linha só. As quebras saem antes de o
   * navegador colar: depois, o `maxlength` já teria contado cada uma.
   */
  protected colar(evento: ClipboardEvent, campo: HTMLTextAreaElement): void {
    const colado = evento.clipboardData?.getData('text') ?? '';
    if (!/[\r\n]/.test(colado)) return;
    evento.preventDefault();
    const { selectionStart, selectionEnd, value } = campo;
    const cabe = this.maximo - value.length + (selectionEnd - selectionStart);
    const texto = emUmaLinha(colado).slice(0, cabe);
    campo.setRangeText(texto, selectionStart, selectionEnd, 'end');
    this.digitar(campo);
  }

  protected digitar(campo: HTMLTextAreaElement): void {
    // Quebra que não veio de colar (texto arrastado, por exemplo).
    if (/[\r\n]/.test(campo.value)) {
      const cursor = emUmaLinha(campo.value.slice(0, campo.selectionStart)).length;
      campo.value = emUmaLinha(campo.value);
      campo.setSelectionRange(cursor, cursor);
    }
    this.mudou.emit(campo.value);
    // Crescendo dentro da lista rolável da sacola, o campo não pode ficar cortado.
    afterNextRender(() => this.tela.scrollIntoView?.({ block: 'nearest' }), {
      injector: this.injector,
    });
  }
}

function emUmaLinha(texto: string): string {
  return texto.replace(/[\r\n]+/g, ' ');
}
