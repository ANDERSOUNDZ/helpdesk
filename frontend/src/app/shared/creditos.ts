import { Component } from '@angular/core';
import { Marca } from './marca';

/** Pie de pagina con los servicios del sistema y su responsable. */
@Component({
  selector: 'app-creditos',
  standalone: true,
  imports: [Marca],
  template: `
    <footer>
      <div class="entidad">
        <app-marca></app-marca>
        <p>Dirección de Tecnología de la Información</p>
      </div>
      <ul>
        @for (s of servicios; track s.puerto) {
          <li><span class="puerto">{{ s.nombre }} :{{ s.puerto }}</span>{{ s.responsable }}</li>
        }
      </ul>
    </footer>
  `,
  styles: `
    /* Sin anclaje: si no, el navegador salta al pie cuando terminan de cargar los datos. */
    :host { display: block; overflow-anchor: none; }
    footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 24px 48px; max-width: 1176px; width: calc(100% - 64px); margin: 0 auto; padding: 32px 0 40px; border-top: 1px solid var(--linea); }
    p { margin: 10px 0 0; color: var(--gris); font-size: 0.8125rem; }
    ul { display: flex; flex-wrap: wrap; gap: 16px 28px; margin: 0; padding: 0; list-style: none; }
    li { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; font-size: 0.8125rem; }
    .puerto { color: var(--gris); font-size: 0.75rem; }
    @media (max-width: 700px) { footer { width: calc(100% - 32px); } ul { display: grid; grid-template-columns: 1fr 1fr; width: 100%; } }
  `
})
export class Creditos {
  readonly servicios = [
    { nombre: 'gateway', puerto: 8000, responsable: 'Dylan Vargas' },
    { nombre: 'tickets', puerto: 8080, responsable: 'Ariel Guerrero' },
    { nombre: 'estadísticas', puerto: 8082, responsable: 'Miguel Chanchay' },
    { nombre: 'identidad', puerto: 8083, responsable: 'Anthony Orozco' },
    { nombre: 'comunicación', puerto: 8084, responsable: 'Gabriel Ponce' }
  ];
}
