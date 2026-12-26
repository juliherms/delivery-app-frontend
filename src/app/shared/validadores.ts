import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { lerValor } from './moeda';

/** Cada validador devolve a própria mensagem em `mensagem`. */
function validador(valido: (texto: string) => boolean, mensagem: string): ValidatorFn {
  return (controle: AbstractControl<string>): ValidationErrors | null => {
    const texto = controle.value.trim();
    if (!texto) return { mensagem: 'Campo obrigatório.' };
    return valido(texto) ? null : { mensagem };
  };
}

export const obrigatorio = validador(() => true, '');

export const email = validador(
  (texto) => !Validators.email({ value: texto } as AbstractControl),
  'Informe um email válido.',
);

export const senha: ValidatorFn = (controle: AbstractControl<string>) => {
  const valor = controle.value;
  if (!valor.trim()) return { mensagem: 'Campo obrigatório.' };
  return valor.length >= 8 && valor.length <= 72
    ? null
    : { mensagem: 'A senha deve ter de 8 a 72 caracteres.' };
};

function cnpjValido(texto: string): boolean {
  if (!/^[\d./\- ]+$/.test(texto)) return false;
  const d = texto.replace(/\D/g, '');
  if (d.length !== 14 || /^(\d)\1*$/.test(d)) return false;
  const pesos = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return [12, 13].every((posicao) => {
    const soma = pesos.slice(-posicao).reduce((total, peso, i) => total + peso * Number(d[i]), 0);
    const resto = soma % 11;
    return Number(d[posicao]) === (resto < 2 ? 0 : 11 - resto);
  });
}

export const cnpj = validador(cnpjValido, 'CNPJ inválido.');
export const cep = validador((texto) => /^\d{5}-?\d{3}$/.test(texto), 'CEP inválido.');
export const taxa = validador((texto) => lerValor(texto) !== null, 'Informe um valor como 7,90.');

export const uf: ValidatorFn = (controle) =>
  controle.value ? null : { mensagem: 'Selecione a UF.' };
