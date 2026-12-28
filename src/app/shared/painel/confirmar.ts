import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

export interface Pergunta {
  titulo: string;
  texto: string;
  /** O nome do botão que confirma. */
  acao: string;
  /** Pinta de vermelho o botão que confirma. */
  perigo?: boolean;
}

/** Fecha com `true` só quando a pessoa confirma. */
@Component({
  selector: 'app-confirmar',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ pergunta.titulo }}</h2>
    <mat-dialog-content>{{ pergunta.texto }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button type="button" [mat-dialog-close]="false">Cancelar</button>
      <button
        mat-flat-button
        type="button"
        [class.perigo]="pergunta.perigo"
        [mat-dialog-close]="true"
      >
        {{ pergunta.acao }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    /* O nome pode ser uma palavra longa, maior que o diálogo no celular. */
    h2 {
      overflow-wrap: anywhere;
    }

    .perigo {
      --mat-button-filled-container-color: #b3261e;
      --mat-button-filled-label-text-color: #fff;
    }
  `,
})
export class Confirmar {
  protected readonly pergunta = inject<Pergunta>(MAT_DIALOG_DATA);
}
