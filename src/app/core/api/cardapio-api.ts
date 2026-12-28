import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { Categoria, CategoriaRequest, Produto, ProdutoRequest } from './cardapio.models';
import { Pagina } from './pagina.models';

const CATEGORIAS = '/api/v1/restaurantes/me/categorias';
const PRODUTOS = '/api/v1/restaurantes/me/produtos';

/** O maior tamanho de página que a API aceita. */
const POR_PAGINA = 100;

@Injectable({ providedIn: 'root' })
export class CardapioApi {
  private readonly http = inject(HttpClient);

  categorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(CATEGORIAS);
  }

  criarCategoria(dados: CategoriaRequest): Observable<Categoria> {
    return this.http.post<Categoria>(CATEGORIAS, dados);
  }

  alterarCategoria(codigo: string, dados: CategoriaRequest): Observable<Categoria> {
    return this.http.put<Categoria>(`${CATEGORIAS}/${codigo}`, dados);
  }

  apagarCategoria(codigo: string): Observable<void> {
    return this.http.delete<void>(`${CATEGORIAS}/${codigo}`);
  }

  /** Todos os produtos, página por página: só emite quando a última chega. */
  produtos(): Observable<Produto[]> {
    const pagina = (page: number) =>
      this.http.get<Pagina<Produto>>(PRODUTOS, {
        params: { page, size: POR_PAGINA },
      });
    return pagina(0).pipe(
      expand((p) => ((p.page + 1) * p.size < p.totalElements ? pagina(p.page + 1) : EMPTY)),
      reduce((todos, p) => todos.concat(p.content), [] as Produto[]),
    );
  }

  criarProduto(dados: ProdutoRequest): Observable<Produto> {
    return this.http.post<Produto>(PRODUTOS, dados);
  }

  alterarProduto(codigo: string, dados: ProdutoRequest): Observable<Produto> {
    return this.http.put<Produto>(`${PRODUTOS}/${codigo}`, dados);
  }

  apagarProduto(codigo: string): Observable<void> {
    return this.http.delete<void>(`${PRODUTOS}/${codigo}`);
  }
}
