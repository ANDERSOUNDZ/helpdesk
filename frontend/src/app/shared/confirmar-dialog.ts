import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

export interface ConfirmarData {
  titulo: string;
  mensaje: string;
  /** Texto del boton que confirma; por defecto "Eliminar". */
  accion?: string;
}

/** Pide confirmacion antes de una accion que no se puede deshacer. */
@Component({
  selector: 'app-confirmar-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <div class="modal-cabecera">
      <span class="sobre icono-peligro">Confirmación</span>
      <h2 mat-dialog-title class="titulo">{{ data.titulo }}</h2>
    </div>
    <mat-dialog-content><p class="texto">{{ data.mensaje }}</p></mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button class="btn-secundario" [mat-dialog-close]="false">Cancelar</button>
      <button mat-flat-button class="btn-peligro" [mat-dialog-close]="true">{{ data.accion ?? 'Eliminar' }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .titulo { padding: 0; margin: 4px 0 0; }
    .titulo::before { display: none; }
    .texto { font-size: 0.875rem; line-height: 1.6; }
  `
})
export class ConfirmarDialog {
  readonly data: ConfirmarData = inject(MAT_DIALOG_DATA);
}
