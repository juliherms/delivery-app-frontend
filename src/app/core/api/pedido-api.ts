import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Pagina } from './pagina.models';
import { CriarPedidoRequest, PedidoResponse, PedidoResumo, StatusPedido } from './pedido.models';

export const POR_PAGINA = 20;

@Injectable({ providedIn: 'root' })
export class PedidoApi {
  private readonly http = inject(HttpClient);

  criar(request: CriarPedidoRequest): Observable<PedidoResponse> {
    return this.http.post<PedidoResponse>('/api/v1/pedidos', request);
  }

  /** Os pedidos do cliente, do mais novo ao mais antigo. */
  listar({
    status = null,
    pagina = 0,
  }: { status?: StatusPedido | null; pagina?: number } = {}): Observable<Pagina<PedidoResumo>> {
    return this.http.get<Pagina<PedidoResumo>>('/api/v1/pedidos', {
      params: { ...(status && { status }), page: pagina, size: POR_PAGINA },
    });
  }

  buscar(codigo: string): Observable<PedidoResponse> {
    return this.http.get<PedidoResponse>(`/api/v1/pedidos/${encodeURIComponent(codigo)}`);
  }
}
