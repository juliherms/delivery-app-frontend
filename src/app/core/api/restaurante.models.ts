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

/** Na resposta, o complemento ausente vem como null. */
export interface EnderecoResponse extends Omit<Endereco, 'complemento'> {
  complemento: string | null;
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
