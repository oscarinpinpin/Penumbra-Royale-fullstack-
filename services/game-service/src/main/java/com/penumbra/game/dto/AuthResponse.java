package com.penumbra.game.dto;

/** DTO de respuesta de autenticación (token de sesión + nombre verificado). */
public record AuthResponse(String token, String username) { }
