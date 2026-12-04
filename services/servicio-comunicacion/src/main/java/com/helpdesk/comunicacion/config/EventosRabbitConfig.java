package com.helpdesk.comunicacion.config;

import java.util.ArrayList;
import java.util.List;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarable;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Declara la cola propia y la une al exchange en el que publica servicio-tickets. */
@Configuration
@ConditionalOnProperty(name = "eventos.consumidor", havingValue = "rabbit")
public class EventosRabbitConfig {

    public static final String COLA = "helpdesk.comunicacion";

    @Bean
    public Declarables colaDeEventos(@Value("${eventos.rabbit.exchange:helpdesk.eventos}") String nombre) {
        TopicExchange exchange = new TopicExchange(nombre, true, false);
        Queue cola = new Queue(COLA, true);
        List<Binding> uniones = List.of("ticket.creado", "ticket.asignado", "ticket.estado-cambiado", "ticket.sla-por-vencer", "ticket.sla-vencido").stream()
                .map(clave -> BindingBuilder.bind(cola).to(exchange).with(clave))
                .toList();
        List<Declarable> declaraciones = new ArrayList<>(uniones);
        declaraciones.add(exchange);
        declaraciones.add(cola);
        return new Declarables(declaraciones);
    }
}
