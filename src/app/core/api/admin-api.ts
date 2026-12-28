import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Pagina } from './pagina.models';
import { RestauranteResponse } from './restaurante.models';

const RESTAURANTES = '/api/v1/admin/restaurantes';
export const POR_PAGINA = 20;

export type StatusDoRestaurante = RestauranteResponse['status'];

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  /** Sem `status`, vêm todos. */
  restaurantes(
    status: StatusDoRestaurante | null,
    page: number,
  ): Observable<Pagina<RestauranteResponse>> {
    return this.http.get<Pagina<RestauranteResponse>>(RESTAURANTES, {
      params: { ...(status && { status }), page, size: POR_PAGINA },
    });
  }

  /** Não há rota de contagem: pede uma página de um item e fica com o total. */
  totalDeRestaurantes(status: StatusDoRestaurante): Observable<number> {
    return this.http
      .get<Pagina<RestauranteResponse>>(RESTAURANTES, { params: { status, page: 0, size: 1 } })
      .pipe(map((pagina) => pagina.totalElements));
  }

  alterarStatus(codigo: string, status: 'ATIVO' | 'BLOQUEADO'): Observable<RestauranteResponse> {
    return this.http.patch<RestauranteResponse>(`${RESTAURANTES}/${codigo}/status`, { status });
  }
}
