package com.penumbra.game;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.penumbra.game.domain.Score;
import com.penumbra.game.dto.ScoreRequest;
import com.penumbra.game.service.ApiException;
import com.penumbra.game.service.DefaultScoreCalculator;
import com.penumbra.game.service.ScoreFactory;
import org.junit.jupiter.api.Test;

/** Prueba unitaria de la fábrica de partidas (clamps, validación, saneo). */
class ScoreFactoryTest {

    private final ScoreFactory factory = new ScoreFactory(new DefaultScoreCalculator());

    @Test
    void creaConClampsYCalculaPuntuacion() {
        ScoreRequest r = new ScoreRequest("Bob", 1, "win", 9, -3, 999, -5, "online", null);
        Score s = factory.create(r, "Bob");
        assertEquals(3, s.getCrownsFor());
        assertEquals(0, s.getCrownsAgainst());
        assertEquals(100, s.getSanity());
        assertEquals(0, s.getDurationSec());
        assertEquals("online", s.getMode());
        assertTrue(s.getScore() > 0);
    }

    @Test
    void rechazaDificultadInvalida() {
        ScoreRequest r = new ScoreRequest("Bob", 9, "win", 0, 0, 0, 0, "solo", null);
        assertThrows(ApiException.class, () -> factory.create(r, "Bob"));
    }

    @Test
    void rechazaResultadoInvalido() {
        ScoreRequest r = new ScoreRequest("Bob", 1, "xxx", 0, 0, 0, 0, "solo", null);
        assertThrows(ApiException.class, () -> factory.create(r, "Bob"));
    }

    @Test
    void saneaNombreDeJugador() {
        assertEquals("Anónimo", ScoreFactory.sanitizePlayer("   "));
        assertEquals("Bob", ScoreFactory.sanitizePlayer("  Bob  "));
    }
}
