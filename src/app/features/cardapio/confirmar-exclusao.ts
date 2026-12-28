import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

/** Fecha com `true` só quando a pessoa confirma. */
@Component({
  selector: 'app-confirmar-exclusao',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Apagar “{{ nome }}”?</h2>
    <mat-dialog-content>Essa ação não pode ser desfeita.</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button type="button" [mat-dialog-close]="false">Cancelar</button>
      <button mat-flat-button type="button" [mat-dialog-close]="true">Apagar</button>
    </mat-dialog-actions>
  `,
  // O nome pode ser uma palavra longa, maior que o diálogo no celular.
  styles: 'h2 { overflow-wrap: anywhere; }',
})
export class ConfirmarExclusao {
  protected readonly nome = inject<{ nome: string }>(MAT_DIALOG_DATA).nome;
}
