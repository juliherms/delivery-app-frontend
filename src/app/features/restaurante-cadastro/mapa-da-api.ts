import { CONFLITO_EMAIL, Conflitos } from '../../shared/cadastro/erros-da-api';
import { CAMPOS_DE_ENDERECO } from '../../shared/endereco/endereco';
import { CadastroForm } from './montar-request';

/** Caminho do campo na API → campo da tela. */
export const CAMPOS: Record<string, keyof CadastroForm> = {
  nomeResponsavel: 'nomeResponsavel',
  email: 'email',
  senha: 'senha',
  nomeRestaurante: 'nomeRestaurante',
  cnpj: 'cnpj',
  taxaEntrega: 'taxaEntrega',
  ...CAMPOS_DE_ENDERECO,
};

export const CONFLITOS: Conflitos<keyof CadastroForm> = {
  'CNPJ já cadastrado.': ['cnpj', 'Este CNPJ já está cadastrado.'],
  ...CONFLITO_EMAIL,
};
