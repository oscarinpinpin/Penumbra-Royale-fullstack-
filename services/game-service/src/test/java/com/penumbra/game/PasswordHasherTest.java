package com.penumbra.game;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.penumbra.game.service.PasswordHasher;
import org.junit.jupiter.api.Test;

/** Prueba unitaria del hashing de contraseñas (PBKDF2). */
class PasswordHasherTest {

    private final PasswordHasher hasher = new PasswordHasher();

    @Test
    void hashVerificaCorrectamente() {
        String salt = hasher.newSalt();
        String hash = hasher.hash("secreto", salt);
        assertTrue(hasher.matches("secreto", salt, hash));
        assertFalse(hasher.matches("incorrecta", salt, hash));
    }

    @Test
    void distintaSalDistintoHash() {
        assertNotEquals(hasher.hash("a", hasher.newSalt()), hasher.hash("a", hasher.newSalt()));
    }
}
