import { Endereco, EnderecoResponse } from './endereco.models';

export interface CadastrarClienteRequest {
  nome: string;
  email: string;
  senha: string;
  cpf: string;
  telefone: string;
  endereco: Endereco;
}

export interface AtualizarClienteRequest {
  nome: string;
  telefone: string;
}

export interface ClienteResponse {
  codigo: string;
  nome: string;
  email: string;
  cpf: string;
  telefone: string;
  enderecos: EnderecoResponse[];
}
