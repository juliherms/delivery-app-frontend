export interface Endereco {
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
}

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
  endereco: Endereco;
  taxaEntrega: number;
  status: 'PENDENTE_APROVACAO' | 'ATIVO' | 'BLOQUEADO';
  aberto: boolean;
  emailResponsavel: string;
}
