package com.helpdesk.comunicacion.config;

import java.util.Objects;
import java.util.Optional;

import com.helpdesk.comunicacion.dto.CrearComentarioRequest;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Quien lee y escribe que, segun el usuario del token:
 * <ul>
 *   <li>SOLICITANTE: solo la bitacora de sus tickets y sus propios avisos.</li>
 *   <li>TECNICO: lee toda la bitacora; escribe en sus tickets o en los que nadie tomo; solo sus avisos.</li>
 *   <li>ADMINISTRADOR: sin restricciones.</li>
 * </ul>
 * Las notas se firman siempre con el usuario del token. Con el login apagado (sin token) no se restringe nada.
 */
@Component
public class AccesoComunicacion {

    private record Actor(Long id, String nombre, String rol, String token) {
        boolean es(String otro) { return otro.equals(rol); }
    }

    private final ConsultaTickets tickets;

    public AccesoComunicacion(ConsultaTickets tickets) {
        this.tickets = tickets;
    }

    /** Antes de listar comentarios: un solicitante debe pedir un ticket suyo. */
    public void exigirLeerBitacora(Long ticketId) {
        actual().filter(a -> a.es("SOLICITANTE")).ifPresent(actor -> {
            if (ticketId == null) {
                throw prohibido("Indica el ticket: solo puedes ver la bitacora de tus tickets");
            }
            tickets.duenos(ticketId, actor.token());
        });
    }

    /** Comprueba que pueda escribir en el ticket y devuelve el pedido firmado con el usuario del token. */
    public CrearComentarioRequest firmar(CrearComentarioRequest pedido) {
        Optional<Actor> posible = actual();
        if (posible.isEmpty() || pedido == null || pedido.ticketId() == null) {
            return pedido;
        }
        Actor actor = posible.get();
        // Tambien para el administrador: no se escriben notas en un ticket que no existe.
        ConsultaTickets.Duenos duenos = tickets.duenos(pedido.ticketId(), actor.token());
        if (actor.es("TECNICO") && duenos.tecnicoId() != null && !Objects.equals(duenos.tecnicoId(), actor.id())) {
            throw prohibido("El ticket lo atiende otro técnico: solo puedes leer sus notas");
        }
        return new CrearComentarioRequest(pedido.ticketId(), actor.id(),
                actor.nombre() != null ? actor.nombre() : pedido.autorNombre(),
                pedido.ticketTitulo(), pedido.texto(), pedido.destinatarioId());
    }

    /** De quien son los avisos que se pueden consultar; solo el administrador ve los de otros. */
    public Long usuarioDeAvisos(Long pedido) {
        Optional<Actor> posible = actual();
        if (posible.isEmpty() || posible.get().es("ADMINISTRADOR")) {
            return pedido;
        }
        Long propio = posible.get().id();
        if (propio == null || (pedido != null && !pedido.equals(propio))) {
            throw prohibido("Solo puedes ver tus propios avisos");
        }
        return propio;
    }

    private Optional<Actor> actual() {
        Authentication autenticacion = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacion == null || !(autenticacion.getPrincipal() instanceof Jwt jwt)) {
            return Optional.empty();
        }
        Object uid = jwt.getClaim("uid");
        String rol = autenticacion.getAuthorities().stream()
                .map(a -> a.getAuthority())
                .filter(a -> a.startsWith("ROLE_"))
                .map(a -> a.substring("ROLE_".length()))
                .findFirst()
                .orElse("");
        return Optional.of(new Actor(uid instanceof Number n ? n.longValue() : null,
                jwt.getClaimAsString("nombre"), rol, jwt.getTokenValue()));
    }

    private static ResponseStatusException prohibido(String mensaje) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, mensaje);
    }
}
