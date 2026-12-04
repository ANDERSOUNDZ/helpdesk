package com.helpdesk.estadisticas.service;

import com.helpdesk.estadisticas.model.ContadorEstado;
import com.helpdesk.estadisticas.model.ResumenTickets;
import com.helpdesk.estadisticas.model.TicketEstadoCambiado;
import com.helpdesk.estadisticas.repository.ContadorEstadoRepository;

import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EstadisticasService {

    private static final Set<String> ESTADOS = Set.of("ABIERTO", "EN_PROGRESO", "RESUELTO");

    private final ContadorEstadoRepository contadores;

    public EstadisticasService(ContadorEstadoRepository contadores) {
        this.contadores = contadores;
    }

    public synchronized ResumenTickets obtenerResumen() {
        return new ResumenTickets(cantidad("ABIERTO"), cantidad("EN_PROGRESO"), cantidad("RESUELTO"));
    }

    public synchronized ResumenTickets alCambiarEstado(TicketEstadoCambiado evento) {
        sumar(evento.estadoAnterior(), -1);
        sumar(evento.estadoNuevo(), 1);
        return obtenerResumen();
    }

    public List<ContadorEstado> obtenerTodos() {
        return contadores.findAll();
    }

    public ContadorEstado obtenerPorEstado(String estado) {
        String estadoNorm = exigirEstado(estado);
        return contadores.findById(estadoNorm)
                .orElse(new ContadorEstado(estadoNorm, 0));
    }

    public synchronized ContadorEstado ajustarContador(String estado, int cantidad) {
        String estadoNorm = exigirEstado(estado);
        ContadorEstado contador = contadores.findById(estadoNorm).orElse(new ContadorEstado(estadoNorm, 0));
        contador.setCantidad(Math.max(0, cantidad));
        return contadores.save(contador);
    }

    public synchronized void resetear() {
        for (String estado : ESTADOS) {
            contadores.save(new ContadorEstado(estado, 0));
        }
    }

    /** Solo existen los estados del ticket: no se crean contadores inventados. */
    private String exigirEstado(String estado) {
        String normalizado = estado == null ? "" : estado.trim().toUpperCase(Locale.ROOT);
        if (!ESTADOS.contains(normalizado)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El estado debe ser ABIERTO, EN_PROGRESO o RESUELTO");
        }
        return normalizado;
    }

    private int cantidad(String estado) {
        return contadores.findById(estado).map(ContadorEstado::getCantidad).orElse(0);
    }

    private void sumar(String estado, int cambio) {
        if (estado == null || !ESTADOS.contains(estado)) {
            return;
        }
        ContadorEstado contador = contadores.findById(estado).orElse(new ContadorEstado(estado, 0));
        // Nunca negativo: si llega un cambio de estado cuyo origen no se conto (aviso previo perdido), se queda en 0.
        contador.setCantidad(Math.max(0, contador.getCantidad() + cambio));
        contadores.save(contador);
    }
}
