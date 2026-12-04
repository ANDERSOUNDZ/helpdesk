import { Component, Injectable, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';

export type TipoAviso = 'exito' | 'error' | 'info';

const TITULOS: Record<TipoAviso, string> = { exito: 'Operación completada', error: 'No se pudo completar', info: 'Información' };

@Component({
  selector: 'app-aviso-flotante',
  standalone: true,
  imports: [MatButtonModule],
  template: `
    <div class="cuerpo">
      <div>
        <strong>{{ titulo }}</strong>
        <span>{{ data.mensaje }}</span>
      </div>
      <button mat-flat-button type="button" (click)="ref.dismiss()">Cerrar</button>
    </div>
  `,
  styles: `
    .cuerpo { display: flex; align-items: center; gap: 20px; padding: 14px 10px 14px 20px; }
    .cuerpo > div { display: flex; flex-direction: column; gap: 3px; flex: 1 1 auto; min-width: 0; }
    strong { font-size: 0.875rem; font-weight: 600; }
    span { font-size: 0.8125rem; line-height: 1.45; opacity: 0.85; overflow-wrap: anywhere; }
    button { flex: 0 0 auto; --mat-button-filled-container-color: #fff; --mat-button-filled-label-text-color: #161616; --mat-button-filled-container-height: 32px; }
  `
})
export class AvisoFlotante {
  readonly data: { tipo: TipoAviso; mensaje: string } = inject(MAT_SNACK_BAR_DATA);
  readonly ref = inject(MatSnackBarRef<AvisoFlotante>);
  readonly titulo = TITULOS[this.data.tipo];
}

/** Notificaciones breves al usuario sobre el resultado de cada accion. */
@Injectable({ providedIn: 'root' })
export class Avisos {
  private readonly snackBar = inject(MatSnackBar);

  exito(mensaje: string): void { this.mostrar('exito', mensaje, 4000); }
  error(mensaje: string): void { this.mostrar('error', mensaje, 6000); }
  info(mensaje: string): void { this.mostrar('info', mensaje, 4000); }

  private mostrar(tipo: TipoAviso, mensaje: string, duration: number): void {
    this.snackBar.openFromComponent(AvisoFlotante, {
      data: { tipo, mensaje },
      duration,
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
      panelClass: ['aviso-flotante', 'aviso-' + tipo]
    });
  }
}
