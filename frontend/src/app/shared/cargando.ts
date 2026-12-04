import { Component, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/** Spinner centrado para las zonas que esperan datos del servidor. */
@Component({
  selector: 'app-cargando',
  standalone: true,
  imports: [MatProgressSpinnerModule],
  template: `
    <div role="status">
      <mat-spinner [diameter]="diametro()" aria-hidden="true"></mat-spinner>
      <span>{{ texto() }}</span>
    </div>
  `,
  styles: `
    :host { display: block; }
    div { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 32px 12px; color: var(--gris); }
  `
})
export class Cargando {
  readonly texto = input('Cargando...');
  readonly diametro = input(44);
}
