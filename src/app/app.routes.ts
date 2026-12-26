import { Routes } from '@angular/router';
import { comSessao, semSessao } from './core/auth/guardas';

export const routes: Routes = [
  {
    path: 'restaurantes/cadastro',
    title: 'Cadastro de restaurante',
    loadComponent: () =>
      import('./features/restaurante-cadastro/restaurante-cadastro').then(
        (m) => m.RestauranteCadastro,
      ),
  },
  {
    path: 'entregadores/cadastro',
    title: 'Cadastro de entregador',
    loadComponent: () =>
      import('./features/entregador-cadastro/entregador-cadastro').then(
        (m) => m.EntregadorCadastro,
      ),
  },
  {
    path: 'clientes/cadastro',
    title: 'Cadastro de cliente',
    loadComponent: () =>
      import('./features/cliente-cadastro/cliente-cadastro').then((m) => m.ClienteCadastro),
  },
  {
    path: 'entrar',
    title: 'Entrar',
    canActivate: [semSessao],
    loadComponent: () => import('./features/entrar/entrar').then((m) => m.Entrar),
  },
  {
    path: 'inicio',
    title: 'Início',
    canActivate: [comSessao],
    loadComponent: () => import('./features/inicio/inicio').then((m) => m.Inicio),
  },
  { path: '**', redirectTo: 'entrar' },
];
