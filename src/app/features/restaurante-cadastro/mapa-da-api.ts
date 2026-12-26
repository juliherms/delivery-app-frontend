import { Conflitos } from '../../shared/cadastro/erros-da-api';
import { CadastroForm } from './montar-request';

/** Caminho do campo na API → campo da tela. */
export const CAMPOS: Record<string, keyof CadastroForm> = {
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

export const CONFLITOS: Conflitos<keyof CadastroForm> = {
  'CNPJ já cadastrado.': ['cnpj', 'Este CNPJ já está cadastrado.'],
  'Email já cadastrado.': ['email', 'Este email já está cadastrado.'],
};
