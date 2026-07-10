package com.penumbra.game.service;

import org.springframework.stereotype.Component;

/**
 * Estrategia por defecto de puntuación (equivalente a la del monolito original).
 * Base por resultado + coronas + cordura + dificultad + bonus de victoria rápida.
 */
@Component
public class DefaultScoreCalculator implements ScoreCalculator {

    @Override
    public int compute(String result, int crownsFor, int crownsAgainst,
                       int sanity, int durationSec, int difficulty) {
        int score = 0;
        score += "win".equals(result) ? 1000 : "draw".equals(result) ? 500 : 100;
        score += crownsFor * 200;
        score -= crownsAgainst * 50;
        score += sanity * 2;
        score += difficulty * 150;
        if ("win".equals(result)) {
            score += Math.max(0, 180 - durationSec);
        }
        return Math.max(0, score);
    }
}
