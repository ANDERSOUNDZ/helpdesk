import { Component, computed, inject, signal } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { AuthService } from './auth/auth.service';
import { Login } from './auth/login/login';
import { DashboardComponent } from './dashboard/dashboard.component';
import { Tickets } from './tickets/tickets';
import { Comunicacion } from './comunicacion/comunicacion';
import { Identidad } from './identidad/identidad';
import { Creditos } from './shared/creditos';
import { etiquetaRol } from './shared/etiquetas';

type Vista = 'metricas' | 'tickets' | 'comunicacion' | 'usuarios';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    MatTabsModule,
    MatButtonModule,
    MatProgressBarModule,
    Login,
    DashboardComponent,
    Tickets,
    Comunicacion,
    Identidad,
    Creditos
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
    if (this.auth.puede('ADMINISTRADOR')) lista.push({ id: 'metricas', nombre: 'Métricas' });
    lista.push({ id: 'tickets', nombre: 'Tickets' });
    if (this.auth.puede('TECNICO', 'ADMINISTRADOR')) lista.push({ id: 'comunicacion', nombre: 'Comunicación' });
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
  }

  salir(): void {
    this.elegida.set(null);
    this.auth.cerrarSesion();
  }
}
