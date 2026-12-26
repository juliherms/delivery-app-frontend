import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sessao } from './sessao';

export const comSessao: CanActivateFn = () =>
  inject(Sessao).atual() ? true : inject(Router).createUrlTree(['/entrar']);

export const semSessao: CanActivateFn = () =>
  inject(Sessao).atual() ? inject(Router).createUrlTree(['/inicio']) : true;
