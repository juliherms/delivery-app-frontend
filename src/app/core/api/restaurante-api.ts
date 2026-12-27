import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CadastrarRestauranteRequest, RestauranteResponse } from './restaurante.models';

@Injectable({ providedIn: 'root' })
export class RestauranteApi {
  private readonly http = inject(HttpClient);

  meuRestaurante(): Observable<RestauranteResponse> {
    return this.http.get<RestauranteResponse>('/api/v1/restaurantes/me');
  }

  alterarAbertura(aberto: boolean): Observable<RestauranteResponse> {
    return this.http.patch<RestauranteResponse>('/api/v1/restaurantes/me/abertura', { aberto });
  }

  cadastrar(request: CadastrarRestauranteRequest): Observable<RestauranteResponse> {
    return this.http.post<RestauranteResponse>('/api/v1/restaurantes', request);
  }
}
