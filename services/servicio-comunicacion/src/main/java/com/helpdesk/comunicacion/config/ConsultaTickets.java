package com.helpdesk.comunicacion.config;

import java.time.Duration;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/** Pregunta a servicio-tickets de quien es un ticket, con el mismo token del usuario. */
@Component
public class ConsultaTickets {

    public record Duenos(Long solicitanteId, Long tecnicoId) {
    }

    private final RestClient cliente;

    public ConsultaTickets(@Value("${app.tickets.url:http://localhost:8080}") String url) {
        SimpleClientHttpRequestFactory fabrica = new SimpleClientHttpRequestFactory();
        fabrica.setConnectTimeout(Duration.ofSeconds(2));
        fabrica.setReadTimeout(Duration.ofSeconds(4));
        this.cliente = RestClient.builder().baseUrl(url).requestFactory(fabrica).build();
    }

    /** servicio-tickets responde 403 si un solicitante pide un ticket ajeno; si no contesta no se deja pasar (503). */
    public Duenos duenos(Long ticketId, String token) {
        try {
            Map<?, ?> ticket = cliente.get()
                    .uri("/tickets/{id}", ticketId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                    .retrieve()
                    .body(Map.class);
            if (ticket == null) {
                throw noDisponible();
            }
            return new Duenos(numero(ticket.get("solicitanteId")), numero(ticket.get("tecnicoId")));
        } catch (HttpClientErrorException.Forbidden e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes acceso a este ticket");
        } catch (HttpClientErrorException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe el ticket con id " + ticketId);
        } catch (RestClientException e) {
            throw noDisponible();
        }
    }

    private static Long numero(Object valor) {
        return valor instanceof Number n ? n.longValue() : null;
    }

    private static ResponseStatusException noDisponible() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "No se pudo comprobar el acceso al ticket: servicio-tickets no responde");
    }
}
