import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Os três cadastros, oferecidos a quem ainda não tem conta. */
@Component({
  selector: 'app-cadastros',
  imports: [RouterLink],
  templateUrl: './cadastros.html',
  styleUrl: './cadastros.scss',
})
export class Cadastros {}
