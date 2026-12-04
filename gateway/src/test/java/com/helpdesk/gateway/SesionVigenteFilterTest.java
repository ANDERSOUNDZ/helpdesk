package com.helpdesk.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicBoolean;

import com.sun.net.httpserver.HttpServer;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;

import reactor.core.publisher.Mono;

class SesionVigenteFilterTest {

    private HttpServer identidad;
    private volatile int respuesta = 204;

    @BeforeEach
    void levantar() throws IOException {
        identidad = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        identidad.createContext("/auth/vigente", pedido -> {
            pedido.sendResponseHeaders(respuesta, -1);
            pedido.close();
        });
        identidad.start();
    }

    @AfterEach
    void apagar() {
        identidad.stop(0);
    }

    private SesionVigenteFilter filtro() {
        return new SesionVigenteFilter("http://127.0.0.1:" + identidad.getAddress().getPort());
    }

    private boolean pasa(SesionVigenteFilter filtro, MockServerWebExchange pedido) {
        AtomicBoolean siguio = new AtomicBoolean();
        filtro.filter(pedido, e -> Mono.fromRunnable(() -> siguio.set(true))).block();
        return siguio.get();
    }

    private MockServerWebExchange pedido() {
        return MockServerWebExchange.from(MockServerHttpRequest.get("/api/tickets").header("Authorization", "Bearer abc"));
    }

    @Test
    void unaSesionVigentePasa() {
        assertThat(pasa(filtro(), pedido())).isTrue();
    }

    @Test
    void unaSesionDadaDeBajaSeCortaConUn401() {
        respuesta = 401;
        MockServerWebExchange pedido = pedido();

        assertThat(pasa(filtro(), pedido)).isFalse();
        assertThat(pedido.getResponse().getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void siIdentidadNoContestaNoSeBloquea() {
        SesionVigenteFilter filtro = filtro();
        identidad.stop(0);

        assertThat(pasa(filtro, pedido())).isTrue();
    }
}
