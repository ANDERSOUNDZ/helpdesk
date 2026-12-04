package com.helpdesk.comunicacion.evento;

import com.helpdesk.comunicacion.config.EventosRabbitConfig;
import com.helpdesk.comunicacion.model.TicketEstadoCambiado;
import com.helpdesk.comunicacion.service.ComunicacionService;

import java.util.Map;

import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import tools.jackson.databind.json.JsonMapper;

/**
 * Convierte los eventos de servicio-tickets en avisos. Lee el JSON con sus propias clases: no comparte codigo
 * con tickets y los campos que no conoce se ignoran.
 */
@Component
@ConditionalOnProperty(name = "eventos.consumidor", havingValue = "rabbit")
public class EventosTicketListener {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final ComunicacionService comunicacion;

    public EventosTicketListener(ComunicacionService comunicacion) {
        this.comunicacion = comunicacion;
    }

    @RabbitListener(queues = EventosRabbitConfig.COLA)
    public void recibir(Message mensaje) {
        procesar(mensaje.getMessageProperties().getReceivedRoutingKey(),
                JSON.readValue(mensaje.getBody(), Map.class));
    }

    void procesar(String clave, Map<?, ?> evento) {
        Long ticketId = numero(evento.get("ticketId"));
        Long solicitanteId = numero(evento.get("solicitanteId"));
        Long tecnicoId = numero(evento.get("tecnicoId"));
        String titulo = texto(evento.get("titulo"));
        switch (clave) {
            case "ticket.creado" -> comunicacion.avisarSobreTicket(solicitanteId, ticketId,
                    "Tu ticket #" + ticketId + " fue registrado: " + titulo);
            case "ticket.asignado" -> comunicacion.avisarSobreTicket(tecnicoId, ticketId,
                    "Te asignaron el ticket #" + ticketId + ": " + titulo);
            case "ticket.estado-cambiado" -> comunicacion.alCambiarEstado(new TicketEstadoCambiado(
                    ticketId, nombreDeEstado(texto(evento.get("estadoNuevo"))), solicitanteId));
            case "ticket.sla-por-vencer" -> avisarSla(ticketId, solicitanteId, tecnicoId,
                    "El ticket #" + ticketId + " está por vencer: " + titulo);
            case "ticket.sla-vencido" -> avisarSla(ticketId, solicitanteId, tecnicoId,
                    "El ticket #" + ticketId + " superó su plazo: " + titulo);
            default -> { }
        }
    }

    private void avisarSla(Long ticketId, Long solicitanteId, Long tecnicoId, String mensaje) {
        comunicacion.avisarSobreTicket(solicitanteId, ticketId, mensaje);
        if (tecnicoId != null && !tecnicoId.equals(solicitanteId)) {
            comunicacion.avisarSobreTicket(tecnicoId, ticketId, mensaje);
        }
    }

    private static String nombreDeEstado(String estado) {
        return switch (estado) {
            case "ABIERTO" -> "Abierto";
            case "EN_PROGRESO" -> "En progreso";
            case "RESUELTO" -> "Resuelto";
            default -> estado;
        };
    }

    private static Long numero(Object valor) {
        return valor instanceof Number n ? n.longValue() : null;
    }

    private static String texto(Object valor) {
        return valor == null ? "" : valor.toString();
    }
}
