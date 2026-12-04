package com.helpdesk.gateway;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ServerWebExchange;

import reactor.core.publisher.Mono;

/**
 * Antes de reenviar un pedido con token pregunta a identidad si la sesion sigue vigente, para que un usuario
 * eliminado o desactivado quede fuera de todos los servicios en segundos. La respuesta se recuerda un momento.
 * Si identidad no contesta se deja pasar: cada servicio sigue validando el token por su cuenta.
 */
@Component
public class SesionVigenteFilter implements GlobalFilter, Ordered {

    private static final Duration RECUERDO = Duration.ofSeconds(10);
    private static final Duration ESPERA = Duration.ofSeconds(2);

    private final WebClient identidad;
    private final Map<String, Instant> vigentes = new ConcurrentHashMap<>();

    public SesionVigenteFilter(@Value("${app.identidad.url:}") String url) {
        this.identidad = url.isBlank() ? null : WebClient.builder().baseUrl(url).build();
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String autorizacion = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (identidad == null || autorizacion == null || !autorizacion.startsWith("Bearer ")
                || exchange.getRequest().getPath().value().endsWith("/auth/login")) {
            return chain.filter(exchange);
        }
        Instant hasta = vigentes.get(autorizacion);
        if (hasta != null && hasta.isAfter(Instant.now())) {
            return chain.filter(exchange);
        }
        return identidad.get()
                .uri("/auth/vigente")
                .header(HttpHeaders.AUTHORIZATION, autorizacion)
                .exchangeToMono(respuesta -> respuesta.releaseBody().thenReturn(respuesta.statusCode().value()))
                .timeout(ESPERA)
                .onErrorReturn(0)
                .flatMap(estado -> {
                    if (estado == HttpStatus.UNAUTHORIZED.value()) {
                        vigentes.remove(autorizacion);
                        exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                        return exchange.getResponse().setComplete();
                    }
                    if (estado >= 200 && estado < 300) {
                        recordar(autorizacion);
                    }
                    return chain.filter(exchange);
                });
    }

    private void recordar(String autorizacion) {
        Instant ahora = Instant.now();
        if (vigentes.size() > 500) {
            vigentes.values().removeIf(hasta -> hasta.isBefore(ahora));
        }
        vigentes.put(autorizacion, ahora.plus(RECUERDO));
    }

    @Override
    public int getOrder() {
        return -1;
    }
}
