import { Routes } from '@angular/router';
import {
  cadaUmNaSuaArea,
  comSessao,
  paginaPublica,
  paraPagar,
  semSessao,
  soPerfil,
  verPedido,
} from './core/auth/guardas';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Restaurantes',
    canActivate: [paginaPublica],
    loadComponent: () => import('./features/restaurantes/restaurantes').then((m) => m.Restaurantes),
  },
  {
    path: 'restaurantes/cadastro',
    title: 'Cadastro de restaurante',
    loadComponent: () =>
      import('./features/restaurante-cadastro/restaurante-cadastro').then(
        (m) => m.RestauranteCadastro,
      ),
  },
  // Depois do cadastro, que também começa por `restaurantes/`.
  {
    path: 'restaurantes/:codigo',
    title: 'Cardápio',
    canActivate: [paginaPublica],
    loadComponent: () =>
      import('./features/cardapio-publico/cardapio-publico').then((m) => m.CardapioPublicoTela),
  },
  {
    path: 'pagamento',
    title: 'Finalizar pedido',
    canActivate: [paraPagar],
    loadComponent: () => import('./features/pagamento/pagamento').then((m) => m.Pagamento),
  },
  {
    path: 'pedidos',
    title: 'Meus pedidos',
    canActivate: [verPedido],
    loadComponent: () => import('./features/meus-pedidos/meus-pedidos').then((m) => m.MeusPedidos),
  },
  {
    path: 'pedidos/:codigo',
    title: 'Pedido',
    canActivate: [verPedido],
    loadComponent: () => import('./features/pedido/pedido').then((m) => m.Pedido),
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
    canActivate: [comSessao, cadaUmNaSuaArea],
    loadComponent: () => import('./features/inicio/inicio').then((m) => m.Inicio),
  },
  {
    path: 'minha-conta',
    title: 'Minha conta',
    canActivate: [comSessao, soPerfil('Cliente')],
    loadComponent: () => import('./features/minha-conta/minha-conta').then((m) => m.MinhaConta),
  },
  {
    path: 'meu-restaurante',
    title: 'Meu restaurante',
    canActivate: [comSessao, soPerfil('Restaurante')],
    loadComponent: () =>
      import('./features/meu-restaurante/meu-restaurante').then((m) => m.MeuRestaurante),
  },
  {
    path: 'meu-restaurante/cardapio',
    title: 'Cardápio',
    canActivate: [comSessao, soPerfil('Restaurante')],
    loadComponent: () => import('./features/cardapio/cardapio').then((m) => m.Cardapio),
  },
  {
    path: 'admin/restaurantes',
    title: 'Restaurantes',
    canActivate: [comSessao, soPerfil('Admin')],
    loadComponent: () =>
      import('./features/admin-restaurantes/admin-restaurantes').then((m) => m.AdminRestaurantes),
  },
  { path: '**', redirectTo: '' },
];
