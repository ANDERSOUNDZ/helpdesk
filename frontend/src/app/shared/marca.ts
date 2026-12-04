import { Component } from '@angular/core';

/** Nombre del sistema, tal como firma cada pantalla. */
@Component({
  selector: 'app-marca',
  standalone: true,
  template: 'HelpDesk TI',
  styles: `
    :host { display: inline-block; color: var(--tinta); font-size: 1.1rem; font-weight: 600; letter-spacing: -0.015em; white-space: nowrap; }
  `
})
export class Marca {}
