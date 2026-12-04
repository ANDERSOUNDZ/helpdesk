package com.helpdesk.identidad.config;

import com.helpdesk.identidad.model.Rol;
import com.helpdesk.identidad.model.Usuario;
import com.helpdesk.identidad.repository.UsuarioRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class VigenciaUsuarioTest {

    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final VigenciaUsuario vigencia = new VigenciaUsuario(usuarios);

    private final Jwt token = Jwt.withTokenValue("t").header("alg", "HS256")
            .claim("uid", 4L).claim("roles", List.of("TECNICO"))
            .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(60)).build();

    private Usuario tecnico() {
        Usuario u = new Usuario();
        u.setId(4L);
        u.setRol(Rol.TECNICO);
        u.setActivo(true);
        return u;
    }

    @Test
    void elUsuarioActivoConElMismoRolSigueDentro() {
        when(usuarios.findById(4L)).thenReturn(Optional.of(tecnico()));

        assertFalse(vigencia.validate(token).hasErrors());
    }

    @Test
    void elUsuarioEliminadoQuedaFuera() {
        when(usuarios.findById(4L)).thenReturn(Optional.empty());

        assertTrue(vigencia.validate(token).hasErrors());
    }

    @Test
    void elUsuarioDesactivadoQuedaFuera() {
        Usuario u = tecnico();
        u.setActivo(false);
        when(usuarios.findById(4L)).thenReturn(Optional.of(u));

        assertTrue(vigencia.validate(token).hasErrors());
    }

    @Test
    void siCambiaElRolHayQueVolverAEntrar() {
        Usuario u = tecnico();
        u.setRol(Rol.SOLICITANTE);
        when(usuarios.findById(4L)).thenReturn(Optional.of(u));

        assertTrue(vigencia.validate(token).hasErrors());
    }
}
