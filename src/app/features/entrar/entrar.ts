import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Página provisória: o login tem plano próprio. */
@Component({
  selector: 'app-entrar',
  imports: [RouterLink],
  template: `
    <main style="padding: 24px">
      <h1>Entrar</h1>
      <p>A tela de login ainda não foi implementada.</p>
      <p><a routerLink="/restaurantes/cadastro">Cadastrar meu restaurante</a></p>
      <p><a routerLink="/entregadores/cadastro">Quero ser entregador</a></p>
    </main>
  `,
})
export class Entrar {}
