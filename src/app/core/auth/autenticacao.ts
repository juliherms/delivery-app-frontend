import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { Sessao } from './sessao';

/**
 * Só as chamadas dos próprios dados (`/me`) levam o token. Outras rotas protegidas do backend
 * (como `/pedidos`) precisam entrar aqui quando a aplicação passar a usá-las.
 */
const DO_USUARIO = /^\/api\/v1\/.+\/me(\/|$)/;

export const autenticacao: HttpInterceptorFn = (pedido, seguir) => {
  if (!DO_USUARIO.test(pedido.url)) return seguir(pedido);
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
