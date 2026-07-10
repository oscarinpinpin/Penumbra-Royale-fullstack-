package com.penumbra.game.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Entidad JPA de una partida registrada (tabla game.scores). */
@Entity
@Table(schema = "game", name = "scores")
public class Score {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 20)
    private String player;

    @Column(nullable = false)
    private int difficulty;

    @Column(nullable = false, length = 8)
    private String result;

    @Column(name = "crowns_for", nullable = false)
    private int crownsFor;

    @Column(name = "crowns_against", nullable = false)
    private int crownsAgainst;

    @Column(nullable = false)
    private int sanity;

    @Column(name = "duration_sec", nullable = false)
    private int durationSec;

    @Column(nullable = false)
    private int score;

    @Column(nullable = false, length = 8)
    private String mode;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public Score() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getPlayer() { return player; }
    public void setPlayer(String player) { this.player = player; }
    public int getDifficulty() { return difficulty; }
    public void setDifficulty(int difficulty) { this.difficulty = difficulty; }
    public String getResult() { return result; }
    public void setResult(String result) { this.result = result; }
    public int getCrownsFor() { return crownsFor; }
    public void setCrownsFor(int crownsFor) { this.crownsFor = crownsFor; }
    public int getCrownsAgainst() { return crownsAgainst; }
    public void setCrownsAgainst(int crownsAgainst) { this.crownsAgainst = crownsAgainst; }
    public int getSanity() { return sanity; }
    public void setSanity(int sanity) { this.sanity = sanity; }
    public int getDurationSec() { return durationSec; }
    public void setDurationSec(int durationSec) { this.durationSec = durationSec; }
    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
