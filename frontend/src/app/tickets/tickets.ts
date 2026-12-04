import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Cargando } from '../shared/cargando';
import { Component, OnInit, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroupDirective, FormsModule, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Avisos } from '../shared/avisos';
import { Observable, Subscription, finalize, interval } from 'rxjs';
import { HelpdeskService } from '../services/helpdesk.service';
import { AuthService } from '../auth/auth.service';
import { Ticket, Usuario, Prioridad, EstadoTicket, Comentario, Categoria } from '../models/helpdesk.model';
import { AsignarDialog } from './asignar-dialog/asignar-dialog';
import { DetalleDialog } from './detalle-dialog/detalle-dialog';
import { EditarTicketDialog } from './editar-ticket-dialog/editar-ticket-dialog';
import { CategoriasDialog } from './categorias-dialog/categorias-dialog';
import { etiquetaEstado, etiquetaPrioridad, partesDescripcion } from '../shared/etiquetas';
import { puedeEscribirEn, textoBuscado } from '../shared/bitacora';
import { ConfirmarDialog } from '../shared/confirmar-dialog';
import { Cabecera } from '../shared/cabecera';

/** La descripcion del ticket guarda "Solicitante: ... [Depto]. Detalle: ..." y la base admite 1000 caracteres. */
const MAX_DETALLE = 800;

function noVacio(control: AbstractControl): ValidationErrors | null {
  return typeof control.value === 'string' && control.value.length > 0 && control.value.trim().length === 0
    ? { vacio: true }
    : null;
}

@Component({
  selector: 'app-tickets',
  standalone: true,
  imports: [Cabecera, MatProgressSpinnerModule, Cargando, 
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatPaginatorModule,
    MatDialogModule,
  ],
  templateUrl: './tickets.html',
  styleUrl: './tickets.scss',
})
export class Tickets implements OnInit, OnDestroy {
  private helpdeskService = inject(HelpdeskService);
  private avisos = inject(Avisos);
  private dialog = inject(MatDialog);
  private fb = inject(FormBuilder);
  private autoRefreshSub?: Subscription;
  readonly auth = inject(AuthService);

  /** Id del usuario con sesion (null si el login esta apagado). */
  get miId(): number | null {
    return this.auth.usuario()?.id ?? null;
  }

  /** Administrador todo; tecnico solo los tickets que tiene (o los que nadie ha tomado). */
  puedeAtender(t: Ticket): boolean {
    if (!this.auth.usuario()) return true;
    if (this.auth.puede("ADMINISTRADOR")) return true;
    return this.auth.puede("TECNICO") && puedeEscribirEn(t, this.auth.usuario());
  }

  /** El tecnico puede ver, pero no escribir, en un ticket que tiene otro tecnico. */
  esSoloLectura(t: Ticket): boolean {
    return !!this.auth.usuario() && this.auth.puede("TECNICO") && !this.puedeAtender(t);
  }

  readonly etiquetaEstado = etiquetaEstado;
  readonly etiquetaPrioridad = etiquetaPrioridad;
  readonly partes = partesDescripcion;

  /** El administrador abre el formulario de alta cuando lo necesita; el solicitante lo ve siempre. */
  readonly formularioAbierto = signal(false);

  get formularioVisible(): boolean {
    if (!this.auth.puede('SOLICITANTE', 'ADMINISTRADOR')) return false;
    return !this.auth.puede('ADMINISTRADOR') || this.formularioAbierto();
  }

  /** Filas en las que este usuario no tiene ninguna accion disponible. */
  sinAcciones(t: Ticket): boolean {
    if (this.auth.puede('ADMINISTRADOR') || this.esSoloLectura(t)) return false;
    if (t.estado === 'ABIERTO') return !this.auth.puede('TECNICO');
    if (t.estado === 'EN_PROGRESO') return !(this.auth.puede('TECNICO') && this.puedeAtender(t));
    return !this.auth.puede('SOLICITANTE');
  }

  @ViewChild(FormGroupDirective) private formDirective?: FormGroupDirective;

  readonly tickets = signal<Ticket[]>([]);
  readonly usuarios = signal<Usuario[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  columnasTickets: string[] = ['id', 'titulo', 'prioridad', 'estado', 'tecnico', 'bitacora', 'acciones'];
  readonly opcionesPagina = [5, 10, 25];
  readonly maxDetalle = MAX_DETALLE;

  departamentos: string[] = ['Contabilidad', 'Recursos Humanos', 'Ventas', 'Operaciones', 'Tecnología / TI', 'Logística'];

  // --- FORMULARIO DE ALTA ---
  readonly enviando = signal(false);

  // --- ESPERAS: cada una muestra un spinner ---
  readonly cargando = signal(true);
  readonly actualizando = signal(false);
  /** Ticket sobre el que hay una accion en curso. */
  readonly ocupado = signal<number | null>(null);
  readonly formulario = this.fb.nonNullable.group({
    solicitante: [this.nombreDeSesion(), [Validators.required, noVacio, Validators.minLength(3), Validators.maxLength(100)]],
    departamento: ['Operaciones', [Validators.required]],
    prioridad: ['MEDIA' as Prioridad, [Validators.required]],
    categoria: [null as number | null],
    titulo: ['', [Validators.required, noVacio, Validators.minLength(5), Validators.maxLength(200)]],
    detalle: ['', [Validators.maxLength(MAX_DETALLE)]]
  });

  // --- FILTROS, ORDEN Y PAGINACION DE LA TABLA ---
  readonly texto = signal('');
  readonly filtroEstado = signal<'' | EstadoTicket>('');
  readonly filtroPrioridad = signal<'' | Prioridad>('');
  readonly filtroCategoria = signal<'' | number>('');
  readonly pagina = signal(0);
  readonly tamano = signal(10);

  /** Filtrados y ordenados del mas nuevo al mas antiguo (el numero crece con cada ticket). */
  readonly filtrados = computed(() => {
    const buscado = textoBuscado(this.texto());
    const estado = this.filtroEstado();
    const prioridad = this.filtroPrioridad();
    const categoria = this.filtroCategoria();
    return this.tickets()
      .filter(t => !estado || t.estado === estado)
      .filter(t => !prioridad || t.prioridad === prioridad)
      .filter(t => categoria === '' || t.categoriaId === categoria)
      .filter(t => !buscado
        || String(t.id ?? '').includes(buscado)
        || t.titulo.toLowerCase().includes(buscado)
        || (t.descripcion ?? '').toLowerCase().includes(buscado))
      .sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  });

  readonly paginaActual = computed(() => {
    const ultima = Math.max(0, Math.ceil(this.filtrados().length / this.tamano()) - 1);
    return Math.min(this.pagina(), ultima);
  });

  readonly visibles = computed(() => {
    const desde = this.paginaActual() * this.tamano();
    return this.filtrados().slice(desde, desde + this.tamano());
  });

  readonly tecnicosDisponibles = computed(() =>
    this.usuarios().filter(u => u.rol === 'TECNICO' || u.rol === 'ADMINISTRADOR')
  );

  ngOnInit(): void {
    this.cargarDatos();
    this.autoRefreshSub = interval(3000).subscribe(() => {
      this.cargarTickets();
      // Si identidad no respondio al entrar, se vuelve a intentar para no mostrar "Tecnico #id".
      if (!this.usuarios().length) this.cargarUsuarios();
    });
  }

  ngOnDestroy(): void {
    if (this.autoRefreshSub) {
      this.autoRefreshSub.unsubscribe();
    }
  }

  cargarDatos(): void {
    this.cargarTickets();
    this.cargarUsuarios();
    this.cargarCategorias();
  }

  /** Boton Actualizar: igual que cargarDatos, pero mostrando que esta trabajando. */
  actualizar(): void {
    this.actualizando.set(true);
    this.cargarUsuarios();
    this.cargarCategorias();
    this.cargarTickets(() => this.actualizando.set(false));
  }

  /** Ejecuta una accion sobre un ticket y deja el spinner en su fila hasta que la cola queda al dia. */
  private accionSobre<T>(id: number, peticion: Observable<T>, alTerminar: () => void, mensajeError: string): void {
    this.ocupado.set(id);
    peticion.subscribe({
      next: () => {
        alTerminar();
        this.cargarTickets(() => this.ocupado.set(null));
      },
      error: (err) => {
        this.ocupado.set(null);
        this.avisos.error(err?.error?.detail ?? mensajeError);
      }
    });
  }

  /** Evita repintar la tabla cada 3 s cuando los datos no cambiaron (los botones no "parpadean" al hacer clic). */
  private firmaTickets = '';

  trackPorId = (_: number, t: Ticket) => t.id;

  cargarTickets(alTerminar?: () => void): void {
    this.helpdeskService.getTickets().pipe(finalize(() => {
      this.cargando.set(false);
      alTerminar?.();
    })).subscribe({
      next: (res) => {
        const firma = JSON.stringify(res);
        if (firma !== this.firmaTickets) {
          this.firmaTickets = firma;
          this.tickets.set([...res]);
        }
      },
      error: () => console.warn('Servicio de tickets no disponible')
    });
  }

  cargarUsuarios(): void {
    this.helpdeskService.getUsuarios().subscribe({
      next: (res) => this.usuarios.set(res),
      error: () => console.warn('Servicio de identidad no disponible')
    });
  }

  getNombreTecnico(tecnicoId?: number | null): string {
    if (!tecnicoId) return 'Sin asignar';
    const tec = this.usuarios().find(u => u.id === tecnicoId);
    return tec ? tec.nombre : `Técnico #${tecnicoId}`;
  }

  // --- FILTROS Y PAGINACION ---
  cambiarTexto(valor: string): void {
    this.texto.set(valor ?? '');
    this.pagina.set(0);
  }

  cambiarEstado(valor: '' | EstadoTicket): void {
    this.filtroEstado.set(valor ?? '');
    this.pagina.set(0);
  }

  cambiarPrioridad(valor: '' | Prioridad): void {
    this.filtroPrioridad.set(valor ?? '');
    this.pagina.set(0);
  }

  cambiarCategoria(valor: '' | number): void {
    this.filtroCategoria.set(valor ?? '');
    this.pagina.set(0);
  }

  limpiarFiltros(): void {
    this.texto.set('');
    this.filtroEstado.set('');
    this.filtroPrioridad.set('');
    this.filtroCategoria.set('');
    this.pagina.set(0);
  }

  // --- CATEGORIAS ---
  cargarCategorias(): void {
    this.helpdeskService.getCategorias().subscribe({
      next: (lista) => {
        this.categorias.set(lista);
        // Si hay categorias, hay que elegir una al registrar el incidente.
        this.f.categoria.setValidators(lista.length ? [Validators.required] : []);
        this.f.categoria.updateValueAndValidity({ emitEvent: false });
      },
      error: () => console.warn('Categorias no disponibles')
    });
  }

  nombreCategoria(id?: number | null): string {
    if (!id) return '';
    return this.categorias().find(c => c.id === id)?.nombre ?? `Categoría #${id}`;
  }

  abrirModalCategorias(): void {
    this.dialog.open(CategoriasDialog, { width: '780px', maxWidth: '95vw' })
      .afterClosed().subscribe((huboCambios: boolean) => {
        if (huboCambios) {
          this.cargarCategorias();
          this.cargarTickets();
        }
      });
  }

  cambiarPagina(evento: PageEvent): void {
    this.tamano.set(evento.pageSize);
    this.pagina.set(evento.pageIndex);
  }

  // --- CREAR TICKET ---
  private nombreDeSesion(): string {
    return this.auth.usuario()?.nombre ?? '';
  }

  /** El solicitante que inicio sesion no puede cambiar su nombre; el administrador si (registra por otra persona). */
  get nombreEditable(): boolean {
    return !this.auth.usuario() || this.auth.puede('ADMINISTRADOR');
  }

  get f() {
    return this.formulario.controls;
  }

  /** El servidor responde {"detail": ...} (ProblemDetail) o {"message": ...} segun la version; se aceptan ambos. */
  private mensajeDeError(err: { status?: number; error?: { detail?: string; message?: string } }): string {
    switch (err?.status) {
      case 0: return 'No hay conexión con el servicio de tickets';
      case 401: return 'Tu sesión venció. Vuelve a iniciar sesión';
      case 403: return 'No tienes permiso para crear tickets';
      default: return err?.error?.detail ?? err?.error?.message ?? 'No se pudo registrar el incidente';
    }
  }

  crearTicket(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.enviando()) {
      return;
    }
    const v = this.formulario.getRawValue();
    const solicitanteInfo = `${v.solicitante.trim()} [${v.departamento}]`;
    const detalle = v.detalle.trim();
    const descripcionCompleta = detalle
      ? `Solicitante: ${solicitanteInfo}. Detalle: ${detalle}`
      : `Solicitante: ${solicitanteInfo}.`;

    const nuevo: Ticket = {
      titulo: v.titulo.trim(),
      descripcion: descripcionCompleta,
      prioridad: v.prioridad,
      categoriaId: v.categoria,
      solicitanteId: this.auth.usuario()?.id ?? 1
    };

    this.enviando.set(true);
    this.helpdeskService.crearTicket(nuevo).subscribe({
      next: (creado) => {
        this.enviando.set(false);
        this.avisos.exito(`Incidente #${creado.id} registrado para ${v.solicitante.trim()} (${v.departamento})`);
        this.reiniciarFormulario();
        this.pagina.set(0);
        this.cargarTickets();
      },
      error: (err) => {
        this.enviando.set(false);
        this.avisos.error(this.mensajeDeError(err));
      }
    });
  }

  /** Deja el formulario limpio SIN marcar los campos como tocados (si no, aparecen en rojo). */
  private reiniciarFormulario(): void {
    const iniciales = {
      solicitante: this.nombreDeSesion(),
      departamento: 'Operaciones',
      prioridad: 'MEDIA' as Prioridad,
      categoria: null as number | null,
      titulo: '',
      detalle: ''
    };
    if (this.formDirective) {
      this.formDirective.resetForm(iniciales);
    } else {
      this.formulario.reset(iniciales);
    }
  }

  /** Un tecnico solo puede tomar para si un ticket libre; los suyos si puede traspasarlos. */
  private tecnicosPara(ticket: Ticket): Usuario[] {
    const yo = this.auth.usuario();
    const todos = this.tecnicosDisponibles();
    return yo?.rol === 'TECNICO' && !ticket.tecnicoId ? todos.filter(u => u.id === yo.id) : todos;
  }

  // --- MODAL DE ASIGNACIÓN DE TÉCNICO ---
  abrirModalAsignar(ticket: Ticket): void {
    const dialogRef = this.dialog.open(AsignarDialog, {
      width: '460px',
      data: {
        ticket,
        tecnicos: this.tecnicosPara(ticket)
      }
    });

    dialogRef.afterClosed().subscribe((tecnicoId: number | undefined) => {
      if (tecnicoId && ticket.id) {
        this.accionSobre(ticket.id, this.helpdeskService.asignarTicket(ticket.id, tecnicoId),
          () => this.avisos.exito(`Ticket #${ticket.id} asignado a ${this.getNombreTecnico(tecnicoId)}`),
          'Error al asignar técnico');
      }
    });
  }

  // --- MODAL DE BITÁCORA Y NOTAS TÉCNICAS (servicio-comunicacion) ---
  abrirModalDetalle(ticket: Ticket): void {
    this.dialog.open(DetalleDialog, {
      width: '550px',
      data: {
        ticket,
        nombreTecnico: this.getNombreTecnico(ticket.tecnicoId),
        soloLectura: this.esSoloLectura(ticket)
      }
    });
  }

  // --- MODAL DE EDICIÓN DE TICKET (UPDATE) ---
  abrirModalEditarTicket(ticket: Ticket): void {
    const dialogRef = this.dialog.open(EditarTicketDialog, {
      width: '480px',
      data: { ticket, categorias: this.categorias() }
    });

    dialogRef.afterClosed().subscribe((datosActualizados: Partial<Ticket> | undefined) => {
      if (datosActualizados && ticket.id) {
        this.accionSobre(ticket.id, this.helpdeskService.actualizarTicket(ticket.id, datosActualizados),
          () => this.avisos.exito(`Ticket #${ticket.id} actualizado correctamente`),
          'Error al actualizar ticket');
      }
    });
  }

  // --- TÉCNICO RESUELVE EL INCIDENTE ---
  resolverTicket(ticket: Ticket): void {
    if (!ticket.id) return;
    this.accionSobre(ticket.id, this.helpdeskService.resolverTicket(ticket.id), () => {
      // Registra nota automática de resolución en servicio-comunicacion y avisa al solicitante
      this.registrarNota(ticket, ticket.tecnicoId || 1, ticket.solicitanteId,
        'Trabajo técnico finalizado satisfactoriamente. Incidente resuelto, en espera de validación del solicitante.');
      this.avisos.exito(`Ticket #${ticket.id} resuelto por el técnico con nota de finalización`);
    }, 'Error al resolver ticket');
  }

  // --- SOLICITANTE REABRE EL TICKET ---
  reabrirTicket(ticket: Ticket): void {
    if (!ticket.id) return;
    this.accionSobre(ticket.id, this.helpdeskService.reabrirTicket(ticket.id), () => {
      // Registra la nota de reapertura en servicio-comunicacion y avisa al tecnico
      this.registrarNota(ticket, ticket.solicitanteId, ticket.tecnicoId ?? null,
        'Ticket reabierto: el problema o falla persiste en el mismo caso.');
      this.avisos.exito(`Ticket #${ticket.id} reabierto. El técnico fue notificado de que la falla persiste.`);
    }, 'Error al reabrir ticket');
  }

  /** Nota en la bitacora firmada por quien tiene la sesion (o por el autor indicado si el login esta apagado). */
  private registrarNota(ticket: Ticket, autorSinSesion: number, destinatarioId: number | null, texto: string): void {
    const actual = this.auth.usuario();
    const nota: Comentario = {
      ticketId: ticket.id!,
      autorId: actual?.id ?? autorSinSesion,
      autorNombre: actual?.nombre ?? this.usuarios().find(u => u.id === autorSinSesion)?.nombre,
      ticketTitulo: ticket.titulo,
      destinatarioId,
      texto
    };
    this.helpdeskService.crearComentario(nota).subscribe({
      error: () => this.avisos.error('El ticket cambió, pero no se pudo registrar la nota en la bitácora')
    });
  }

  eliminarTicket(id?: number): void {
    if (!id) return;
    this.dialog.open(ConfirmarDialog, {
      width: '420px',
      data: { titulo: `Eliminar ticket #${id}`, mensaje: 'El incidente se borra de forma permanente y no se puede recuperar.' }
    }).afterClosed().subscribe((confirmado: boolean) => {
      if (confirmado) this.borrarTicket(id);
    });
  }

  private borrarTicket(id: number): void {
    this.accionSobre(id, this.helpdeskService.eliminarTicket(id),
      () => this.avisos.exito(`Ticket #${id} eliminado`),
      'Error al eliminar ticket');
  }
}
