export interface Categoria {
  codigo: string;
  nome: string;
  ordemExibicao: number | null;
}

export interface Produto {
  codigo: string;
  categoriaCodigo: string;
  nome: string;
  descricao: string | null;
  preco: number;
  disponivel: boolean;
}

export interface PaginaProdutos {
  content: Produto[];
  page: number;
  size: number;
  totalElements: number;
}
