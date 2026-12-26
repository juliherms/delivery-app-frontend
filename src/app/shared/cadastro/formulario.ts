import { AbstractControl, FormGroup } from '@angular/forms';

export function mensagemDeErro(controle: AbstractControl): string {
  const erros = controle.errors;
  return erros?.['mensagem'] ?? (erros ? 'Valor muito longo.' : '');
}

/** Segue a ordem da tela, e não a do formulário. */
export function focarPrimeiroErro(tela: HTMLElement, form: FormGroup): void {
  [...tela.querySelectorAll<HTMLElement>('[formcontrolname]')]
    .find((el) => form.get(el.getAttribute('formcontrolname')!)?.invalid)
    ?.focus();
}

/**
 * Põe cada erro da API no seu campo. O erro some sozinho quando o campo é editado,
 * pois os validadores rodam de novo.
 */
export function marcarCampos<C extends string>(
  form: FormGroup,
  enviado: Record<C, unknown>,
  campos: [C, string][],
): void {
  for (const [campo, mensagem] of campos) {
    const controle = form.get(campo)!;
    // Editado durante o envio: o erro se refere a um valor que já não está na tela.
    if (controle.value !== enviado[campo]) continue;
    controle.setErrors({ mensagem });
    controle.markAsTouched();
  }
}
