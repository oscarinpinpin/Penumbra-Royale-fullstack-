package com.penumbra.game;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.penumbra.game.dto.AuthResponse;
import com.penumbra.game.dto.RegisterRequest;
import com.penumbra.game.dto.ScoreRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Prueba de integración de todo el servicio (controllers -> services -> repos JPA
 * -> H2). Cubre cuentas y partidas de punta a punta.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class GameServiceIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    private String json(Object o) throws Exception { return om.writeValueAsString(o); }

    @Test
    void flujoDeCuenta() throws Exception {
        RegisterRequest creds = new RegisterRequest("Heroe", "secreto");

        var reg = mvc.perform(post("/register").contentType(MediaType.APPLICATION_JSON).content(json(creds)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("Heroe"))
                .andReturn();
        AuthResponse auth = om.readValue(reg.getResponse().getContentAsString(), AuthResponse.class);
        assertNotNull(auth.token());

        // Registro duplicado -> 409
        mvc.perform(post("/register").contentType(MediaType.APPLICATION_JSON).content(json(creds)))
                .andExpect(status().isConflict());

        // Login incorrecto -> 401
        mvc.perform(post("/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(new RegisterRequest("Heroe", "mala"))))
                .andExpect(status().isUnauthorized());

        // Login correcto -> 200
        mvc.perform(post("/login").contentType(MediaType.APPLICATION_JSON).content(json(creds)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists());

        // /me con token -> username verificado
        mvc.perform(get("/me").param("token", auth.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("Heroe"));

        // /me sin token -> 401
        mvc.perform(get("/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void registroInvalidoDevuelve400() throws Exception {
        mvc.perform(post("/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json(new RegisterRequest("ab", "x"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void flujoDePartidaYRanking() throws Exception {
        ScoreRequest req = new ScoreRequest("Tester", 1, "win", 2, 0, 80, 100, "solo", null);

        mvc.perform(post("/scores").contentType(MediaType.APPLICATION_JSON).content(json(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.score.player").value("Tester"))
                .andExpect(jsonPath("$.score.mode").value("solo"))
                .andExpect(jsonPath("$.rank").isNumber());

        mvc.perform(get("/leaderboard").param("mode", "solo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.leaderboard").isArray())
                .andExpect(jsonPath("$.leaderboard[0].player").value("Tester"));

        mvc.perform(get("/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").isNumber())
                .andExpect(jsonPath("$.best").isNumber());
    }

    @Test
    void partidaInvalidaDevuelve400() throws Exception {
        ScoreRequest bad = new ScoreRequest("X", 9, "win", 0, 0, 0, 0, "solo", null);
        mvc.perform(post("/scores").contentType(MediaType.APPLICATION_JSON).content(json(bad)))
                .andExpect(status().isBadRequest());
    }
}
