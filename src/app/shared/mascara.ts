import { Directive, ElementRef, inject, input } from '@angular/core';
import { NgControl } from '@angular/forms';

const MASCARAS = {
  cnpj: '00.000.000/0000-00',
  cpf: '000.000.000-00',
  cep: '00000-000',
  codigo: '000000',
};

/** Encaixa os dígitos no modelo; cada "0" recebe um dígito. Não deixa separador sobrando no fim. */
function aplicar(texto: string, modelo: string): string {
  const digitos = texto.replace(/\D/g, '');
  let resultado = '';
  let usados = 0;
  for (const caractere of modelo) {
    if (usados === digitos.length) break;
    resultado += caractere === '0' ? digitos[usados++] : caractere;
  }
  return resultado;
}

/** Posição logo depois do enésimo dígito. */
function posicaoApos(texto: string, quantidade: number): number {
  let posicao = 0;
  for (let vistos = 0; vistos < quantidade && posicao < texto.length; posicao++) {
    if (/\d/.test(texto[posicao])) vistos++;
  }
  return posicao;
}

@Directive({
  selector: 'input[appMascara]',
  host: { '(input)': 'formatar()', '(keydown.delete)': 'pularSeparador()' },
})
export class Mascara {
  readonly appMascara = input.required<keyof typeof MASCARAS>();

  private readonly campo = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly controle = inject(NgControl);

  /** Sem isto, Delete apaga o separador, a máscara o devolve e o cursor não sai do lugar. */
  protected pularSeparador(): void {
    const { value, selectionStart, selectionEnd } = this.campo;
    if (selectionStart === null || selectionStart !== selectionEnd) return;
    let posicao = selectionStart;
    while (posicao < value.length && /\D/.test(value[posicao])) posicao++;
    this.campo.setSelectionRange(posicao, posicao);
  }

  protected formatar(): void {
    const { value, selectionStart } = this.campo;
    const antes = value.slice(0, selectionStart ?? value.length).replace(/\D/g, '').length;
    const formatado = aplicar(value, MASCARAS[this.appMascara()]);
    this.controle.control!.setValue(formatado);
    this.campo.value = formatado;
    const posicao = posicaoApos(formatado, antes);
    this.campo.setSelectionRange(posicao, posicao);
  }
}
