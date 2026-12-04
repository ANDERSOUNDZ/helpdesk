package com.helpdesk.comunicacion.config;

import com.helpdesk.comunicacion.controller.ComunicacionController;
import com.helpdesk.comunicacion.dto.CrearComentarioRequest;
import com.helpdesk.comunicacion.service.ComunicacionService;
import com.nimbusds.jose.jwk.source.ImmutableSecret;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;

import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ComunicacionController.class)
@Import({SeguridadConfig.class, AccesoComunicacion.class})
@TestPropertySource(properties = {
        "app.auth.enabled=true",
        "app.jwt.secret=una-clave-de-prueba-de-al-menos-32-caracteres"
})
class SeguridadConfigTest {

    private static final String SECRETO = "una-clave-de-prueba-de-al-menos-32-caracteres";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ComunicacionService comunicacionService;

    @MockitoBean
    private ConsultaTickets consultaTickets;

    private RequestPostProcessor usuario(String rol, long uid) {
        return jwt().jwt(j -> j.claim("uid", uid).claim("nombre", "Usuario " + uid))
                .authorities(new SimpleGrantedAuthority("ROLE_" + rol));
    }

    private RequestPostProcessor como(String rol) {
        return jwt().authorities(new SimpleGrantedAuthority("ROLE_" + rol));
    }

    private String token(String rol, String secreto, String emisor, long segundosDeVida) {
        Instant ahora = Instant.now();
        JwtClaimsSet datos = JwtClaimsSet.builder()
                .issuer(emisor)
                .subject("ana")
                .issuedAt(ahora.minusSeconds(7200))
                .expiresAt(ahora.plusSeconds(segundosDeVida))
                .claim("uid", 1L)
                .claim("roles", List.of(rol))
                .build();
        return new NimbusJwtEncoder(new ImmutableSecret<>(
                new SecretKeySpec(secreto.getBytes(StandardCharsets.UTF_8), "HmacSHA256")))
                .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), datos))
                .getTokenValue();
    }

    @Test
    void sinTokenNadaEsAccesibleSalvoLaSalud() throws Exception {
        mvc.perform(get("/comentarios")).andExpect(status().isUnauthorized());
        mvc.perform(get("/notificaciones")).andExpect(status().isUnauthorized());
        int salud = mvc.perform(get("/actuator/health")).andReturn().getResponse().getStatus();
        org.junit.jupiter.api.Assertions.assertNotEquals(401, salud);
    }

    @Test
    void tecnicoYAdministradorLeenTodaLaBitacora() throws Exception {
        for (String rol : List.of("TECNICO", "ADMINISTRADOR")) {
            mvc.perform(get("/comentarios").with(usuario(rol, 1))).andExpect(status().isOk());
            mvc.perform(get("/notificaciones").with(usuario(rol, 1))).andExpect(status().isOk());
        }
    }

    @Test
    void elSolicitanteSoloLeeLaBitacoraDeSusTickets() throws Exception {
        when(consultaTickets.duenos(eq(7L), any())).thenReturn(new ConsultaTickets.Duenos(1L, null));
        when(consultaTickets.duenos(eq(8L), any()))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "ajeno"));

        mvc.perform(get("/comentarios").with(usuario("SOLICITANTE", 1))).andExpect(status().isForbidden());
        mvc.perform(get("/comentarios?ticketId=7").with(usuario("SOLICITANTE", 1))).andExpect(status().isOk());
        mvc.perform(get("/comentarios?ticketId=8").with(usuario("SOLICITANTE", 1))).andExpect(status().isForbidden());
    }

    @Test
    void losAvisosDeOtroUsuarioSoloLosVeElAdministrador() throws Exception {
        mvc.perform(get("/notificaciones?usuarioId=2").with(usuario("SOLICITANTE", 1))).andExpect(status().isForbidden());
        mvc.perform(get("/notificaciones/contador?usuarioId=2").with(usuario("TECNICO", 1))).andExpect(status().isForbidden());
        mvc.perform(put("/notificaciones/leidas?usuarioId=2").with(usuario("TECNICO", 1))).andExpect(status().isForbidden());
        mvc.perform(get("/notificaciones?usuarioId=2").with(usuario("ADMINISTRADOR", 1))).andExpect(status().isOk());
    }

    @Test
    void laNotaSeFirmaConElUsuarioDelTokenYElTecnicoAjenoNoEscribe() throws Exception {
        when(consultaTickets.duenos(eq(7L), any())).thenReturn(new ConsultaTickets.Duenos(1L, 5L));
        String nota = "{\"ticketId\":7,\"autorId\":99,\"autorNombre\":\"Otro\",\"texto\":\"hola\"}";

        mvc.perform(post("/comentarios").contentType(MediaType.APPLICATION_JSON).content(nota)
                .with(usuario("SOLICITANTE", 1))).andExpect(status().isCreated());
        verify(comunicacionService).crearComentario(
                new CrearComentarioRequest(7L, 1L, "Usuario 1", null, "hola", null));
        mvc.perform(post("/comentarios").contentType(MediaType.APPLICATION_JSON).content(nota)
                .with(usuario("TECNICO", 6))).andExpect(status().isForbidden());
    }

    @Test
    void soloElAdministradorPuedeEliminarComentarios() throws Exception {
        for (String rol : List.of("SOLICITANTE", "TECNICO")) {
            mvc.perform(delete("/comentarios/1").with(como(rol))).andExpect(status().isForbidden());
        }
        mvc.perform(delete("/comentarios/1").with(como("ADMINISTRADOR"))).andExpect(status().isNoContent());
    }

    @Test
    void unTokenRealFirmadoConLaClaveEsAceptadoYRespetaElRol() throws Exception {
        String solicitante = token("TECNICO", SECRETO, "helpdesk-identidad", 3600);
        String admin = token("ADMINISTRADOR", SECRETO, "helpdesk-identidad", 3600);

        mvc.perform(get("/comentarios").header("Authorization", "Bearer " + solicitante)).andExpect(status().isOk());
        mvc.perform(delete("/comentarios/1").header("Authorization", "Bearer " + solicitante))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/comentarios/1").header("Authorization", "Bearer " + admin))
                .andExpect(status().isNoContent());
    }

    @Test
    void seRechazanTokensConOtraClaveVencidosDeOtroEmisorOMalFormados() throws Exception {
        String otraClave = token("ADMINISTRADOR", "otra-clave-distinta-de-al-menos-32-caracteres!", "helpdesk-identidad", 3600);
        String vencido = token("ADMINISTRADOR", SECRETO, "helpdesk-identidad", -3600);
        String otroEmisor = token("ADMINISTRADOR", SECRETO, "otro-emisor", 3600);

        for (String malo : List.of(otraClave, vencido, otroEmisor, "basura")) {
            mvc.perform(get("/comentarios").header("Authorization", "Bearer " + malo)).andExpect(status().isUnauthorized());
        }
    }
}
