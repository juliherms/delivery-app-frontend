import { Component } from '@angular/core';

/** A arte da marca: ao lado do formulário em tela larga, cabeçalho compacto na estreita. */
@Component({
  selector: 'app-painel-marca',
  templateUrl: './painel-marca.html',
  styleUrl: './painel-marca.scss',
  host: { role: 'region', 'aria-label': 'Fominha' },
})
export class PainelMarca {}
