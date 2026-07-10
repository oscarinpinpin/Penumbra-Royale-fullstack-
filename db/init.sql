-- ============================================================================
--  Esquema inicial de PostgreSQL para Penumbra Royale (arquitectura de
--  microservicios). Un esquema por servicio (database-per-service simplificado):
--    game        -> game-service (Java + Spring Data JPA): cuentas y partidas
--    progression -> progression-service (Node): oro, trofeos, colección, cofres
--
--  Incluye un PROCEDIMIENTO ALMACENADO y una función (requisito de persistencia
--  "JPA o SPs": usamos JPA para las entidades y SPs para operaciones concretas).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS game;
CREATE SCHEMA IF NOT EXISTS progression;

-- ---- game-service (las gestiona por JPA; aquí las creamos para el SP) ----
CREATE TABLE IF NOT EXISTS game.users (
  id         BIGSERIAL PRIMARY KEY,
  username   VARCHAR(20)  NOT NULL UNIQUE,
  pass_hash  VARCHAR(255) NOT NULL,
  salt       VARCHAR(255) NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS game.scores (
  id             BIGSERIAL PRIMARY KEY,
  player         VARCHAR(20) NOT NULL,
  difficulty     INT         NOT NULL,
  result         VARCHAR(8)  NOT NULL,
  crowns_for     INT         NOT NULL,
  crowns_against INT         NOT NULL,
  sanity         INT         NOT NULL,
  duration_sec   INT         NOT NULL,
  score          INT         NOT NULL,
  mode           VARCHAR(8)  NOT NULL DEFAULT 'solo',
  created_at     TIMESTAMP   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_scores_score ON game.scores(score DESC);

-- Función almacenada: posición en el ranking (1 = mejor) para una puntuación.
CREATE OR REPLACE FUNCTION game.fn_rank_of(p_score INTEGER)
RETURNS INTEGER AS $$
  SELECT CAST(COUNT(*) + 1 AS INTEGER) FROM game.scores WHERE score > p_score;
$$ LANGUAGE sql STABLE;

-- PROCEDIMIENTO ALMACENADO: registra una partida de forma atómica (CALL ...).
CREATE OR REPLACE PROCEDURE game.sp_register_score(
  p_player TEXT, p_difficulty INT, p_result TEXT,
  p_crowns_for INT, p_crowns_against INT, p_sanity INT,
  p_duration_sec INT, p_score INT, p_mode TEXT
) LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO game.scores(player, difficulty, result, crowns_for, crowns_against,
                          sanity, duration_sec, score, mode, created_at)
  VALUES (p_player, p_difficulty, p_result, p_crowns_for, p_crowns_against,
          p_sanity, p_duration_sec, p_score, p_mode, NOW());
END;
$$;

-- ---- progression-service (Node gestiona esta tabla con SQL directo) ----
CREATE TABLE IF NOT EXISTS progression.progress (
  player     VARCHAR(20) PRIMARY KEY,
  gold       INT     NOT NULL DEFAULT 100,
  trophies   INT     NOT NULL DEFAULT 0,
  season     INT     NOT NULL DEFAULT 1,
  cards      JSONB   NOT NULL DEFAULT '{}',
  chests     JSONB   NOT NULL DEFAULT '[]',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
