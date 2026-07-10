package com.penumbra.game.service;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Almacén de sesiones en memoria (token -> username). Patrón Singleton gestionado
 * por Spring. Para un despliegue real se sustituiría por JWT o un store externo.
 */
@Component
public class SessionStore {

    private final Map<String, String> sessions = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    public String issue(String username) {
        byte[] b = new byte[24];
        random.nextBytes(b);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
        sessions.put(token, username);
        return token;
    }

    public Optional<String> resolve(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        return Optional.ofNullable(sessions.get(token));
    }

    public void revoke(String token) {
        if (token != null) sessions.remove(token);
    }
}
