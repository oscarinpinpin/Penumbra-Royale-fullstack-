package com.penumbra.game.repository;

import com.penumbra.game.domain.Score;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

/**
 * Patrón Repository (Spring Data JPA). Persistencia de partidas.
 * Incluye la llamada a la FUNCIÓN/PROCEDIMIENTO ALMACENADO game.fn_rank_of
 * (solo disponible en PostgreSQL) además de un ranking equivalente vía JPA.
 */
public interface ScoreRepository extends JpaRepository<Score, Long> {

    /** Ranking vía JPA (portable, usado también en pruebas con H2). */
    long countByScoreGreaterThan(int score);

    long countByResult(String result);

    @Query("SELECT COALESCE(MAX(s.score), 0) FROM Score s")
    int maxScore();

    /** Leaderboard con filtros opcionales (dificultad/modo/jugador) + paginación. */
    @Query("SELECT s FROM Score s WHERE "
            + "(:difficulty IS NULL OR s.difficulty = :difficulty) AND "
            + "(:mode IS NULL OR s.mode = :mode) AND "
            + "(:player IS NULL OR s.player = :player) "
            + "ORDER BY s.score DESC, s.createdAt ASC")
    List<Score> leaderboard(@Param("difficulty") Integer difficulty,
                            @Param("mode") String mode,
                            @Param("player") String player,
                            Pageable pageable);

    /** Ranking vía PROCEDIMIENTO/FUNCIÓN ALMACENADA en PostgreSQL. */
    @Query(value = "SELECT game.fn_rank_of(:score)", nativeQuery = true)
    Integer rankViaStoredProcedure(@Param("score") int score);
}
