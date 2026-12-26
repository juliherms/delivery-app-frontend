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
      <a routerLink="/restaurantes/cadastro">Cadastrar meu restaurante</a>
    </main>
  `,
})
export class Entrar {}
