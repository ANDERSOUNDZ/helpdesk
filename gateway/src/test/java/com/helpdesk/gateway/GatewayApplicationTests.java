package com.helpdesk.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.route.Route;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "eureka.client.enabled=false")
class GatewayApplicationTests {

    @Autowired
    private RouteLocator rutas;

    @Value("${local.server.port}")
    private int puerto;

    private WebTestClient cliente() {
        return WebTestClient.bindToServer().baseUrl("http://localhost:" + puerto).build();
    }

    @Test
    void cadaRutaApuntaASuServicioPorNombre() {
        Map<String, String> destinos = rutas.getRoutes().collectList().block().stream()
                .collect(Collectors.toMap(Route::getId, r -> r.getUri().toString()));

        assertThat(destinos).containsOnly(
                Map.entry("tickets", "lb://servicio-tickets"),
                Map.entry("identidad", "lb://servicio-identidad"),
                Map.entry("comunicacion", "lb://servicio-comunicacion"),
                Map.entry("estadisticas", "lb://servicio-estadisticas"));
    }

    @Test
    void permiteElOrigenDelFrontend() {
        for (String origen : List.of("http://localhost:4200", "https://demo.trycloudflare.com")) {
            cliente().options().uri("/api/tickets")
                    .header("Origin", origen)
                    .header("Access-Control-Request-Method", "PUT")
                    .exchange()
                    .expectStatus().isOk()
                    .expectHeader().valueEquals("Access-Control-Allow-Origin", origen);
        }
    }

    @Test
    void rechazaUnOrigenDesconocido() {
        cliente().options().uri("/api/tickets")
                .header("Origin", "http://otro-sitio.example")
                .header("Access-Control-Request-Method", "GET")
                .exchange()
                .expectStatus().isForbidden();
    }

    @Test
    void unaRutaFueraDeLaListaNoSeReenvia() {
        cliente().post().uri("/api/eventos/ticket-estado").exchange().expectStatus().isNotFound();
    }
}
