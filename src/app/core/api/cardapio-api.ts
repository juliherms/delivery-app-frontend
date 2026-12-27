import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, reduce } from 'rxjs';
import { Categoria, PaginaProdutos, Produto } from './cardapio.models';

/** O maior tamanho de página que a API aceita. */
const POR_PAGINA = 100;

@Injectable({ providedIn: 'root' })
export class CardapioApi {
  private readonly http = inject(HttpClient);

  categorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>('/api/v1/restaurantes/me/categorias');
  }

  /** Todos os produtos, página por página: só emite quando a última chega. */
  produtos(): Observable<Produto[]> {
    const pagina = (page: number) =>
      this.http.get<PaginaProdutos>('/api/v1/restaurantes/me/produtos', {
        params: { page, size: POR_PAGINA },
      });
    return pagina(0).pipe(
      expand((p) => ((p.page + 1) * p.size < p.totalElements ? pagina(p.page + 1) : EMPTY)),
      reduce((todos, p) => todos.concat(p.content), [] as Produto[]),
    );
  }
}
