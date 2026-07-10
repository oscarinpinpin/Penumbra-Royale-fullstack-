package com.penumbra.game.web;

import com.penumbra.game.dto.ScoreRequest;
import com.penumbra.game.dto.ScoreResponse;
import com.penumbra.game.dto.StatsResponse;
import com.penumbra.game.dto.SubmitResponse;
import com.penumbra.game.service.ScoreService;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** API REST de partidas y ranking. La consume el BFF (no el navegador directamente). */
@RestController
public class ScoreController {

    private final ScoreService service;

    public ScoreController(ScoreService service) {
        this.service = service;
    }

    @PostMapping("/scores")
    public ResponseEntity<SubmitResponse> submit(@RequestBody ScoreRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.submit(req));
    }

    @GetMapping("/leaderboard")
    public Map<String, List<ScoreResponse>> leaderboard(
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) Integer difficulty,
            @RequestParam(required = false) String mode,
            @RequestParam(required = false) String player,
            @RequestParam(defaultValue = "0") int offset) {
        return Map.of("leaderboard", service.leaderboard(limit, difficulty, mode, player, offset));
    }

    @GetMapping("/stats")
    public StatsResponse stats() {
        return service.stats();
    }

    /** Demostración del PROCEDIMIENTO ALMACENADO: ranking calculado en la BD. */
    @GetMapping("/scores/rank-sp")
    public Map<String, Integer> rankViaSp(@RequestParam int score) {
        return Map.of("rank", service.rankViaStoredProcedure(score));
    }
}
