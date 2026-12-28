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

function cpfValido(texto: string): boolean {
  if (!/^[\d.\- ]+$/.test(texto)) return false;
  const d = texto.replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1*$/.test(d)) return false;
  return [9, 10].every((posicao) => {
    let soma = 0;
    for (let i = 0; i < posicao; i++) soma += Number(d[i]) * (posicao + 1 - i);
    return Number(d[posicao]) === ((soma * 10) % 11) % 10;
  });
}

export const telefone = validador(
  (texto) => /^\(\d{2}\) \d{4,5}-\d{4}$/.test(texto),
  'Informe o telefone com DDD.',
);

export const cpf = validador(cpfValido, 'CPF inválido.');
export const cnpj = validador(cnpjValido, 'CNPJ inválido.');
export const cep = validador((texto) => /^\d{5}-?\d{3}$/.test(texto), 'CEP inválido.');
export const taxa = validador((texto) => lerValor(texto) !== null, 'Informe um valor como 7,90.');

export const preco = validador(
  (texto) => (lerValor(texto) ?? 0) > 0,
  'Informe um valor maior que zero, como 44,00.',
);

/** Opcional; quando informada, um inteiro que a API aceite. */
export const ordem: ValidatorFn = (controle: AbstractControl<string>) => {
  const texto = controle.value.trim();
  return !texto || (/^\d+$/.test(texto) && Number(texto) <= 2_147_483_647)
    ? null
    : { mensagem: 'Informe um número inteiro a partir de 0.' };
};

export const uf: ValidatorFn = (controle) =>
  controle.value ? null : { mensagem: 'Selecione a UF.' };

export const veiculo: ValidatorFn = (controle) =>
  controle.value ? null : { mensagem: 'Selecione o veículo.' };

export const numeroDoCartao = validador(
  (texto) => /^\d{13,19}$/.test(texto.replace(/ /g, '')),
  'O número do cartão tem de 13 a 19 dígitos.',
);

export const cvv = validador((texto) => /^\d{3,4}$/.test(texto), 'O CVV tem 3 ou 4 dígitos.');

const HOJE_EM_SAO_PAULO = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** MM/AAAA; o cartão vale até o fim do mês. */
export const validadeDoCartao: ValidatorFn = (controle: AbstractControl<string>) => {
  const texto = controle.value.trim();
  if (!texto) return { mensagem: 'Campo obrigatório.' };
  const [, mes, ano] = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(texto) ?? [];
  if (!mes) return { mensagem: 'Informe a validade como MM/AAAA.' };
  // O mesmo fuso da API.
  const [anoAtual, mesAtual] = HOJE_EM_SAO_PAULO.format(new Date()).split('-').map(Number);
  return Number(ano) * 12 + Number(mes) < anoAtual * 12 + mesAtual
    ? { mensagem: 'Cartão vencido.' }
    : null;
};
