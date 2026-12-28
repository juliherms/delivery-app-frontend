import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Pagina } from './pagina.models';
import { CriarPedidoRequest, PedidoResponse, PedidoResumo } from './pedido.models';

@Injectable({ providedIn: 'root' })
export class PedidoApi {
  private readonly http = inject(HttpClient);

  criar(request: CriarPedidoRequest): Observable<PedidoResponse> {
    return this.http.post<PedidoResponse>('/api/v1/pedidos', request);
  }

  /** Os pedidos do cliente, do mais novo ao mais antigo. */
  listar(): Observable<Pagina<PedidoResumo>> {
    return this.http.get<Pagina<PedidoResumo>>('/api/v1/pedidos', {
      params: { page: 0, size: 20 },
    });
  }

  buscar(codigo: string): Observable<PedidoResponse> {
    return this.http.get<PedidoResponse>(`/api/v1/pedidos/${encodeURIComponent(codigo)}`);
  }
}
