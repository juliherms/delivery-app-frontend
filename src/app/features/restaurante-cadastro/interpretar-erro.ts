import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetails } from '../../core/api/problem-details';
import { CadastroForm } from './montar-request';

const ERRO_GERAL = 'Não foi possível concluir o cadastro. Tente novamente.';

/** Caminho do campo na API → campo da tela. */
const CAMPOS: Record<string, keyof CadastroForm> = {
  nomeResponsavel: 'nomeResponsavel',
  email: 'email',
  senha: 'senha',
  nomeRestaurante: 'nomeRestaurante',
  cnpj: 'cnpj',
  taxaEntrega: 'taxaEntrega',
  'endereco.cep': 'cep',
  'endereco.logradouro': 'logradouro',
  'endereco.numero': 'numero',
  'endereco.complemento': 'complemento',
  'endereco.bairro': 'bairro',
  'endereco.cidade': 'cidade',
  'endereco.uf': 'uf',
};

/** A API não diz o campo do 409: só o texto de `detail` o identifica. */
const CONFLITOS: Record<string, [keyof CadastroForm, string]> = {
  'CNPJ já cadastrado.': ['cnpj', 'Este CNPJ já está cadastrado.'],
  'Email já cadastrado.': ['email', 'Este email já está cadastrado.'],
};

export interface FalhaCadastro {
  campos: [keyof CadastroForm, string][];
  aviso: string | null;
}

export function interpretarErro({ status, error }: HttpErrorResponse): FalhaCadastro {
  const problema = (error ?? {}) as ProblemDetails;

  if (status === 409) {
    const conflito = CONFLITOS[problema.detail ?? ''];
    if (conflito) return { campos: [conflito], aviso: null };
  }

  if (status === 400) {
    if (!problema.errors?.length) return { campos: [], aviso: problema.detail ?? ERRO_GERAL };
    const campos: FalhaCadastro['campos'] = [];
    const semCampo: string[] = [];
    for (const { campo, mensagem } of problema.errors) {
      if (Object.hasOwn(CAMPOS, campo)) campos.push([CAMPOS[campo], mensagem]);
      else semCampo.push(mensagem);
    }
    return { campos, aviso: semCampo.join(' ') || null };
  }

  return { campos: [], aviso: ERRO_GERAL };
}
