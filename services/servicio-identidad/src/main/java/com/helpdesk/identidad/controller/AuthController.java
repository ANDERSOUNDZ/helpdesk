package com.helpdesk.identidad.controller;

import com.helpdesk.identidad.dto.LoginRequest;
import com.helpdesk.identidad.dto.LoginResponse;
import com.helpdesk.identidad.service.AuthService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/auth/login")
    public LoginResponse login(@RequestBody LoginRequest pedido) {
        return authService.login(pedido);
    }

    /** Responde 204 mientras el token sirva; el gateway lo consulta para cortar sesiones dadas de baja. */
    @GetMapping("/auth/vigente")
    public ResponseEntity<Void> vigente() {
        return ResponseEntity.noContent().build();
    }
}
