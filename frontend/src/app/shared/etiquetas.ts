/** Textos para mostrar los codigos que envia el servidor. */
export function etiquetaEstado(estado?: string | null): string {
  switch (estado) {
    case 'ABIERTO': return 'Abierto';
    case 'EN_PROGRESO': return 'En progreso';
    case 'RESUELTO': return 'Resuelto';
    default: return estado ?? '—';
  }
}

export function etiquetaPrioridad(prioridad?: string | null): string {
  switch (prioridad) {
    case 'ALTA': return 'Alta';
    case 'MEDIA': return 'Media';
    case 'BAJA': return 'Baja';
    default: return prioridad ?? '—';
  }
}

export function etiquetaRol(rol?: string | null): string {
  switch (rol) {
    case 'SOLICITANTE': return 'Solicitante';
    case 'TECNICO': return 'Técnico de Soporte';
    case 'ADMINISTRADOR': return 'Administrador de Mesa';
    default: return rol ?? '—';
  }
}

export interface PartesDescripcion {
  solicitante: string;
  departamento: string;
  detalle: string;
}

/** La descripcion del ticket guarda "Solicitante: Nombre [Depto]. Detalle: ..."; los textos libres quedan como detalle. */
/** Inversa de partesDescripcion: vuelve a armar el texto que guarda servicio-tickets. */
export function componerDescripcion({ solicitante, departamento, detalle }: PartesDescripcion): string {
  if (!solicitante) return detalle;
  const quien = departamento ? `${solicitante} [${departamento}]` : solicitante;
  return detalle ? `Solicitante: ${quien}. Detalle: ${detalle}` : `Solicitante: ${quien}.`;
}

export function partesDescripcion(descripcion?: string | null): PartesDescripcion {
  const texto = (descripcion ?? '').trim();
  const partes = /^Solicitante:\s*(.*?)(?:\s*\[([^\]]*)\])?\s*(?:\.\s*Detalle:\s*([\s\S]*)|\.?)$/.exec(texto);
  if (!partes) {
    return { solicitante: '', departamento: '', detalle: texto };
  }
  return { solicitante: partes[1] ?? '', departamento: partes[2] ?? '', detalle: partes[3] ?? '' };
}
