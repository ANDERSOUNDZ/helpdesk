import { SesionUsuario } from '../auth/auth.service';
import { Ticket } from '../models/helpdesk.model';

/** A quien se avisa cuando alguien escribe una nota: la otra parte del ticket. */
export function destinatarioDe(ticket: Ticket | undefined, autorId: number): number | null {
  if (!ticket) return null;
  if (ticket.solicitanteId === autorId) return ticket.tecnicoId ?? null;
  return ticket.solicitanteId;
}

/** El tecnico solo escribe en los tickets que tiene o que nadie ha tomado. */
export function puedeEscribirEn(ticket: Ticket, usuario: SesionUsuario | null): boolean {
  return usuario?.rol !== 'TECNICO' || !ticket.tecnicoId || ticket.tecnicoId === usuario.id;
}

/** Texto para buscar: se acepta el numero con o sin "#". */
export function textoBuscado(valor: string): string {
  return valor.trim().toLowerCase().replace(/^#(?=\d)/, '');
}
