package com.penumbra.game.service;

import com.penumbra.game.domain.Score;
import com.penumbra.game.dto.ScoreRequest;
import com.penumbra.game.dto.ScoreResponse;
import com.penumbra.game.dto.StatsResponse;
import com.penumbra.game.dto.SubmitResponse;
import com.penumbra.game.repository.ScoreRepository;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lógica de partidas: registro (con nombre verificado), leaderboard y stats. */
@Service
public class ScoreService {

    private final ScoreRepository scores;
    private final ScoreFactory factory;
    private final AccountService accounts;

    public ScoreService(ScoreRepository scores, ScoreFactory factory, AccountService accounts) {
        this.scores = scores;
        this.factory = factory;
        this.accounts = accounts;
    }

    @Transactional
    public SubmitResponse submit(ScoreRequest req) {
        // Nombre efectivo: cuenta verificada por token o el 'player' saneado.
        String player = accounts.resolve(req.token())
                .orElseGet(() -> ScoreFactory.sanitizePlayer(req.player()));

        // Reconstruye el request con el jugador verificado antes de fabricar la entidad.
        Score entity = factory.create(req, player);
        Score saved = scores.save(entity);
        long rank = scores.countByScoreGreaterThan(saved.getScore()) + 1;
        return new SubmitResponse(ScoreResponse.from(saved), rank);
    }

    @Transactional(readOnly = true)
    public List<ScoreResponse> leaderboard(int limit, Integer difficulty, String mode, String player, int offset) {
        int size = Math.max(1, Math.min(100, limit));
        int off = Math.max(0, offset);
        // Traemos hasta (offset + size) filas ordenadas y recortamos el tramo pedido.
        List<Score> rows = scores.leaderboard(difficulty, mode, player, PageRequest.of(0, off + size));
        int from = Math.min(off, rows.size());
        int to = Math.min(off + size, rows.size());
        return rows.subList(from, to).stream().map(ScoreResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public StatsResponse stats() {
        long total = scores.count();
        long wins = scores.countByResult("win");
        double winRate = total > 0 ? (double) wins / total : 0.0;
        int best = scores.maxScore();
        return new StatsResponse(total, wins, winRate, best);
    }

    /** Ranking calculado mediante la FUNCIÓN/PROCEDIMIENTO ALMACENADO (PostgreSQL). */
    @Transactional(readOnly = true)
    public Integer rankViaStoredProcedure(int score) {
        return scores.rankViaStoredProcedure(score);
    }
}
