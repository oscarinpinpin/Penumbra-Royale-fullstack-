package com.penumbra.game.dto;

/** DTO de entrada para registrar una partida (patrón DTO). */
public record ScoreRequest(
        String player,
        Integer difficulty,
        String result,
        Integer crownsFor,
        Integer crownsAgainst,
        Integer sanity,
        Integer durationSec,
        String mode,
        String token
) { }
