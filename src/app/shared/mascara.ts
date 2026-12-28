import { Directive, ElementRef, inject, input } from '@angular/core';
import { NgControl } from '@angular/forms';

const MASCARAS = {
  cnpj: '00.000.000/0000-00',
  cpf: '000.000.000-00',
  cep: '00000-000',
  codigo: '000000',
  validade: '00/0000',
  // Fixo tem 10 dígitos; celular, 11.
  telefone: (digitos: string) => (digitos.length > 10 ? '(00) 00000-0000' : '(00) 0000-0000'),
};

/** Encaixa os dígitos no modelo; cada "0" recebe um dígito. Não deixa separador sobrando no fim. */
function aplicar(texto: string, mascara: keyof typeof MASCARAS): string {
  let digitos = texto.replace(/\D/g, '');
  if (mascara === 'telefone') {
    // "+" e "+5" ainda podem virar "+55": apagar agora faria o 55 parecer o DDD.
    if (/^\s*\+5?$/.test(texto)) return texto;
    // Código do país, com "+" ou colado cru: cortar no 11º dígito daria outro número.
    if (/^\s*(\+55|55\d{10,11}\s*$)/.test(texto)) digitos = digitos.slice(2);
  }
  const escolhida = MASCARAS[mascara];
  const modelo = typeof escolhida === 'function' ? escolhida(digitos) : escolhida;
  let resultado = '';
  let usados = 0;
  for (const caractere of modelo) {
    if (usados === digitos.length) break;
    resultado += caractere === '0' ? digitos[usados++] : caractere;
  }
  return resultado;
}

/**
 * Para mostrar um telefone já guardado. Só formata o que tem o desenho brasileiro (DDD e número);
 * o resto sai como veio, para a edição não gravar um número estrangeiro reformatado.
 */
export function formatarTelefone(guardado: string): string {
  const brasileiro = /^\s*\(?\d{2}\)?[ .-]?\d{4,5}[ .-]?\d{4}\s*$/.test(guardado);
  return brasileiro ? aplicar(guardado, 'telefone') : guardado;
}

/** Para mostrar um CNPJ guardado só com os dígitos. */
export function formatarCnpj(digitos: string): string {
  return aplicar(digitos, 'cnpj');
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
    const formatado = aplicar(value, this.appMascara());
    this.controle.control!.setValue(formatado);
    // Nada mudou, o cursor já está certo. Recalcular o poria antes de um "+" sem dígitos.
    if (formatado === value) return;
    this.campo.value = formatado;
    const posicao = posicaoApos(formatado, antes);
    this.campo.setSelectionRange(posicao, posicao);
  }
}
