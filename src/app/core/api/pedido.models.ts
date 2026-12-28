import { Endereco, EnderecoResponse } from './endereco.models';

export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'CARTAO_CREDITO';

export type StatusPedido =
  | 'AGUARDANDO_PAGAMENTO'
  | 'CONFIRMADO'
  | 'EM_PREPARO'
  | 'PRONTO_PARA_RETIRADA'
  | 'ENTREGADOR_ATRIBUIDO'
  | 'SAIU_PARA_ENTREGA'
  | 'ENTREGUE'
  | 'CANCELADO';

export type StatusPagamento =
  'PENDENTE' | 'APROVADO' | 'RECUSADO' | 'EXPIRADO' | 'ESTORNADO' | 'PAGO' | 'CANCELADO';

export interface CriarPedidoRequest {
  restauranteCodigo: string;
  formaPagamento: FormaPagamento;
  itens: { produtoCodigo: string; quantidade: number; observacao?: string }[];
  trocoPara?: number;
  /** Só quando não é o do cadastro. */
  enderecoEntrega?: Endereco;
  /** Só existe durante o envio: nunca é guardado no navegador. */
  cartao?: { numero: string; validade: string; cvv: string; titular: string };
}

/** Os campos ausentes na resposta são os que não se aplicam. */
export interface PedidoResponse {
  codigo: string;
  restaurante: { codigo: string; nome: string };
  status: StatusPedido;
  formaPagamento: FormaPagamento;
  itens: {
    nomeProduto: string;
    precoUnitario: number;
    quantidade: number;
    observacao?: string;
    subtotal: number;
  }[];
  enderecoEntrega: EnderecoResponse;
  subtotal: number;
  taxaEntrega: number;
  total: number;
  pagamento?: {
    status: StatusPagamento;
    trocoPara?: number;
    codigoPix?: string;
    expiraEm?: string;
    ultimos4Digitos?: string;
    bandeira?: string;
  };
}

/** O pedido na lista do cliente, sem os itens. */
export interface PedidoResumo {
  codigo: string;
  restaurante: { codigo: string; nome: string };
  formaPagamento: FormaPagamento;
  status: StatusPedido;
  total: number;
  criadoEm: string;
}
