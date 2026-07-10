package com.penumbra.game.dto;

import com.penumbra.game.domain.Score;

/** DTO de salida de una partida. Se construye desde la entidad (patrón DTO). */
public record ScoreResponse(
        Long id,
        String player,
        int difficulty,
        String result,
        int crownsFor,
        int crownsAgainst,
        int sanity,
        int durationSec,
        int score,
        String mode,
        String createdAt
) {
    public static ScoreResponse from(Score s) {
        return new ScoreResponse(
                s.getId(), s.getPlayer(), s.getDifficulty(), s.getResult(),
                s.getCrownsFor(), s.getCrownsAgainst(), s.getSanity(),
                s.getDurationSec(), s.getScore(), s.getMode(),
                s.getCreatedAt() != null ? s.getCreatedAt().toString() : null);
    }
}
