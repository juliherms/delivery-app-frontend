import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  DesafioResponse,
  LoginRequest,
  LoginResponse,
  ReenviarCodigoRequest,
  TokenResponse,
  VerificarCodigoRequest,
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/v1/auth/login', request);
  }

  verificarCodigo(request: VerificarCodigoRequest): Observable<TokenResponse> {
    return this.http.post<TokenResponse>('/api/v1/auth/mfa/verificar', request);
  }

  reenviarCodigo(request: ReenviarCodigoRequest): Observable<DesafioResponse> {
    return this.http.post<DesafioResponse>('/api/v1/auth/mfa/reenviar', request);
  }
}
