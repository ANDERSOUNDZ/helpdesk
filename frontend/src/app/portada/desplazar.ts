export function verSeccion(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** El acceso es una pantalla propia con direccion, para poder volver con el boton Atras. */
export function irAlAcceso(): void {
  location.hash = 'acceso';
}
