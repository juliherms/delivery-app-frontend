import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sessao } from './sessao';

export const comSessao: CanActivateFn = () =>
  inject(Sessao).atual() ? true : inject(Router).createUrlTree(['/entrar']);

/** Só o cliente tem área própria; os outros perfis ficam na página inicial. */
export const soCliente: CanActivateFn = () =>
  inject(Sessao).atual()?.perfil === 'Cliente' || inject(Router).createUrlTree(['/inicio']);

export const clienteNaSuaConta: CanActivateFn = () =>
  inject(Sessao).atual()?.perfil !== 'Cliente' || inject(Router).createUrlTree(['/minha-conta']);

export const semSessao: CanActivateFn = () =>
  inject(Sessao).atual() ? inject(Router).createUrlTree(['/inicio']) : true;
