package com.helpdesk.tickets.evento;

import java.time.Instant;

/**
 * Evento que se publica cuando se borra un ticket.
 * Lo consume estadisticas para descontarlo del contador del estado en que estaba.
 */
public record TicketEliminadoEvent(
        Long ticketId,
        String estado,
        Long solicitanteId,
        Instant fecha) {
}
