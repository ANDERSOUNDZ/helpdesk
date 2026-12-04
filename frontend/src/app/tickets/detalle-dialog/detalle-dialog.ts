import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Cargando } from '../../shared/cargando';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { Avisos } from '../../shared/avisos';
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
  imports: [MatProgressSpinnerModule, Cargando, 
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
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
  private avisos = inject(Avisos);
  private cdr = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  comentarios: Comentario[] = [];
  private nombres = new Map<number, string>();
  nuevaNota = '';
  cargando = true;
  publicando = false;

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
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.cargando = false;
        this.cdr.markForCheck();
        console.warn('Error al cargar comentarios');
      }
    });
  }

  agregarNota(): void {
    if (!this.nuevaNota.trim() || !this.data.ticket.id || this.publicando) return;
    const actual = this.auth.usuario();
    const comentario: Comentario = {
      ticketId: this.data.ticket.id,
      autorId: actual?.id ?? 1,
      autorNombre: actual?.nombre,
      ticketTitulo: this.data.ticket.titulo,
      destinatarioId: destinatarioDe(this.data.ticket, actual?.id ?? 1),
      texto: this.nuevaNota.trim()
    };
    this.publicando = true;
    this.helpdeskService.crearComentario(comentario).subscribe({
      next: () => {
        this.publicando = false;
        this.avisos.exito('Nota técnica agregada a la bitácora');
        this.nuevaNota = '';
        this.cdr.markForCheck();
        this.cargarComentarios();
      },
      error: () => {
        this.publicando = false;
        this.cdr.markForCheck();
        this.avisos.error('Error al guardar nota');
      }
    });
  }

  nombreAutor(c: Comentario): string {
    return c.autorNombre || this.nombres.get(c.autorId) || `Usuario #${c.autorId}`;
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
