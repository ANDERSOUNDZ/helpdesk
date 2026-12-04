package com.helpdesk.estadisticas.evento;

import com.helpdesk.estadisticas.model.TicketEstadoCambiado;
import com.helpdesk.estadisticas.service.EstadisticasService;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class EventosTicketListenerTest {

    private final EstadisticasService servicio = mock(EstadisticasService.class);
    private final EventosTicketListener listener = new EventosTicketListener(servicio);

    @Test
    void elTicketCreadoSumaUnoAlEstado() {
        MessageProperties propiedades = new MessageProperties();
        propiedades.setReceivedRoutingKey("ticket.creado");
        String json = "{\"ticketId\":4,\"estado\":\"ABIERTO\",\"fecha\":\"2026-12-03T10:00:00Z\"}";

        listener.recibir(new Message(json.getBytes(StandardCharsets.UTF_8), propiedades));

        verify(servicio).alCambiarEstado(new TicketEstadoCambiado(null, "ABIERTO"));
    }

    @Test
    void elCambioDeEstadoMueveElContador() {
        listener.procesar("ticket.estado-cambiado",
                Map.of("estadoAnterior", "ABIERTO", "estadoNuevo", "EN_PROGRESO"));

        verify(servicio).alCambiarEstado(new TicketEstadoCambiado("ABIERTO", "EN_PROGRESO"));
    }

    @Test
    void elTicketEliminadoSeDescuenta() {
        listener.procesar("ticket.eliminado", Map.of("estado", "RESUELTO"));

        verify(servicio).alCambiarEstado(new TicketEstadoCambiado("RESUELTO", null));
    }

    @Test
    void unaClaveDesconocidaSeIgnora() {
        listener.procesar("ticket.asignado", Map.of("ticketId", 4));

        verifyNoInteractions(servicio);
    }
}
