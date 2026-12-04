import { Component, input } from '@angular/core';

/** Encabezado de cada pantalla del sistema: titulo a la izquierda y acciones a la derecha. */
@Component({
  selector: 'app-cabecera',
  standalone: true,
  template: `
    <header>
      <div>
        <h1>{{ titulo() }}</h1>
        <p>{{ texto() }}</p>
      </div>
      <div class="acciones"><ng-content></ng-content></div>
    </header>
  `,
  styles: `
    :host { display: block; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 20px 32px; padding: 36px 0 24px; border-bottom: 1px solid var(--borde); }
    h1 { margin: 0; font-size: 1.9rem; font-weight: 500; letter-spacing: -0.015em; line-height: 1.15; }
    p { max-width: 600px; margin: 8px 0 0; color: var(--gris); font-size: 0.95rem; line-height: 1.5; }
    @media (max-width: 700px) { header { padding: 24px 0 18px; } h1 { font-size: 1.6rem; } }
  `
})
export class Cabecera {
  readonly titulo = input.required<string>();
  readonly texto = input.required<string>();
}
