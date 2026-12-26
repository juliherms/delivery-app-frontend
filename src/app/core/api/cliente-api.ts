import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AtualizarClienteRequest,
  CadastrarClienteRequest,
  ClienteResponse,
} from './cliente.models';

@Injectable({ providedIn: 'root' })
export class ClienteApi {
  private readonly http = inject(HttpClient);

  meusDados(): Observable<ClienteResponse> {
    return this.http.get<ClienteResponse>('/api/v1/clientes/me');
  }

  alterarMeusDados(request: AtualizarClienteRequest): Observable<ClienteResponse> {
    return this.http.put<ClienteResponse>('/api/v1/clientes/me', request);
  }

  cadastrar(request: CadastrarClienteRequest): Observable<ClienteResponse> {
    return this.http.post<ClienteResponse>('/api/v1/clientes', request);
  }
}
