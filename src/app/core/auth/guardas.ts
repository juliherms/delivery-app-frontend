import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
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

/** A lista é de visitantes e clientes; quem tem um painel vai para ele. */
export const paginaPublica: CanActivateFn = () => {
  const usuario = inject(Sessao).atual();
  const area = usuario && AREAS[usuario.perfil];
  return area && area !== '/' ? inject(Router).createUrlTree([area]) : true;
};

export const semSessao: CanActivateFn = () =>
  inject(Sessao).atual() ? inject(Router).createUrlTree(['/inicio']) : true;
