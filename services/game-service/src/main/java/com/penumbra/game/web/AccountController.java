package com.penumbra.game.web;

import com.penumbra.game.dto.AuthResponse;
import com.penumbra.game.dto.RegisterRequest;
import com.penumbra.game.service.AccountService;
import com.penumbra.game.service.ApiException;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** API REST de cuentas: registro, login, logout y sesión. */
@RestController
public class AccountController {

    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody RegisterRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(accounts.register(req.username(), req.password()));
    }

    @PostMapping("/login")
    public AuthResponse login(@RequestBody RegisterRequest req) {
        return accounts.login(req.username(), req.password());
    }

    @PostMapping("/logout")
    public Map<String, Boolean> logout(@RequestBody(required = false) Map<String, String> body) {
        accounts.logout(body == null ? null : body.get("token"));
        return Map.of("ok", true);
    }

    @GetMapping("/me")
    public Map<String, String> me(@RequestParam(required = false) String token) {
        String username = accounts.resolve(token)
                .orElseThrow(() -> ApiException.unauthorized("no autenticado"));
        return Map.of("username", username);
    }
}
