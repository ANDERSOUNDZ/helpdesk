import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../auth/auth.service';
import { Marca } from '../shared/marca';
import { PERFILES, SECCIONES } from './contenido';
import { irAlAcceso, verSeccion } from './desplazar';
import { PortadaAcceso } from './acceso/portada-acceso';
import { PortadaHeroe } from './heroe/portada-heroe';
import { PortadaProducto } from './producto/portada-producto';
import { PortadaDetalle } from './detalle/portada-detalle';

/** Entrada al sistema: presenta el producto y lleva a la pantalla de inicio de sesion. */
@Component({
  selector: 'app-portada',
  standalone: true,
  imports: [MatButtonModule, Marca, PortadaAcceso, PortadaHeroe, PortadaProducto, PortadaDetalle],
  templateUrl: './portada.html',
  styleUrl: './portada.scss',
  host: { '(window:hashchange)': 'seguirDireccion()' }
})
export class Portada implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);

  readonly secciones = SECCIONES;
  readonly perfiles = PERFILES;
  readonly ver = verSeccion;
  readonly irAlAcceso = irAlAcceso;

  /** Una sesion vencida va directo al formulario, sin pasar por la presentacion. */
  readonly acceso = signal(location.hash === '#acceso' || this.auth.sesionVencida());

  ngOnInit(): void {
    if (this.acceso()) history.replaceState(null, '', '#acceso');
    window.scrollTo(0, 0);
  }

  /** Al entrar, la aplicacion empieza arriba y con la direccion limpia. */
  ngOnDestroy(): void {
    history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0);
  }

  seguirDireccion(): void {
    this.acceso.set(location.hash === '#acceso');
    window.scrollTo(0, 0);
  }

  volver(): void {
    history.pushState(null, '', location.pathname + location.search);
    this.seguirDireccion();
  }
}
