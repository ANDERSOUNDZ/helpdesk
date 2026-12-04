import { Component, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Login } from '../../auth/login/login';
import { Marca } from '../../shared/marca';
import { Medio } from '../../shared/medio';

/** Inicio de sesion: formulario a un lado y video del equipo de soporte al otro. */
@Component({
  selector: 'app-portada-acceso',
  standalone: true,
  imports: [MatButtonModule, Login, Marca, Medio],
  templateUrl: './portada-acceso.html',
  styleUrl: './portada-acceso.scss'
})
export class PortadaAcceso {
  readonly volver = output<void>();
}
