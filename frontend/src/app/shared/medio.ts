import { Component, ElementRef, OnDestroy, effect, input, viewChild } from '@angular/core';

/**
 * Foto o video decorativo. El video va sin sonido, solo se reproduce mientras se ve en pantalla
 * y se queda en la foto de portada si el sistema pide reducir el movimiento.
 */
@Component({
  selector: 'app-medio',
  standalone: true,
  template: `
    @if (video(); as origen) {
      <video #clip [src]="origen" [poster]="imagen()" [muted]="true" loop playsinline preload="metadata"
             aria-hidden="true" disablepictureinpicture></video>
    } @else {
      <img [src]="imagen()" [alt]="alt()" loading="lazy">
    }
  `,
  styles: `
    :host { display: block; overflow: hidden; border-radius: 10px; }
    video, img { display: block; width: 100%; height: 100%; object-fit: cover; }
  `
})
export class Medio implements OnDestroy {
  readonly imagen = input.required<string>();
  readonly video = input<string>();
  readonly alt = input('');

  private readonly clip = viewChild<ElementRef<HTMLVideoElement>>('clip');
  private observador?: IntersectionObserver;

  constructor() {
    effect(() => {
      const clip = this.clip()?.nativeElement;
      this.observador?.disconnect();
      if (!clip || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      clip.muted = true;
      this.observador = new IntersectionObserver(([entrada]) => {
        if (entrada.isIntersecting) clip.play().catch(() => { /* el navegador puede bloquearlo: queda la foto */ });
        else clip.pause();
      });
      this.observador.observe(clip);
    });
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }
}
