import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Medio } from '../../shared/medio';
import { irAlAcceso, verSeccion } from '../desplazar';

/** Titular, acciones y video principal. */
@Component({
  selector: 'app-portada-heroe',
  standalone: true,
  imports: [MatButtonModule, Medio],
  templateUrl: './portada-heroe.html',
  styleUrl: './portada-heroe.scss'
})
export class PortadaHeroe {
  readonly ver = verSeccion;
  readonly irAlAcceso = irAlAcceso;
}
