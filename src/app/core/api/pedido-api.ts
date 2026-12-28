import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CriarPedidoRequest, PedidoResponse } from './pedido.models';

@Injectable({ providedIn: 'root' })
export class PedidoApi {
  private readonly http = inject(HttpClient);

  criar(request: CriarPedidoRequest): Observable<PedidoResponse> {
    return this.http.post<PedidoResponse>('/api/v1/pedidos', request);
  }

  buscar(codigo: string): Observable<PedidoResponse> {
    return this.http.get<PedidoResponse>(`/api/v1/pedidos/${encodeURIComponent(codigo)}`);
  }
}
