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
  // O destaque do mockup do Admin: "Cancelar" sem borda e botões menores.
  host: { '[class.destaque]': 'pergunta.perigo' },
  template: `
    <h2 mat-dialog-title>{{ pergunta.titulo }}</h2>
    <mat-dialog-content id="confirmar-texto">{{ pergunta.texto }}</mat-dialog-content>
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

    :host(.destaque) {
      --mat-button-filled-container-height: 36px;
      --mat-button-filled-container-shape: 18px;
      --mat-button-filled-label-text-size: 13px;
      --mat-button-outlined-container-height: 36px;
      --mat-button-outlined-container-shape: 18px;
      --mat-button-outlined-label-text-size: 13px;
      --mat-button-outlined-outline-color: transparent;
    }

    .perigo {
      --mat-button-filled-container-color: #b3261e;
      --mat-button-filled-label-text-color: #fff;
    }

    /* Sem isto, o hover global devolveria a cor da marca. */
    .perigo:hover:not(:disabled) {
      --mat-button-filled-container-color: #8c1d18;
    }
  `,
})
export class Confirmar {
  protected readonly pergunta = inject<Pergunta>(MAT_DIALOG_DATA);
}
