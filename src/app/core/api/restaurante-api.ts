import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Pagina } from './pagina.models';
import {
  CadastrarRestauranteRequest,
  CardapioPublico,
  RestauranteResponse,
  RestauranteResumo,
} from './restaurante.models';

@Injectable({ providedIn: 'root' })
export class RestauranteApi {
  private readonly http = inject(HttpClient);

  /** A lista pública: só os ativos, abertos ou fechados, em ordem de nome. */
  publicos(
    { nome, cidade }: { nome: string; cidade: string },
    page: number,
    size: number,
  ): Observable<Pagina<RestauranteResumo>> {
    return this.http.get<Pagina<RestauranteResumo>>('/api/v1/restaurantes', {
      params: { ...(nome && { nome }), ...(cidade && { cidade }), page, size },
    });
  }

  cardapioPublico(codigo: string): Observable<CardapioPublico> {
    return this.http.get<CardapioPublico>(
      `/api/v1/restaurantes/${encodeURIComponent(codigo)}/cardapio`,
    );
  }

  meuRestaurante(): Observable<RestauranteResponse> {
    return this.http.get<RestauranteResponse>('/api/v1/restaurantes/me');
  }

  alterarAbertura(aberto: boolean): Observable<RestauranteResponse> {
    return this.http.patch<RestauranteResponse>('/api/v1/restaurantes/me/abertura', { aberto });
  }

  pedidosAguardandoAceite(): Observable<number> {
    return this.total('pedidos', { status: 'CONFIRMADO' });
  }

  totalDeProdutos(): Observable<number> {
    return this.total('produtos');
  }

  totalDeCategorias(): Observable<number> {
    return this.http
      .get<unknown[]>('/api/v1/restaurantes/me/categorias')
      .pipe(map((categorias) => categorias.length));
  }

  /** Pede uma página de um item: só o total interessa. */
  private total(recurso: string, filtros: Record<string, string> = {}): Observable<number> {
    return this.http
      .get<{ totalElements: number }>(`/api/v1/restaurantes/me/${recurso}`, {
        params: { ...filtros, page: 0, size: 1 },
      })
      .pipe(map((pagina) => pagina.totalElements));
  }

  cadastrar(request: CadastrarRestauranteRequest): Observable<RestauranteResponse> {
    return this.http.post<RestauranteResponse>('/api/v1/restaurantes', request);
  }
}
