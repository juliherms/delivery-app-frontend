import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sacola } from '../sacola/sacola';
import { esquecerDestino, lembrarDestino } from './destino';
import { Sessao } from './sessao';
import { Usuario } from './token';

export const comSessao: CanActivateFn = () =>
  inject(Sessao).atual() ? true : inject(Router).createUrlTree(['/entrar']);

/** Os perfis com área própria; os outros ficam na página inicial. */
const AREAS: Partial<Record<Usuario['perfil'], string>> = {
  Cliente: '/',
  Restaurante: '/meu-restaurante',
  Admin: '/admin/restaurantes',
};

export const soPerfil =
  (perfil: Usuario['perfil']): CanActivateFn =>
  () =>
    inject(Sessao).atual()?.perfil === perfil || inject(Router).createUrlTree(['/inicio']);

export const cadaUmNaSuaArea: CanActivateFn = () => {
  const usuario = inject(Sessao).atual();
  const area = usuario && AREAS[usuario.perfil];
  return area ? inject(Router).createUrlTree([area]) : true;
};

/**
 * A lista e o cardápio são de visitantes e clientes; quem tem um painel vai para ele. Abri-los é
 * desistir do caminho que tinha levado ao login.
 */
export const paginaPublica: CanActivateFn = () => {
  esquecerDestino();
  const usuario = inject(Sessao).atual();
  const area = usuario && AREAS[usuario.perfil];
  return area && area !== '/' ? inject(Router).createUrlTree([area]) : true;
};

export const semSessao: CanActivateFn = () =>
  inject(Sessao).atual() ? inject(Router).createUrlTree(['/inicio']) : true;

/** Só aqui o login é exigido: é a hora de pedir. O perfil Entregador vê o motivo na própria tela. */
export const paraPagar: CanActivateFn = () => {
  const router = inject(Router);
  const usuario = inject(Sessao).atual();
  const area = usuario && AREAS[usuario.perfil];
  if (area && area !== '/') return router.createUrlTree([area]);
  if (!inject(Sacola).atual()) return router.createUrlTree(['/']);
  if (usuario) return true;
  lembrarDestino('/pagamento');
  return router.createUrlTree(['/entrar']);
};

/** O pedido é do cliente: o visitante entra e volta a ele; os outros perfis não têm o que ver. */
export const verPedido: CanActivateFn = (_rota, estado) => {
  const router = inject(Router);
  const usuario = inject(Sessao).atual();
  if (usuario?.perfil === 'Cliente') return true;
  if (usuario) return router.createUrlTree([AREAS[usuario.perfil] ?? '/inicio']);
  lembrarDestino(estado.url);
  return router.createUrlTree(['/entrar']);
};
