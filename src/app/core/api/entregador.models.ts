export interface CadastrarEntregadorRequest {
  nome: string;
  email: string;
  senha: string;
  cpf: string;
  veiculo: string;
}

export interface EntregadorResponse {
  codigo: string;
  nome: string;
  email: string;
  cpf: string;
  veiculo: string;
  status: 'PENDENTE_APROVACAO' | 'ATIVO' | 'BLOQUEADO';
  disponivel: boolean;
}
