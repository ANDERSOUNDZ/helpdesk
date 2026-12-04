package com.helpdesk.identidad.config;

import com.helpdesk.identidad.repository.UsuarioRepository;
import com.helpdesk.identidad.service.JwtService;

import java.nio.charset.StandardCharsets;

import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableWebSecurity
public class SeguridadConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain cadenaDeSeguridad(HttpSecurity http,
                                                 @Value("${app.auth.enabled:false}") boolean activa,
                                                 @Value("${app.jwt.secret:}") String secreto,
                                                 ObjectProvider<UsuarioRepository> usuarios) throws Exception {
        http.csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .sessionManagement(sesion -> sesion.sessionCreationPolicy(SessionCreationPolicy.STATELESS));

        if (!activa) {
            http.authorizeHttpRequests(reglas -> reglas.anyRequest().permitAll());
            return http.build();
        }

        if (secreto == null || secreto.getBytes(StandardCharsets.UTF_8).length < JwtService.LARGO_MINIMO_SECRETO) {
            throw new IllegalStateException("AUTH_ENABLED=true exige JWT_SECRET de al menos "
                    + JwtService.LARGO_MINIMO_SECRETO + " caracteres");
        }

        http.authorizeHttpRequests(reglas -> reglas
                        .requestMatchers(HttpMethod.POST, "/auth/login").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        // Sin esto un pedido mal formado sin token respondia 401 en vez de su error real.
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(HttpMethod.GET, "/usuarios", "/usuarios/*").authenticated()
                        .requestMatchers("/usuarios", "/usuarios/**").hasRole("ADMINISTRADOR")
                        .anyRequest().authenticated())
                .oauth2ResourceServer(recurso -> recurso.jwt(jwt -> jwt
                        .decoder(decodificador(secreto, usuarios.getIfAvailable()))
                        .jwtAuthenticationConverter(convertidor())));
        return http.build();
    }

    private JwtDecoder decodificador(String secreto, UsuarioRepository usuarios) {
        NimbusJwtDecoder decodificador = NimbusJwtDecoder
                .withSecretKey(new SecretKeySpec(secreto.getBytes(StandardCharsets.UTF_8), "HmacSHA256"))
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
        OAuth2TokenValidator<Jwt> basico = JwtValidators.createDefaultWithIssuer(JwtService.EMISOR);
        decodificador.setJwtValidator(usuarios == null
                ? basico
                : new DelegatingOAuth2TokenValidator<>(basico, new VigenciaUsuario(usuarios)));
        return decodificador;
    }

    private JwtAuthenticationConverter convertidor() {
        JwtGrantedAuthoritiesConverter autoridades = new JwtGrantedAuthoritiesConverter();
        autoridades.setAuthoritiesClaimName("roles");
        autoridades.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter convertidor = new JwtAuthenticationConverter();
        convertidor.setJwtGrantedAuthoritiesConverter(autoridades);
        return convertidor;
    }
}
