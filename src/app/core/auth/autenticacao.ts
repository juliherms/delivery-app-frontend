import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { Sessao } from './sessao';

/**
 * Levam o token as chamadas dos próprios dados (`/me`), as do Admin e as de `/pedidos`. Outras rotas
 * protegidas do backend precisam entrar aqui quando a aplicação passar a usá-las.
 */
const PROTEGIDAS = /^\/api\/v1\/(.+\/me(\/|$)|admin\/|pedidos(\/|$))/;

export const autenticacao: HttpInterceptorFn = (pedido, seguir) => {
  if (!PROTEGIDAS.test(pedido.url)) return seguir(pedido);
  const sessao = inject(Sessao);
  const router = inject(Router);
  const token = sessao.token();
  const autorizado = token
    ? pedido.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : pedido;
  return seguir(autorizado).pipe(
    tap({
      error: (erro: HttpErrorResponse) => {
        if (erro.status !== 401) return;
        sessao.expirar();
        void router.navigate(['/entrar']);
      },
    }),
  );
};
