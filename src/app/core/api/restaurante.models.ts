import { Endereco, EnderecoResponse } from './endereco.models';

export interface CadastrarRestauranteRequest {
  nomeResponsavel: string;
  email: string;
  senha: string;
  nomeRestaurante: string;
  cnpj: string;
  endereco: Endereco;
  taxaEntrega: number;
}

export interface RestauranteResponse {
  codigo: string;
  nome: string;
  cnpj: string;
  endereco: EnderecoResponse;
  taxaEntrega: number;
  status: 'PENDENTE_APROVACAO' | 'ATIVO' | 'BLOQUEADO';
  aberto: boolean;
  emailResponsavel: string;
}

export interface RestauranteResumo {
  codigo: string;
  nome: string;
  cidade: string;
  uf: string;
  taxaEntrega: number;
  aberto: boolean;
}
