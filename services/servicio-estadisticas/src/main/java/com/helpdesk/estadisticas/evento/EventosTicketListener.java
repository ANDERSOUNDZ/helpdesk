package com.helpdesk.estadisticas.evento;

import com.helpdesk.estadisticas.config.EventosRabbitConfig;
import com.helpdesk.estadisticas.model.TicketEstadoCambiado;
import com.helpdesk.estadisticas.service.EstadisticasService;

import java.util.Map;

import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import tools.jackson.databind.json.JsonMapper;

/** Mantiene los contadores al dia con los eventos de servicio-tickets, leidos con las clases propias. */
@Component
@ConditionalOnProperty(name = "eventos.consumidor", havingValue = "rabbit")
public class EventosTicketListener {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final EstadisticasService estadisticas;

    public EventosTicketListener(EstadisticasService estadisticas) {
        this.estadisticas = estadisticas;
    }

    @RabbitListener(queues = EventosRabbitConfig.COLA)
    public void recibir(Message mensaje) {
        procesar(mensaje.getMessageProperties().getReceivedRoutingKey(),
                JSON.readValue(mensaje.getBody(), Map.class));
    }

    void procesar(String clave, Map<?, ?> evento) {
        switch (clave) {
            case "ticket.creado" -> cambiar(null, evento.get("estado"));
            case "ticket.estado-cambiado" -> cambiar(evento.get("estadoAnterior"), evento.get("estadoNuevo"));
            case "ticket.eliminado" -> cambiar(evento.get("estado"), null);
            default -> { }
        }
    }

    private void cambiar(Object anterior, Object nuevo) {
        estadisticas.alCambiarEstado(new TicketEstadoCambiado(
                anterior == null ? null : anterior.toString(),
                nuevo == null ? null : nuevo.toString()));
    }
}
