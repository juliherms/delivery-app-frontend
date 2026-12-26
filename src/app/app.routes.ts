import { Routes } from '@angular/router';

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
    path: 'entrar',
    title: 'Entrar',
    loadComponent: () => import('./features/entrar/entrar').then((m) => m.Entrar),
  },
  { path: '**', redirectTo: 'restaurantes/cadastro' },
];
