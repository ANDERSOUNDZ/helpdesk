import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Cargando } from './shared/cargando';

import { AuthService } from './auth/auth.service';
import { Portada } from './portada/portada';
import { DashboardComponent } from './dashboard/dashboard.component';
import { Tickets } from './tickets/tickets';
import { Comunicacion } from './comunicacion/comunicacion';
import { Identidad } from './identidad/identidad';
import { Creditos } from './shared/creditos';
import { Marca } from './shared/marca';
import { etiquetaRol } from './shared/etiquetas';

type Vista = 'metricas' | 'reportes' | 'tickets' | 'comunicacion' | 'usuarios';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    MatButtonModule,
    Cargando,
    Portada,
    DashboardComponent,
    Tickets,
    Comunicacion,
    Identidad,
    Creditos,
    Marca
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  readonly auth = inject(AuthService);
  readonly etiquetaRol = etiquetaRol;

  /** Secciones permitidas segun el rol de quien inicio sesion. */
  readonly vistas = computed(() => {
    const lista: { id: Vista; nombre: string }[] = [];
    if (this.auth.puede('ADMINISTRADOR')) lista.push({ id: 'metricas', nombre: 'Métricas' }, { id: 'reportes', nombre: 'Reportes' });
    lista.push({ id: 'tickets', nombre: 'Tickets' });
    // El solicitante entra a la misma pantalla, pero solo con sus avisos.
    lista.push({ id: 'comunicacion', nombre: this.auth.puede('TECNICO', 'ADMINISTRADOR') ? 'Comunicación' : 'Avisos' });
    if (this.auth.puede('ADMINISTRADOR')) lista.push({ id: 'usuarios', nombre: 'Usuarios' });
    return lista;
  });

  private readonly elegida = signal<Vista | null>(null);

  /** La elegida si el rol la permite; si no, la primera. */
  readonly actual = computed<Vista>(() => {
    const lista = this.vistas();
    return lista.find(v => v.id === this.elegida())?.id ?? lista[0].id;
  });

  constructor() {
    this.auth.iniciar();
  }

  abrir(vista: Vista): void {
    this.elegida.set(vista);
    window.scrollTo(0, 0);
  }

  salir(): void {
    this.elegida.set(null);
    this.auth.cerrarSesion();
  }
}
