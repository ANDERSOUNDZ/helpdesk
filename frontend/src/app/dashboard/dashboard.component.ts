import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Cargando } from '../shared/cargando';
import { Component, inject, input, OnInit, OnDestroy, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { Avisos } from '../shared/avisos';
import { Subscription, catchError, finalize, interval, of } from 'rxjs';
import { HelpdeskService } from '../services/helpdesk.service';
import { AuthService } from '../auth/auth.service';
import { ResumenTickets, Usuario } from '../models/helpdesk.model';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmarDialog } from '../shared/confirmar-dialog';
import { CategoriaMetrica, MetricasService, TicketMetrica } from './metricas.service';
import { etiquetaEstado, etiquetaPrioridad, partesDescripcion } from '../shared/etiquetas';
import { textoBuscado } from '../shared/bitacora';
import { Cabecera } from '../shared/cabecera';

interface Barra {
  etiqueta: string;
  cantidad: number;
  /** Porcentaje del total (texto). */
  pct: number;
  /** Ancho de la barra relativo a la mayor del grupo. */
  ancho: number;
  clase: string;
}

interface CargaTecnico {
  id: number;
  nombre: string;
  asignados: number;
  enProgreso: number;
  resueltos: number;
}

interface DiaTendencia {
  etiqueta: string;
  creados: number;
  resueltos: number;
  /** Posicion en el grafico, de 0 a 100. */
  x: number;
  yCreados: number;
  yResueltos: number;
}

const DIAS_TENDENCIA = 14;
const HORA_MS = 3_600_000;
const COLOR_BARRA: Record<string, string> = {
  'barra-abierto': '#0042e0', 'barra-progreso': '#d97706', 'barra-resuelto': '#15803d',
  'barra-alta': '#dc2626', 'barra-media': '#0042e0', 'barra-baja': '#94a3b8'
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss', './graficos.scss'],
  imports: [Cabecera, MatProgressSpinnerModule, Cargando, 
    CommonModule,
    FormsModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatPaginatorModule
  ],
})
export class DashboardComponent implements OnInit, OnDestroy {
  /** Las metricas y la tabla de reportes son dos secciones del menu que comparten estos datos. */
  readonly seccion = input<'metricas' | 'reportes'>('metricas');

  private helpdeskService = inject(HelpdeskService);
  private metricas = inject(MetricasService);
  readonly auth = inject(AuthService);
  private avisos = inject(Avisos);
  private dialog = inject(MatDialog);
  private autoRefreshSub?: Subscription;

  // --- DATOS CRUDOS (se repintan solo si cambian) ---
  readonly tickets = signal<TicketMetrica[]>([]);
  readonly usuarios = signal<Usuario[]>([]);
  readonly categorias = signal<CategoriaMetrica[]>([]);
  readonly ticketsDisponibles = signal(true);
  readonly cargado = signal(false);
  readonly exportando = signal(false);
  readonly actualizando = signal(false);
  readonly reiniciando = signal(false);
  /** Contadores que lleva servicio-estadisticas con los eventos de tickets; null si no responde. */
  readonly contadores = signal<ResumenTickets | null>(null);

  private firmaTickets = '';
  private firmaUsuarios = '';
  private firmaCategorias = '';

  // --- FILTROS, ORDEN Y PAGINACION DE LA TABLA DE REPORTES ---
  readonly texto = signal('');
  readonly filtroEstado = signal('');
  readonly filtroPrioridad = signal('');
  readonly filtroTecnico = signal<number | ''>('');
  readonly filtroCategoria = signal<number | ''>('');
  readonly soloVencidos = signal(false);
  readonly pagina = signal(0);
  readonly tamano = signal(10);
  readonly opcionesPagina = [5, 10, 25];

  columnasReporte: string[] = ['id', 'titulo', 'solicitante', 'categoria', 'prioridad', 'estado', 'tecnico', 'creado', 'sla'];
  readonly columnasCarga: string[] = ['tecnico', 'asignados', 'enProgreso', 'resueltos', 'avance'];

  // --- KPIs ---
  readonly kpis = computed(() => {
    const lista = this.tickets();
    const ahora = Date.now();
    const abiertos = lista.filter(t => t.estado === 'ABIERTO').length;
    const enProgreso = lista.filter(t => t.estado === 'EN_PROGRESO').length;
    const resueltos = lista.filter(t => t.estado === 'RESUELTO').length;
    const sinAsignar = lista.filter(t => !t.tecnicoId && t.estado !== 'RESUELTO').length;
    const vencidos = lista.filter(t => this.estaVencido(t, ahora)).length;

    const conLimite = lista.filter(t => !!t.fechaLimite);
    const enPlazo = conLimite.filter(t => {
      if (t.estado === 'RESUELTO') {
        return !t.resueltoEn || Date.parse(t.resueltoEn) <= Date.parse(t.fechaLimite!);
      }
      return !this.estaVencido(t, ahora);
    }).length;
    const cumplimientoSla = conLimite.length ? (enPlazo / conLimite.length) * 100 : null;

    const medibles = lista.filter(t => t.estado === 'RESUELTO' && t.creadoEn && t.resueltoEn);
    const horas = medibles.length
      ? medibles.reduce((suma, t) => suma + (Date.parse(t.resueltoEn!) - Date.parse(t.creadoEn!)), 0) / medibles.length / HORA_MS
      : null;

    return {
      total: lista.length,
      abiertos,
      enProgreso,
      resueltos,
      sinAsignar,
      vencidos,
      cumplimientoSla,
      conLimite: conLimite.length,
      tiempoMedioHoras: horas,
      medibles: medibles.length
    };
  });

  // --- DISTRIBUCIONES ---
  readonly porEstado = computed<Barra[]>(() => {
    const k = this.kpis();
    return this.barras([
      { etiqueta: 'Abierto', cantidad: k.abiertos, clase: 'barra-abierto' },
      { etiqueta: 'En progreso', cantidad: k.enProgreso, clase: 'barra-progreso' },
      { etiqueta: 'Resuelto', cantidad: k.resueltos, clase: 'barra-resuelto' }
    ]);
  });

  readonly porPrioridad = computed<Barra[]>(() => {
    const lista = this.tickets();
    return this.barras([
      { etiqueta: 'Alta (SLA 8h)', cantidad: lista.filter(t => t.prioridad === 'ALTA').length, clase: 'barra-alta' },
      { etiqueta: 'Media (SLA 24h)', cantidad: lista.filter(t => t.prioridad === 'MEDIA').length, clase: 'barra-media' },
      { etiqueta: 'Baja (SLA 72h)', cantidad: lista.filter(t => t.prioridad === 'BAJA').length, clase: 'barra-baja' }
    ]);
  });

  readonly porCategoria = computed<Barra[]>(() => {
    const conteo = new Map<string, number>();
    for (const t of this.tickets()) {
      const nombre = this.nombreCategoria(t.categoriaId);
      conteo.set(nombre, (conteo.get(nombre) ?? 0) + 1);
    }
    const items = [...conteo.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([etiqueta, cantidad]) => ({ etiqueta, cantidad, clase: 'barra-categoria' }));
    return this.barras(items);
  });

  /** Anillos de estado y prioridad: cada tramo ocupa su porcentaje del total. */
  readonly anillos = computed(() => [
    { titulo: 'Por estado', ayuda: 'En qué etapa de atención están.', barras: this.porEstado() },
    { titulo: 'Por prioridad', ayuda: 'Qué tan urgentes son.', barras: this.porPrioridad() }
  ].map(grupo => {
    let desde = 0;
    const tramos = grupo.barras.filter(b => b.pct > 0).map(b => {
      const tramo = `${COLOR_BARRA[b.clase]} ${desde}% ${desde + b.pct}%`;
      desde += b.pct;
      return tramo;
    });
    return {
      ...grupo,
      total: grupo.barras.reduce((suma, b) => suma + b.cantidad, 0),
      fondo: tramos.length ? `conic-gradient(${tramos.join(', ')})` : '#e8eaed'
    };
  }));

  readonly cargaTecnicos = computed<CargaTecnico[]>(() => {
    const mapa = new Map<number, CargaTecnico>();
    for (const t of this.tickets()) {
      if (!t.tecnicoId) continue;
      const fila = mapa.get(t.tecnicoId) ?? {
        id: t.tecnicoId,
        nombre: this.getNombreUsuario(t.tecnicoId),
        asignados: 0,
        enProgreso: 0,
        resueltos: 0
      };
      fila.asignados++;
      if (t.estado === 'EN_PROGRESO') fila.enProgreso++;
      if (t.estado === 'RESUELTO') fila.resueltos++;
      mapa.set(t.tecnicoId, fila);
    }
    return [...mapa.values()].sort((a, b) => b.asignados - a.asignados);
  });

  // --- TENDENCIA (ULTIMOS 14 DIAS) ---
  readonly tendencia = computed(() => {
    const lista = this.tickets();
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const dias: { clave: string; etiqueta: string }[] = [];
    for (let i = DIAS_TENDENCIA - 1; i >= 0; i--) {
      const d = new Date(hoy);
      d.setDate(hoy.getDate() - i);
      dias.push({ clave: this.claveDia(d), etiqueta: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` });
    }
    const creados = new Map<string, number>();
    const resueltos = new Map<string, number>();
    let sinFecha = 0;
    for (const t of lista) {
      if (t.creadoEn) {
        const clave = this.claveDia(new Date(t.creadoEn));
        creados.set(clave, (creados.get(clave) ?? 0) + 1);
      } else {
        sinFecha++;
      }
      if (t.resueltoEn) {
        const clave = this.claveDia(new Date(t.resueltoEn));
        resueltos.set(clave, (resueltos.get(clave) ?? 0) + 1);
      }
    }
    const maximo = Math.max(...dias.map(d => Math.max(creados.get(d.clave) ?? 0, resueltos.get(d.clave) ?? 0)));
    // Tope par para que la linea media del eje sea un numero entero.
    const tope = Math.max(2, Math.ceil(maximo / 2) * 2);
    const serie: DiaTendencia[] = dias.map((d, i) => {
      const c = creados.get(d.clave) ?? 0;
      const r = resueltos.get(d.clave) ?? 0;
      return {
        etiqueta: d.etiqueta,
        creados: c,
        resueltos: r,
        x: ((i + 0.5) / dias.length) * 100,
        yCreados: 100 - (c / tope) * 100,
        yResueltos: 100 - (r / tope) * 100
      };
    });
    const linea = (y: (d: DiaTendencia) => number) => serie.map(d => `${d.x},${y(d)}`).join(' ');
    const area = (puntos: string) => `${serie[0].x},100 ${puntos} ${serie[serie.length - 1].x},100`;
    const lineaCreados = linea(d => d.yCreados);
    return {
      serie,
      tope,
      lineaCreados,
      lineaResueltos: linea(d => d.yResueltos),
      areaCreados: area(lineaCreados),
      totalCreados: serie.reduce((s, d) => s + d.creados, 0),
      totalResueltos: serie.reduce((s, d) => s + d.resueltos, 0),
      sinFecha
    };
  });

  // --- TABLA DE REPORTES ---
  readonly tecnicosParaFiltro = computed(() =>
    this.usuarios().filter(u => u.rol === 'TECNICO' || u.rol === 'ADMINISTRADOR')
  );

  readonly categoriasParaFiltro = computed(() => {
    const ids = new Set<number>();
    this.categorias().forEach(c => ids.add(c.id));
    this.tickets().forEach(t => t.categoriaId && ids.add(t.categoriaId));
    return [...ids].map(id => ({ id, nombre: this.nombreCategoria(id) }));
  });

  /** Filtrados y ordenados del mas nuevo al mas antiguo. */
  readonly filtrados = computed(() => {
    const buscado = textoBuscado(this.texto());
    const estado = this.filtroEstado();
    const prioridad = this.filtroPrioridad();
    const tecnico = this.filtroTecnico();
    const categoria = this.filtroCategoria();
    const soloVencidos = this.soloVencidos();
    const ahora = Date.now();
    return this.tickets()
      .filter(t => !estado || t.estado === estado)
      .filter(t => !prioridad || t.prioridad === prioridad)
      .filter(t => tecnico === '' || t.tecnicoId === tecnico)
      .filter(t => categoria === '' || t.categoriaId === categoria)
      .filter(t => !soloVencidos || this.estaVencido(t, ahora))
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

  readonly hayFiltros = computed(() =>
    !!this.texto() || !!this.filtroEstado() || !!this.filtroPrioridad()
    || this.filtroTecnico() !== '' || this.filtroCategoria() !== '' || this.soloVencidos()
  );

  readonly etiquetaEstado = etiquetaEstado;
  readonly etiquetaPrioridad = etiquetaPrioridad;
  readonly partes = partesDescripcion;

  trackPorId = (_: number, t: TicketMetrica) => t.id;

  ngOnInit(): void {
    this.cargarReferencias();
    this.cargarDatos();
    this.autoRefreshSub = interval(5000).subscribe(() => this.cargarDatos());
  }

  ngOnDestroy(): void {
    this.autoRefreshSub?.unsubscribe();
  }

  // --- CARGA DE DATOS ---
  cargarReferencias(): void {
    this.helpdeskService.getUsuarios().subscribe({
      next: (res) => {
        const firma = JSON.stringify(res);
        if (firma !== this.firmaUsuarios) {
          this.firmaUsuarios = firma;
          this.usuarios.set([...res]);
        }
      },
      error: () => console.warn('Usuarios no disponibles para reporte')
    });
    this.metricas.categorias().subscribe(res => {
      const firma = JSON.stringify(res);
      if (firma !== this.firmaCategorias) {
        this.firmaCategorias = firma;
        this.categorias.set(res);
      }
    });
  }

  private cargarContadores(): void {
    this.helpdeskService.getResumen().pipe(catchError(() => of(null))).subscribe(res => this.contadores.set(res));
  }

  cargarDatos(alTerminar?: () => void): void {
    if (this.seccion() === 'metricas') this.cargarContadores();
    // Si identidad no respondio al entrar, se vuelve a intentar: si no, la tabla muestra "Tecnico #id".
    if (this.cargado() && !this.usuarios().length) this.cargarReferencias();
    this.helpdeskService.getTickets().pipe(catchError(() => of(null)), finalize(() => alTerminar?.())).subscribe((tickets) => {
      this.cargado.set(true);
      this.ticketsDisponibles.set(tickets !== null);
      if (tickets === null) return;
      const firma = JSON.stringify(tickets);
      if (firma !== this.firmaTickets) {
        this.firmaTickets = firma;
        this.tickets.set([...(tickets as TicketMetrica[])]);
        // Una categoria o un tecnico creados despues de entrar: se vuelven a pedir los nombres.
        if (this.faltanNombres()) this.cargarReferencias();
      }
    });
  }

  private faltanNombres(): boolean {
    const categorias = new Set(this.categorias().map(c => c.id));
    const usuarios = new Set(this.usuarios().map(u => u.id));
    return !!categorias.size && !!usuarios.size && this.tickets().some(t =>
      (!!t.categoriaId && !categorias.has(t.categoriaId)) || (!!t.tecnicoId && !usuarios.has(t.tecnicoId)));
  }

  actualizar(): void {
    this.actualizando.set(true);
    this.cargarReferencias();
    this.cargarDatos(() => this.actualizando.set(false));
  }

  // --- AYUDAS DE FORMATO ---
  private claveDia(d: Date): string {
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  private barras(items: { etiqueta: string; cantidad: number; clase: string }[]): Barra[] {
    const total = items.reduce((s, i) => s + i.cantidad, 0);
    const maximo = Math.max(1, ...items.map(i => i.cantidad));
    return items.map(i => ({
      ...i,
      pct: total ? (i.cantidad / total) * 100 : 0,
      ancho: (i.cantidad / maximo) * 100
    }));
  }

  private estaVencido(t: TicketMetrica, ahora: number): boolean {
    if (t.estado === 'RESUELTO') return false;
    if (typeof t.vencido === 'boolean') return t.vencido;
    return !!t.fechaLimite && Date.parse(t.fechaLimite) < ahora;
  }

  /** Menos de una hora se lee mejor en minutos. */
  duracion(horas: number | null): string {
    if (horas === null) return '—';
    return horas < 1 ? `${Math.max(1, Math.round(horas * 60))} min` : `${Math.round(horas * 10) / 10} h`;
  }

  estadoSla(t: TicketMetrica): 'vencido' | 'resuelto' | 'plazo' | 'sin' {
    if (!t.fechaLimite) return 'sin';
    if (t.estado === 'RESUELTO') return 'resuelto';
    return this.estaVencido(t, Date.now()) ? 'vencido' : 'plazo';
  }

  nombreCategoria(id?: number | null): string {
    if (!id) return 'Sin categoría';
    return this.categorias().find(c => c.id === id)?.nombre ?? `Categoría #${id}`;
  }

  getNombreUsuario(id?: number | null): string {
    if (!id) return 'Sin asignar';
    const u = this.usuarios().find(x => x.id === id);
    return u ? u.nombre : `Técnico #${id}`;
  }

  // --- FILTROS Y PAGINACION ---
  cambiarTexto(valor: string): void { this.texto.set(valor ?? ''); this.pagina.set(0); }
  cambiarEstado(valor: string): void { this.filtroEstado.set(valor ?? ''); this.pagina.set(0); }
  cambiarPrioridad(valor: string): void { this.filtroPrioridad.set(valor ?? ''); this.pagina.set(0); }
  cambiarTecnico(valor: number | ''): void { this.filtroTecnico.set(valor ?? ''); this.pagina.set(0); }
  cambiarCategoria(valor: number | ''): void { this.filtroCategoria.set(valor ?? ''); this.pagina.set(0); }
  cambiarVencidos(valor: boolean): void { this.soloVencidos.set(!!valor); this.pagina.set(0); }

  limpiarFiltros(): void {
    this.texto.set('');
    this.filtroEstado.set('');
    this.filtroPrioridad.set('');
    this.filtroTecnico.set('');
    this.filtroCategoria.set('');
    this.soloVencidos.set(false);
    this.pagina.set(0);
  }

  cambiarPagina(evento: PageEvent): void {
    this.tamano.set(evento.pageSize);
    this.pagina.set(evento.pageIndex);
  }

  // --- ACCIONES ---
  exportarCsv(): void {
    if (this.exportando()) return;
    this.exportando.set(true);
    const tecnico = this.filtroTecnico();
    const categoria = this.filtroCategoria();
    this.metricas.exportarCsv({
      estado: this.filtroEstado() || undefined,
      prioridad: this.filtroPrioridad() || undefined,
      tecnicoId: tecnico === '' ? undefined : tecnico,
      categoriaId: categoria === '' ? undefined : categoria,
      q: textoBuscado(this.texto()) || undefined,
      vencidos: this.soloVencidos() || undefined
    }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = 'tickets.csv';
        enlace.click();
        URL.revokeObjectURL(url);
        this.exportando.set(false);
      },
      error: () => {
        this.exportando.set(false);
        this.avisos.error('No se pudo exportar el CSV (solo el administrador puede hacerlo)');
      }
    });
  }

  resetearEstadisticas(): void {
    this.dialog.open(ConfirmarDialog, {
      width: '420px',
      data: {
        titulo: 'Reiniciar contadores',
        mensaje: 'Los contadores de servicio-estadísticas vuelven a cero. Los tickets no se tocan.',
        accion: 'Reiniciar'
      }
    }).afterClosed().subscribe((confirmado: boolean) => {
      if (confirmado) this.reiniciarContadores();
    });
  }

  private reiniciarContadores(): void {
    this.reiniciando.set(true);
    this.helpdeskService.resetearEstadisticas().pipe(finalize(() => this.reiniciando.set(false))).subscribe({
      next: () => {
        this.avisos.exito('Contadores reiniciados en servicio-estadísticas');
        this.cargarDatos();
      },
      error: () => this.avisos.error('Error al reiniciar los contadores')
    });
  }
}
