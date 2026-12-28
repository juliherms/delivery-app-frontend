import { Router } from '@angular/router';
import { TokenResponse } from '../../core/api/auth.models';
import { abrirDestino } from '../../core/auth/destino';
import { Sessao } from '../../core/auth/sessao';

/** `falhar` cobre o token ilegível e a página inicial que não abre. */
export function abrirSessao(
  sessao: Sessao,
  router: Router,
  resposta: TokenResponse,
  falhar: () => void,
): void {
  if (!sessao.iniciar(resposta)) return falhar();
  abrirDestino(router).catch(falhar);
}
