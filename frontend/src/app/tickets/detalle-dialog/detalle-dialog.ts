import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { HelpdeskService } from '../../services/helpdesk.service';
import { AuthService } from '../../auth/auth.service';
import { Ticket, Comentario } from '../../models/helpdesk.model';

export interface DetalleDialogData {
  ticket: Ticket;
  nombreTecnico: string;
  /** true cuando el ticket lo tiene otro tecnico: se puede leer pero no escribir notas. */
  soloLectura?: boolean;
}

import { etiquetaEstado, etiquetaPrioridad, partesDescripcion } from '../../shared/etiquetas';
import { destinatarioDe } from '../../shared/bitacora';

@Component({
  selector: 'app-detalle-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './detalle-dialog.html',
  styleUrl: './detalle-dialog.scss',
})
export class DetalleDialog implements OnInit {
  readonly dialogRef = inject(MatDialogRef<DetalleDialog>);
  readonly data: DetalleDialogData = inject(MAT_DIALOG_DATA);
  readonly etiquetaEstado = etiquetaEstado;
  readonly etiquetaPrioridad = etiquetaPrioridad;
  readonly partes = partesDescripcion(this.data.ticket.descripcion);
  private helpdeskService = inject(HelpdeskService);
  private snackBar = inject(MatSnackBar);
  private cdr = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  comentarios: Comentario[] = [];
  private nombres = new Map<number, string>();
  nuevaNota = '';

  ngOnInit(): void {
    // Las notas antiguas no guardan el nombre del autor: se resuelve con la lista de usuarios.
    this.helpdeskService.getUsuarios().subscribe({
      next: (usuarios) => {
        this.nombres = new Map(usuarios.map(u => [u.id!, u.nombre]));
        this.cdr.markForCheck();
      },
      error: () => console.warn('Usuarios no disponibles')
    });
    this.cargarComentarios();
  }

  cargarComentarios(): void {
    if (!this.data.ticket.id) return;
    this.helpdeskService.getComentarios(this.data.ticket.id).subscribe({
      next: (res) => {
        this.comentarios = res;
        this.cdr.markForCheck();
      },
      error: () => console.warn('Error al cargar comentarios')
    });
  }

  agregarNota(): void {
    if (!this.nuevaNota.trim() || !this.data.ticket.id) return;
    const actual = this.auth.usuario();
    const comentario: Comentario = {
      ticketId: this.data.ticket.id,
      autorId: actual?.id ?? 1,
      autorNombre: actual?.nombre,
      ticketTitulo: this.data.ticket.titulo,
      destinatarioId: destinatarioDe(this.data.ticket, actual?.id ?? 1),
      texto: this.nuevaNota.trim()
    };
    this.helpdeskService.crearComentario(comentario).subscribe({
      next: () => {
        this.snackBar.open('Nota tecnica agregada a la bitacora', 'OK', { duration: 2500 });
        this.nuevaNota = '';
        this.cdr.markForCheck();
        this.cargarComentarios();
      },
      error: () => this.snackBar.open('Error al guardar nota', 'Cerrar', { duration: 3000 })
    });
  }

  nombreAutor(c: Comentario): string {
    return c.autorNombre || this.nombres.get(c.autorId) || `Usuario #${c.autorId}`;
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
