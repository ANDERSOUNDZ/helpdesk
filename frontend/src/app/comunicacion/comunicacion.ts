import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Cargando } from '../shared/cargando';
import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Avisos } from '../shared/avisos';
import { Subject, Subscription, interval } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { HelpdeskService } from '../services/helpdesk.service';
import { AuthService } from '../auth/auth.service';
import {
  Ticket, Comentario, Notificacion, Usuario, EstadoTicket,
  ContadorNotificaciones, TipoNotificacion
} from '../models/helpdesk.model';
import { etiquetaRol } from '../shared/etiquetas';
import { destinatarioDe, puedeEscribirEn } from '../shared/bitacora';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmarDialog } from '../shared/confirmar-dialog';
import { DetalleDialog } from '../tickets/detalle-dialog/detalle-dialog';
import { Cabecera } from '../shared/cabecera';

type SeccionBitacora = 'EN_CURSO' | 'RESUELTOS';

@Component({
  selector: 'app-comunicacion',
  standalone: true,
  imports: [Cabecera, MatProgressSpinnerModule, Cargando, 
    CommonModule,
    FormsModule,
    MatButtonToggleModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './comunicacion.html',
  styleUrl: './comunicacion.scss',
})
export class Comunicacion implements OnInit, OnDestroy {
  private helpdeskService = inject(HelpdeskService);
  private avisos = inject(Avisos);
  private cdr = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);
  private autoRefreshSub?: Subscription;
  private busquedaSub?: Subscription;
  private busqueda$ = new Subject<string>();
  readonly auth = inject(AuthService);

  readonly etiquetaRol = etiquetaRol;

  tickets: Ticket[] = [];
  usuarios: Usuario[] = [];
  comentarios: Comentario[] = [];
  notificaciones: Notificacion[] = [];

  contador: ContadorNotificaciones = { total: 0, noLeidas: 0 };

  usuarioActualId?: number;
  nuevoComentarioTicketId?: number;
  nuevoComentarioTexto = '';

  filtroTicketId: number | null = null;
  seccion: SeccionBitacora = 'EN_CURSO';
  busqueda = '';
  pagina = 0;
  tamanoPagina = 10;
  totalComentarios = 0;
  totalPaginas = 0;

  /** Esperas visibles: la consulta que pide el usuario (no el refresco automatico). */
  consultando = true;
  cargandoAvisos = true;
  marcando = false;
  borrando?: number;
  enviandoComentario = false;

  ngOnInit(): void {
    // Con sesion iniciada manda el usuario del token; lo guardado solo sirve con el login apagado.
    this.usuarioActualId = this.auth.usuario()?.id ?? this.leerUsuarioGuardado();
    this.cargarUsuarios();
    this.cargarTickets();
    this.cargarNotificaciones();
    this.cargarContador();

    this.busquedaSub = this.busqueda$.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(valor => {
      this.busqueda = valor;
      this.pagina = 0;
      this.consultar();
      this.cdr.markForCheck();
    });

    this.autoRefreshSub = interval(8000).subscribe(() => {
      this.cargarTickets();
      this.cargarNotificaciones();
      this.cargarContador();
    });
  }

  ngOnDestroy(): void {
    this.autoRefreshSub?.unsubscribe();
    this.busquedaSub?.unsubscribe();
    this.busqueda$.complete();
  }

  /** El solicitante no tiene bitacora general: ve sus avisos y abre las notas de cada ticket suyo. */
  get soloAvisos(): boolean {
    return this.auth.usuario()?.rol === 'SOLICITANTE';
  }

  get usuarioActual(): Usuario | undefined {
    return this.usuarios.find(u => u.id === this.usuarioActualId);
  }

  get ticketSeleccionado(): Ticket | undefined {
    return this.tickets.find(t => t.id === this.filtroTicketId);
  }

  get ticketParaComentar(): Ticket | undefined {
    return this.tickets.find(t => t.id === this.nuevoComentarioTicketId);
  }

  get ticketsActivos(): Ticket[] {
    return this.tickets.filter(t => t.estado !== 'RESUELTO');
  }

  get ticketsResueltos(): Ticket[] {
    return this.tickets.filter(t => t.estado === 'RESUELTO');
  }

  /** Tickets en curso en los que este usuario puede escribir. */
  get ticketsParaEscribir(): Ticket[] {
    return this.ticketsActivos.filter(t => puedeEscribirEn(t, this.auth.usuario()));
  }

  get ticketsSeccion(): Ticket[] {
    return this.seccion === 'RESUELTOS' ? this.ticketsResueltos : this.ticketsActivos;
  }

  get idsTicketsSeccion(): number[] {
    return this.ticketsSeccion
      .map(t => t.id)
      .filter((id): id is number => id !== undefined);
  }

  leerUsuarioGuardado(): number | undefined {
    const valor = localStorage.getItem('helpdesk.usuarioActualId');
    const id = valor ? Number(valor) : NaN;
    return Number.isFinite(id) ? id : undefined;
  }

  cargarUsuarios(): void {
    this.helpdeskService.getUsuarios().subscribe({
      next: (res) => {
        this.usuarios = [...res];
        const existe = res.some(u => u.id === this.usuarioActualId);
        if (!existe && !this.auth.usuario()) {
          const preferido = res.find(u => u.rol === 'TECNICO') ?? res[0];
          this.usuarioActualId = preferido?.id;
        }
        if (this.usuarioActualId && !this.auth.usuario()) {
          const actual = res.find(u => u.id === this.usuarioActualId);
          localStorage.setItem('helpdesk.usuarioActualId', String(this.usuarioActualId));
          localStorage.setItem('helpdesk.usuarioActualNombre', actual?.nombre ?? '');
        }
        if (!this.usuarioActualId) this.cargandoAvisos = false;
        this.cargarNotificaciones();
        this.cargarContador();
        this.cdr.markForCheck();
      },
      error: () => {
        this.cargandoAvisos = false;
        this.cdr.markForCheck();
        console.warn('Usuarios no disponibles para la comunicacion');
      }
    });
  }

  cargarTickets(): void {
    this.helpdeskService.getTickets().subscribe({
      next: (res) => {
        this.tickets = [...res];

        if (this.soloAvisos) {
          this.consultando = false;
          this.cdr.markForCheck();
          return;
        }

        const activos = this.ticketsParaEscribir;
        if (this.nuevoComentarioTicketId && !activos.some(t => t.id === this.nuevoComentarioTicketId)) {
          this.nuevoComentarioTicketId = undefined;
        }
        if (!this.nuevoComentarioTicketId && activos.length > 0) {
          this.nuevoComentarioTicketId = activos[0].id;
        }

        if (this.filtroTicketId && !res.some(t => t.id === this.filtroTicketId)) {
          this.filtroTicketId = null;
        }

        this.cargarComentarios();
        this.cdr.markForCheck();
      },
      error: () => {
        this.consultando = false;
        this.cdr.markForCheck();
        console.warn('Tickets no disponibles para comentarios');
      }
    });
  }

  cargarComentarios(): void {
    const ids = this.idsTicketsSeccion;
    this.helpdeskService.getComentariosPaginados({
      ticketId: this.filtroTicketId,
      ticketIds: this.filtroTicketId ? undefined : (ids.length ? ids : [-1]),
      q: this.busqueda,
      page: this.pagina,
      size: this.tamanoPagina
    }).subscribe({
      next: (res) => {
        this.comentarios = [...res.content];
        this.totalComentarios = res.totalElements;
        this.totalPaginas = res.totalPages;
        this.pagina = res.page;
        this.consultando = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.consultando = false;
        this.cdr.markForCheck();
        this.avisos.error('Servicio de comunicación no disponible');
      }
    });
  }

  cargarNotificaciones(): void {
    if (!this.usuarioActualId) {
      this.notificaciones = [];
      return;
    }
    this.helpdeskService.getNotificaciones(this.usuarioActualId).subscribe({
      next: (res) => {
        this.notificaciones = [...res].sort((a, b) => {
          const pendientes = Number(a.leida) - Number(b.leida);
          return pendientes !== 0 ? pendientes : (b.id ?? 0) - (a.id ?? 0);
        });
        this.cargandoAvisos = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.cargandoAvisos = false;
        this.cdr.markForCheck();
        console.warn('Notificaciones no disponibles');
      }
    });
  }

  cargarContador(): void {
    if (!this.usuarioActualId) return;
    this.helpdeskService.getContadorNotificaciones(this.usuarioActualId).subscribe({
      next: (res) => {
        this.contador = res;
        this.cdr.markForCheck();
      },
      error: () => console.warn('Contador de notificaciones no disponible')
    });
  }

  cambiarUsuario(usuarioId: number): void {
    this.usuarioActualId = usuarioId;
    const usuario = this.usuarios.find(u => u.id === usuarioId);
    localStorage.setItem('helpdesk.usuarioActualId', String(usuarioId));
    localStorage.setItem('helpdesk.usuarioActualNombre', usuario?.nombre ?? '');
    this.cargarNotificaciones();
    this.cargarContador();
  }

  cambiarSeccion(seccion: SeccionBitacora): void {
    if (this.seccion === seccion && !this.filtroTicketId) return;
    this.seccion = seccion;
    this.filtroTicketId = null;
    this.pagina = 0;
    this.consultar();
  }

  limpiarFiltroTicket(): void {
    this.filtroTicketId = null;
    this.pagina = 0;
    this.consultar();
  }

  onBusquedaChange(valor: string): void {
    this.busqueda$.next(valor);
  }

  onTamanoPaginaChange(): void {
    this.pagina = 0;
    this.consultar();
  }

  cambiarPagina(delta: number): void {
    const siguiente = this.pagina + delta;
    if (siguiente < 0 || siguiente >= this.totalPaginas) return;
    this.pagina = siguiente;
    this.consultar();
  }

  /** Consulta pedida por el usuario: muestra el spinner mientras llega. */
  private consultar(): void {
    this.consultando = true;
    this.cargarComentarios();
  }

  actualizar(): void {
    this.consultando = true;
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargarTickets();
    this.cargarNotificaciones();
    this.cargarContador();
  }

  agregarComentario(): void {
    if (!this.nuevoComentarioTexto.trim()) {
      this.avisos.error('El comentario no puede estar vacío');
      return;
    }
    if (!this.nuevoComentarioTicketId || !this.usuarioActualId) {
      this.avisos.error('Selecciona un ticket y un usuario');
      return;
    }

    const ticket = this.ticketParaComentar;
    const nuevo: Comentario = {
      ticketId: this.nuevoComentarioTicketId,
      autorId: this.usuarioActualId,
      autorNombre: this.usuarioActual?.nombre,
      ticketTitulo: ticket?.titulo,
      texto: this.nuevoComentarioTexto.trim(),
      destinatarioId: destinatarioDe(ticket, this.usuarioActualId)
    };

    this.enviandoComentario = true;
    this.helpdeskService.crearComentario(nuevo).subscribe({
      next: () => {
        this.enviandoComentario = false;
        this.nuevoComentarioTexto = '';
        this.seccion = ticket?.estado === 'RESUELTO' ? 'RESUELTOS' : 'EN_CURSO';
        this.filtroTicketId = null;
        this.pagina = 0;
        this.avisos.exito('Comentario registrado con éxito');
        this.cargarComentarios();
        this.cargarNotificaciones();
        this.cargarContador();
      },
      error: (err) => {
        this.enviandoComentario = false;
        const detalle = err?.error?.detail ?? 'Error al registrar comentario';
        this.avisos.error(detalle);
      }
    });
  }

  eliminarComentario(id?: number): void {
    if (!id) return;
    this.dialog.open(ConfirmarDialog, {
      width: '420px',
      data: { titulo: 'Eliminar comentario', mensaje: 'La nota se borra de la bitácora de forma permanente.' }
    }).afterClosed().subscribe((confirmado: boolean) => {
      if (confirmado) this.borrarComentario(id);
    });
  }

  private borrarComentario(id: number): void {
    this.borrando = id;
    this.cdr.markForCheck();
    this.helpdeskService.eliminarComentario(id).subscribe({
      next: () => {
        this.borrando = undefined;
        this.avisos.exito('Comentario eliminado');
        this.cargarComentarios();
      },
      error: () => {
        this.borrando = undefined;
        this.cdr.markForCheck();
        this.avisos.error('Error al eliminar comentario');
      }
    });
  }

  marcarNotificacionLeida(id?: number): void {
    if (!id) return;
    this.helpdeskService.marcarNotificacionLeida(id).subscribe({
      next: () => {
        this.cargarNotificaciones();
        this.cargarContador();
      },
      error: () => this.avisos.error('Error al actualizar la notificación')
    });
  }

  marcarTodasLeidas(): void {
    if (!this.usuarioActualId) return;
    this.marcando = true;
    this.helpdeskService.marcarTodasNotificacionesLeidas(this.usuarioActualId).subscribe({
      next: () => {
        this.marcando = false;
        this.avisos.exito('Notificaciones marcadas como leídas');
        this.cargarNotificaciones();
        this.cargarContador();
      },
      error: () => {
        this.marcando = false;
        this.cdr.markForCheck();
        this.avisos.error('Error al marcar notificaciones');
      }
    });
  }

  abrirNotificacion(n: Notificacion): void {
    if (!n.leida && n.id) {
      this.marcarNotificacionLeida(n.id);
    }
    if (!n.ticketId) return;

    const ticket = this.tickets.find(t => t.id === n.ticketId);
    if (!ticket && this.tickets.length) {
      this.avisos.info(`El ticket #${n.ticketId} ya no existe`);
      return;
    }
    if (this.soloAvisos) {
      if (ticket) this.abrirNotas(ticket);
      return;
    }
    this.seccion = ticket?.estado === 'RESUELTO' ? 'RESUELTOS' : 'EN_CURSO';
    this.filtroTicketId = n.ticketId;
    this.pagina = 0;
    this.consultar();
    setTimeout(() => document.getElementById('bitacora')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    }), 120);
  }

  private abrirNotas(ticket: Ticket): void {
    this.dialog.open(DetalleDialog, {
      width: '550px',
      data: {
        ticket,
        nombreTecnico: ticket.tecnicoId ? this.getNombreUsuario(ticket.tecnicoId) : 'Sin asignar'
      }
    });
  }

  getEstadoTicket(comentario: Comentario): EstadoTicket | undefined {
    return this.tickets.find(t => t.id === comentario.ticketId)?.estado;
  }

  getNombreAutor(comentario: Comentario): string {
    if (comentario.autorNombre) return comentario.autorNombre;
    const usuario = this.usuarios.find(u => u.id === comentario.autorId);
    return usuario?.nombre ?? `Usuario #${comentario.autorId}`;
  }

  /** Manda el titulo actual del ticket; el guardado en la nota sirve si el ticket ya no existe. */
  getTituloTicket(comentario: Comentario): string {
    const ticket = this.tickets.find(t => t.id === comentario.ticketId);
    return ticket?.titulo ?? comentario.ticketTitulo ?? `Ticket #${comentario.ticketId}`;
  }

  getNombreUsuario(usuarioId?: number | null): string {
    if (!usuarioId) return 'Sin usuario';
    return this.usuarios.find(u => u.id === usuarioId)?.nombre ?? `Usuario #${usuarioId}`;
  }

  getTituloPorTicket(ticketId?: number | null): string {
    if (!ticketId) return 'Sin ticket';
    return this.tickets.find(t => t.id === ticketId)?.titulo ?? (this.tickets.length ? 'eliminado' : `Ticket #${ticketId}`);
  }

  /** Titulo del aviso segun lo que paso; los del sistema se distinguen por su mensaje. */
  tituloAviso(n: Notificacion): string {
    if (n.tipo === 'TICKET_ESTADO') return 'Cambio de estado';
    if (n.tipo === 'COMENTARIO_NUEVO') return 'Nueva nota';
    if (n.mensaje.includes('superó su plazo')) return 'Plazo vencido';
    if (n.mensaje.includes('está por vencer')) return 'Plazo por vencer';
    if (n.mensaje.startsWith('Te asignaron')) return 'Asignación';
    if (n.mensaje.includes('fue registrado')) return 'Registro';
    return 'Aviso del sistema';
  }

  esUrgente(n: Notificacion): boolean {
    return n.mensaje.includes('superó su plazo') || n.mensaje.includes('está por vencer');
  }

  trackByComentario(_: number, c: Comentario): number | undefined {
    return c.id;
  }

  trackByNotificacion(_: number, n: Notificacion): number | undefined {
    return n.id;
  }
}
