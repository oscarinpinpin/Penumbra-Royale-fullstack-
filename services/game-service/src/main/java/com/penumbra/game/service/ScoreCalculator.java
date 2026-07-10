package com.penumbra.game.service;

/**
 * Patrón Strategy: fórmula de puntuación intercambiable. La puntuación se
 * calcula SIEMPRE en el servidor (no se confía en el cliente).
 */
public interface ScoreCalculator {
    int compute(String result, int crownsFor, int crownsAgainst,
                int sanity, int durationSec, int difficulty);
}
