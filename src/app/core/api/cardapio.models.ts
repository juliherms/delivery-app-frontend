export interface Categoria {
  codigo: string;
  nome: string;
  ordemExibicao: number | null;
}

/** Sem `ordemExibicao`, a API deixa (ou passa a deixar) a categoria sem ordem. */
export interface CategoriaRequest {
  nome: string;
  ordemExibicao?: number;
}

export interface Produto {
  codigo: string;
  categoriaCodigo: string;
  nome: string;
  descricao: string | null;
  preco: number;
  disponivel: boolean;
}

/** Sem `descricao`, a API deixa (ou passa a deixar) o produto sem descrição. */
export interface ProdutoRequest {
  categoriaCodigo: string;
  nome: string;
  descricao?: string;
  preco: number;
  disponivel: boolean;
}

export interface PaginaProdutos {
  content: Produto[];
  page: number;
  size: number;
  totalElements: number;
}
