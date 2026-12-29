import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { PainelDaSacola } from './painel-da-sacola';

export interface SacolaDaJanela {
  /** O restaurante do cardápio na tela. */
  codigo: string;
  aberto: boolean;
}

/** A sacola aberta por cima do cardápio. */
@Component({
  selector: 'app-sacola-na-janela',
  imports: [PainelDaSacola],
  template: `<app-painel-da-sacola
    [codigo]="dados.codigo"
    [aberto]="dados.aberto"
    [comFechar]="true"
    (fechar)="janela.close()"
  />`,
})
export class SacolaNaJanela {
  protected readonly dados = inject<SacolaDaJanela>(MAT_DIALOG_DATA);
  protected readonly janela = inject(MatDialogRef);
}
