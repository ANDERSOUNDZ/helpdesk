package com.helpdesk.identidad.config;

import com.helpdesk.identidad.model.Usuario;
import com.helpdesk.identidad.repository.UsuarioRepository;

import java.util.List;

import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Un token deja de servir apenas se elimina o desactiva al usuario, o se le cambia el rol,
 * sin esperar a que venza.
 */
public class VigenciaUsuario implements OAuth2TokenValidator<Jwt> {

    private final UsuarioRepository usuarios;

    public VigenciaUsuario(UsuarioRepository usuarios) {
        this.usuarios = usuarios;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt token) {
        Object uid = token.getClaim("uid");
        Usuario usuario = uid instanceof Number numero
                ? usuarios.findById(numero.longValue()).orElse(null)
                : null;
        List<String> roles = token.getClaimAsStringList("roles");
        if (usuario == null || !usuario.estaActivo()
                || roles == null || !roles.contains(usuario.getRol().name())) {
            return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "La sesion ya no es valida", null));
        }
        return OAuth2TokenValidatorResult.success();
    }
}
