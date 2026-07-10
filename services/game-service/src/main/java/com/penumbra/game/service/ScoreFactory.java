package com.penumbra.game.service;

import com.penumbra.game.domain.Score;
import com.penumbra.game.dto.ScoreRequest;
import java.time.Instant;
import org.springframework.stereotype.Component;

/**
 * Patrón Factory: construye una entidad Score saneada y validada a partir del
 * DTO de entrada, calculando la puntuación con la estrategia inyectada.
 */
@Component
public class ScoreFactory {

    private final ScoreCalculator calculator;

    public ScoreFactory(ScoreCalculator calculator) {
        this.calculator = calculator;
    }

    public Score create(ScoreRequest req, String verifiedPlayer) {
        int difficulty = req.difficulty() == null ? -1 : req.difficulty();
        if (difficulty < 0 || difficulty > 2) {
            throw ApiException.badRequest("dificultad inválida");
        }
        String result = req.result();
        if (!("win".equals(result) || "lose".equals(result) || "draw".equals(result))) {
            throw ApiException.badRequest("resultado inválido");
        }

        int crownsFor = clamp(req.crownsFor(), 0, 3);
        int crownsAgainst = clamp(req.crownsAgainst(), 0, 3);
        int sanity = clamp(req.sanity(), 0, 100);
        int durationSec = clamp(req.durationSec(), 0, 600);
        String mode = "online".equals(req.mode()) ? "online" : "solo";

        Score s = new Score();
        s.setPlayer(verifiedPlayer);
        s.setDifficulty(difficulty);
        s.setResult(result);
        s.setCrownsFor(crownsFor);
        s.setCrownsAgainst(crownsAgainst);
        s.setSanity(sanity);
        s.setDurationSec(durationSec);
        s.setMode(mode);
        s.setScore(calculator.compute(result, crownsFor, crownsAgainst, sanity, durationSec, difficulty));
        s.setCreatedAt(Instant.now());
        return s;
    }

    /** Nombre saneado (recorte a 20, defecto Anónimo) — clave de jugador estable. */
    public static String sanitizePlayer(String raw) {
        String p = raw == null ? "" : raw.trim().replaceAll("[\\u0000-\\u001F\\u007F]", "");
        if (p.length() > 20) p = p.substring(0, 20);
        return p.isBlank() ? "Anónimo" : p;
    }

    private int clamp(Integer v, int lo, int hi) {
        int n = v == null ? lo : v;
        return Math.max(lo, Math.min(hi, n));
    }
}
