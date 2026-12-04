package com.helpdesk.tickets.config;

import java.time.Duration;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/**
 * Antes de asignar comprueba en servicio-identidad que el destinatario exista y sea tecnico o administrador.
 * Con el login apagado (sin token) no se comprueba, para poder levantar este servicio solo.
 */
@Component
public class ValidadorTecnico {

    private final RestClient cliente;

    public ValidadorTecnico(@Value("${app.identidad.url:http://localhost:8083}") String url) {
        SimpleClientHttpRequestFactory fabrica = new SimpleClientHttpRequestFactory();
        fabrica.setConnectTimeout(Duration.ofSeconds(2));
        fabrica.setReadTimeout(Duration.ofSeconds(4));
        this.cliente = RestClient.builder().baseUrl(url).requestFactory(fabrica).build();
    }

    public void exigirTecnico(Long usuarioId) {
        Authentication autenticacion = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacion == null || !(autenticacion.getPrincipal() instanceof Jwt jwt)) {
            return;
        }
        Map<?, ?> usuario;
        try {
            usuario = cliente.get()
                    .uri("/usuarios/{id}", usuarioId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt.getTokenValue())
                    .retrieve()
                    .body(Map.class);
        } catch (HttpClientErrorException.NotFound e) {
            throw invalido("No existe el usuario con id " + usuarioId);
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "No se pudo comprobar el técnico: servicio-identidad no responde");
        }
        Object rol = usuario == null ? null : usuario.get("rol");
        if (!"TECNICO".equals(rol) && !"ADMINISTRADOR".equals(rol)) {
            throw invalido("Solo se puede asignar a un técnico o a un administrador");
        }
    }

    private static ResponseStatusException invalido(String mensaje) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensaje);
    }
}
