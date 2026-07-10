package com.penumbra.game.service;

import com.penumbra.game.domain.User;
import com.penumbra.game.dto.AuthResponse;
import com.penumbra.game.repository.UserRepository;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lógica de cuentas: registro, login, logout y resolución de sesión. */
@Service
public class AccountService {

    private final UserRepository users;
    private final PasswordHasher hasher;
    private final SessionStore sessions;

    public AccountService(UserRepository users, PasswordHasher hasher, SessionStore sessions) {
        this.users = users;
        this.hasher = hasher;
        this.sessions = sessions;
    }

    @Transactional
    public AuthResponse register(String rawUsername, String password) {
        String username = validateUsername(rawUsername);
        validatePassword(password);
        if (users.existsByUsernameIgnoreCase(username)) {
            throw ApiException.conflict("el usuario ya existe");
        }
        String salt = hasher.newSalt();
        String hash = hasher.hash(password, salt);
        User saved = users.save(new User(username, hash, salt));
        String token = sessions.issue(saved.getUsername());
        return new AuthResponse(token, saved.getUsername());
    }

    @Transactional(readOnly = true)
    public AuthResponse login(String rawUsername, String password) {
        String username = validateUsername(rawUsername);
        User user = users.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> ApiException.unauthorized("credenciales inválidas"));
        if (!hasher.matches(password, user.getSalt(), user.getPassHash())) {
            throw ApiException.unauthorized("credenciales inválidas");
        }
        String token = sessions.issue(user.getUsername());
        return new AuthResponse(token, user.getUsername());
    }

    public void logout(String token) {
        sessions.revoke(token);
    }

    public Optional<String> resolve(String token) {
        return sessions.resolve(token);
    }

    private String validateUsername(String raw) {
        String u = raw == null ? "" : raw.trim();
        if (u.length() < 3 || u.length() > 16 || !u.matches("[A-Za-z0-9_]+")) {
            throw ApiException.badRequest("usuario inválido (3-16, alfanumérico)");
        }
        return u;
    }

    private void validatePassword(String p) {
        if (p == null || p.length() < 4 || p.length() > 40) {
            throw ApiException.badRequest("contraseña inválida (4-40 caracteres)");
        }
    }
}
