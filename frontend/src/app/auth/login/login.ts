import { Component, inject, signal } from '@angular/core';
import { FormsModule, FormControl } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../auth.service';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatProgressSpinnerModule],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {
  readonly auth = inject(AuthService);

  usuario = '';
  clave = '';
  // Signals: la vista se actualiza sola al terminar la peticion (la app no depende de zone.js).
  readonly error = signal('');
  readonly enviando = signal(false);
  readonly verClave = signal(false);

  /** Los campos se marcan en rojo al intentar entrar con algo vacio, no solo por pasar por ellos. */
  private marcarVacios = false;
  readonly alEnviar: ErrorStateMatcher = {
    isErrorState: (control: FormControl | null) => this.marcarVacios && !!control?.invalid
  };

  /** Al corregir, se quita el mensaje del intento anterior. */
  alEscribir(): void {
    if (this.error()) this.error.set('');
  }

  ingresar(): void {
    if (this.enviando()) return;
    // Cada campo vacio muestra su propio mensaje.
    this.marcarVacios = !this.usuario.trim() || !this.clave;
    if (this.marcarVacios) {
      this.error.set('');
      return;
    }
    this.auth.sesionVencida.set(false);
    this.enviando.set(true);
    this.error.set('');
    this.auth.login(this.usuario.trim(), this.clave).subscribe({
      next: () => {
        this.enviando.set(false);
        this.clave = '';
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        // La clave rechazada no se queda escrita: si no, al cambiar de usuario se envia la anterior.
        if (e.status === 401) this.clave = '';
        this.error.set(this.mensajeDe(e));
      }
    });
  }

  private mensajeDe(e: HttpErrorResponse): string {
    switch (e.status) {
      case 401:
        return 'Usuario o clave incorrectos';
      case 400:
        return 'Escribe el usuario y la clave';
      case 503:
        return 'El servidor aún no tiene configurada la autenticación';
      case 0:
        return 'No se pudo conectar con el servidor';
      default:
        return 'No se pudo iniciar sesión';
    }
  }
}
