package com.penumbra.game.dto;

/** DTO de respuesta al registrar una partida: la partida guardada + su ranking. */
public record SubmitResponse(ScoreResponse score, long rank) { }
