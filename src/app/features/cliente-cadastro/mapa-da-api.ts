import { Conflitos } from '../../shared/cadastro/erros-da-api';
import { CAMPOS_DE_ENDERECO } from '../../shared/endereco/endereco';
import { CadastroForm } from './montar-request';

/** Caminho do campo na API → campo da tela. */
export const CAMPOS: Record<string, keyof CadastroForm> = {
  nome: 'nome',
  email: 'email',
  senha: 'senha',
  cpf: 'cpf',
  telefone: 'telefone',
  ...CAMPOS_DE_ENDERECO,
};

export const CPF_EM_USO = 'CPF já cadastrado.';

export const CONFLITOS: Conflitos<keyof CadastroForm> = {
  [CPF_EM_USO]: ['cpf', 'Este CPF já está cadastrado.'],
};
