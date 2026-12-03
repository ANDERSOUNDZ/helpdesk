import { Component } from '@angular/core';

/** Pie de pagina con los servicios del sistema y su responsable. */
@Component({
  selector: 'app-creditos',
  standalone: true,
  template: `
    <footer>
      <span>Dirección de Tecnología de la Información</span>
      <ul>
        <li>gateway :8000 — Dylan Vargas</li>
        <li>tickets :8080 — Ariel Guerrero</li>
        <li>estadísticas :8082 — Miguel Chanchay</li>
        <li>identidad :8083 — Anthony Orozco</li>
        <li>comunicación :8084 — Gabriel Ponce</li>
      </ul>
    </footer>
  `,
  styles: `
    footer { max-width: 1240px; margin: 0 auto; padding: 20px 32px 28px; border-top: 1px solid var(--linea); color: var(--gris); font-size: 0.7rem; text-align: center; }
    ul { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 18px; margin: 8px 0 0; padding: 0; list-style: none; }
  `
})
export class Creditos {}
