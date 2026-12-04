import { Component, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Medio } from '../../shared/medio';
import { ETAPAS, PLAZOS } from '../contenido';
import { irAlAcceso } from '../desplazar';

/** La cola de casos, las etapas de la atencion y los plazos segun la prioridad. */
@Component({
  selector: 'app-portada-producto',
  standalone: true,
  imports: [MatButtonModule, Medio],
  templateUrl: './portada-producto.html',
  styleUrl: './portada-producto.scss'
})
export class PortadaProducto {
  readonly etapas = ETAPAS;
  readonly plazos = PLAZOS;
  readonly irAlAcceso = irAlAcceso;
  readonly elegido = signal(0);
}
