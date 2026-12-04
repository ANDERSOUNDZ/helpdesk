package com.helpdesk.comunicacion.evento;

import com.helpdesk.comunicacion.model.TicketEstadoCambiado;
import com.helpdesk.comunicacion.service.ComunicacionService;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class EventosTicketListenerTest {

    private final ComunicacionService servicio = mock(ComunicacionService.class);
    private final EventosTicketListener listener = new EventosTicketListener(servicio);

    @Test
    void elTicketCreadoAvisaAlSolicitante() {
        MessageProperties propiedades = new MessageProperties();
        propiedades.setReceivedRoutingKey("ticket.creado");
        String json = "{\"ticketId\":4,\"titulo\":\"Wifi\",\"solicitanteId\":3,\"fecha\":\"2026-12-03T10:00:00Z\"}";

        listener.recibir(new Message(json.getBytes(StandardCharsets.UTF_8), propiedades));

        verify(servicio).avisarSobreTicket(3L, 4L, "Tu ticket #4 fue registrado: Wifi");
    }

    @Test
    void laAsignacionAvisaAlTecnico() {
        listener.procesar("ticket.asignado", Map.of("ticketId", 4, "titulo", "Wifi", "tecnicoId", 9));

        verify(servicio).avisarSobreTicket(9L, 4L, "Te asignaron el ticket #4: Wifi");
    }

    @Test
    void elCambioDeEstadoUsaElNombreLegible() {
        listener.procesar("ticket.estado-cambiado",
                Map.of("ticketId", 4, "estadoNuevo", "EN_PROGRESO", "solicitanteId", 3));

        verify(servicio).alCambiarEstado(new TicketEstadoCambiado(4L, "En progreso", 3L));
    }

    @Test
    void elPlazoVencidoAvisaAlSolicitanteYAlTecnico() {
        listener.procesar("ticket.sla-vencido",
                Map.of("ticketId", 4, "titulo", "Wifi", "solicitanteId", 3, "tecnicoId", 9));

        verify(servicio).avisarSobreTicket(3L, 4L, "El ticket #4 superó su plazo: Wifi");
        verify(servicio).avisarSobreTicket(9L, 4L, "El ticket #4 superó su plazo: Wifi");
    }

    @Test
    void unaClaveDesconocidaSeIgnora() {
        listener.procesar("ticket.otro", Map.of("ticketId", 4));

        verifyNoInteractions(servicio);
    }
}
