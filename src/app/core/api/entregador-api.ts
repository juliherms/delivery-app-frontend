import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CadastrarEntregadorRequest, EntregadorResponse } from './entregador.models';

@Injectable({ providedIn: 'root' })
export class EntregadorApi {
  private readonly http = inject(HttpClient);

  cadastrar(request: CadastrarEntregadorRequest): Observable<EntregadorResponse> {
    return this.http.post<EntregadorResponse>('/api/v1/entregadores', request);
  }
}
