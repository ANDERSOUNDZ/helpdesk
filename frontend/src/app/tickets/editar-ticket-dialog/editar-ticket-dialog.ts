import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { ErrorStateMatcher } from '@angular/material/core';
import { Ticket, Prioridad, Categoria } from '../../models/helpdesk.model';
import { componerDescripcion, partesDescripcion } from '../../shared/etiquetas';

export interface EditarTicketData {
  ticket: Ticket;
  categorias: Categoria[];
}

@Component({
  selector: 'app-editar-ticket-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  templateUrl: './editar-ticket-dialog.html',
  styleUrl: './editar-ticket-dialog.scss',
})
export class EditarTicketDialog {
  readonly dialogRef = inject(MatDialogRef<EditarTicketDialog>);
  readonly data: EditarTicketData = inject(MAT_DIALOG_DATA);

  titulo: string = this.data.ticket.titulo;
  /** Solo se edita el detalle: quien reporto se conserva tal como estaba. */
  readonly origen = partesDescripcion(this.data.ticket.descripcion);
  detalle: string = this.origen.detalle;
  /** La base admite 1000 caracteres para el texto completo. */
  readonly maximo = 1000 - componerDescripcion({ ...this.origen, detalle: 'x' }).length + 1;
  prioridad: Prioridad = this.data.ticket.prioridad;
  categoriaId: number | null = this.data.ticket.categoriaId ?? null;

  /** Igual que al registrar: al menos 5 caracteres que no sean solo espacios. */
  get tituloValido(): boolean {
    return this.titulo.trim().length >= 5;
  }

  readonly alInstante: ErrorStateMatcher = { isErrorState: () => !this.tituloValido };

  cancelar(): void {
    this.dialogRef.close();
  }

  guardar(): void {
    if (this.tituloValido) {
      const cambios: Partial<Ticket> & { id?: number } = {
        id: this.data.ticket.id,
        titulo: this.titulo.trim(),
        descripcion: componerDescripcion({ ...this.origen, detalle: this.detalle.trim() }),
        prioridad: this.prioridad
      };
      if (this.categoriaId != null) {
        cambios.categoriaId = this.categoriaId;
      }
      this.dialogRef.close(cambios);
    }
  }
}
