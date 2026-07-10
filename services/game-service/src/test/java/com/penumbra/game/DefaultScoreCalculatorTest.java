package com.penumbra.game;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.penumbra.game.service.DefaultScoreCalculator;
import com.penumbra.game.service.ScoreCalculator;
import org.junit.jupiter.api.Test;

/** Prueba unitaria de la estrategia de puntuación (sin Spring). */
class DefaultScoreCalculatorTest {

    private final ScoreCalculator calc = new DefaultScoreCalculator();

    @Test
    void victoriaConBonusDeRapidez() {
        // 1000 + 2*200 - 0 + 100*2 + 1*150 + (180-60) = 1870
        assertEquals(1870, calc.compute("win", 2, 0, 100, 60, 1));
    }

    @Test
    void victoriaSinBonusCuandoDuraElLimite() {
        // 1000 + 400 + 200 + 150 + 0 = 1750
        assertEquals(1750, calc.compute("win", 2, 0, 100, 180, 1));
    }

    @Test
    void derrotaFacil() {
        // 100 - 2*50 + 30*2 + 0 = 60
        assertEquals(60, calc.compute("lose", 0, 2, 30, 180, 0));
    }

    @Test
    void empateBase() {
        assertEquals(500, calc.compute("draw", 0, 0, 0, 180, 0));
    }
}
