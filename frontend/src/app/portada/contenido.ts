/** Textos y datos de la portada. Solo se anuncia lo que el sistema realmente hace. */

/** Plazos que aplica servicio-tickets segun la prioridad. */
export const PLAZOS = [
  {
    prioridad: 'Prioridad alta', horas: 8,
    texto: 'Fallas que detienen el trabajo. El caso debe quedar resuelto dentro de la jornada.',
    imagen: 'media/foto-4603.jpg', alt: 'Dos personas de soporte atendiendo con auriculares'
  },
  {
    prioridad: 'Prioridad media', horas: 24,
    texto: 'Problemas que dificultan una tarea, con un día de plazo para resolverlos.',
    imagen: 'media/foto-23064.jpg', alt: 'Equipo de soporte trabajando en sus computadores'
  },
  {
    prioridad: 'Prioridad baja', horas: 72,
    texto: 'Mejoras y solicitudes que pueden programarse dentro de tres días.',
    imagen: 'media/foto-42664.jpg', alt: 'Persona revisando reportes junto a su computador'
  }
];

export const ETAPAS = [
  {
    titulo: 'Reporte', texto: 'La persona afectada registra la falla con su área, categoría y prioridad.',
    imagen: 'media/foto-42664.jpg', video: 'media/video-42664.mp4', alt: 'Persona registrando una solicitud'
  },
  {
    titulo: 'Atención', texto: 'Un técnico toma el caso, deja sus notas en la bitácora y lo finaliza.',
    imagen: 'media/foto-4603.jpg', video: undefined, alt: 'Personal de soporte atendiendo un caso'
  },
  {
    titulo: 'Medición', texto: 'La administración revisa lo pendiente, el cumplimiento de plazos y la carga del equipo.',
    imagen: 'media/foto-23064.jpg', video: undefined, alt: 'Equipo de trabajo frente a sus computadores'
  }
];

export const PERFILES = [
  {
    nombre: 'Solicitante', titulo: 'Reporta y da seguimiento',
    texto: 'Registra la falla, consulta en qué estado está su caso y recibe avisos de cada cambio.',
    imagen: 'portada/perfil-solicitante.webp', alt: 'Formulario para registrar un incidente'
  },
  {
    nombre: 'Técnico de soporte', titulo: 'Atiende una cola ordenada',
    texto: 'Toma los casos sin asignar, documenta su trabajo y finaliza los que tiene a cargo.',
    imagen: 'portada/perfil-tecnico.webp', alt: 'Cola de casos con prioridad y estado'
  },
  {
    nombre: 'Administrador de mesa', titulo: 'Dirige con indicadores',
    texto: 'Asigna responsables, gestiona usuarios y categorías y exporta los reportes.',
    imagen: 'portada/perfil-administrador.webp', alt: 'Indicadores de casos y plazos'
  }
];

export const GARANTIAS = [
  { titulo: 'Acceso por roles', texto: 'Cada perfil ve y modifica solamente lo que le corresponde.' },
  { titulo: 'Trazabilidad', texto: 'Las notas de cada caso quedan registradas con autor y fecha.' },
  { titulo: 'Plazos vigilados', texto: 'El sistema revisa los vencimientos y avisa al equipo y a quien reportó.' },
  { titulo: 'Datos exportables', texto: 'Los reportes se filtran y se descargan en formato CSV.' }
];

/** Secciones enlazadas desde la barra y el pie. */
export const SECCIONES = [
  { id: 'producto', nombre: 'Producto' },
  { id: 'plazos', nombre: 'Plazos' },
  { id: 'perfiles', nombre: 'Perfiles' },
  { id: 'plataforma', nombre: 'Plataforma' }
];
