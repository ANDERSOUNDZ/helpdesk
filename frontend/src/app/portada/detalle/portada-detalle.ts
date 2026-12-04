import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Medio } from '../../shared/medio';
import { GARANTIAS, PERFILES } from '../contenido';
import { irAlAcceso } from '../desplazar';

/** Perfiles, metricas, plataforma y llamada final. */
@Component({
  selector: 'app-portada-detalle',
  standalone: true,
  imports: [MatButtonModule, Medio],
  templateUrl: './portada-detalle.html',
  styleUrl: './portada-detalle.scss'
})
export class PortadaDetalle {
  readonly perfiles = PERFILES;
  readonly garantias = GARANTIAS;
  readonly irAlAcceso = irAlAcceso;
}
