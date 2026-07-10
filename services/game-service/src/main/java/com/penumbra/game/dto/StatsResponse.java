package com.penumbra.game.dto;

/** DTO de estadísticas agregadas del ranking. */
public record StatsResponse(long total, long wins, double winRate, int best) { }
