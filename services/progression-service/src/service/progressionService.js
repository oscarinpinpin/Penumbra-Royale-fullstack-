// Lógica de progresión (capa Service). Orquesta repositorio + fábrica de cofres
// + reglas puras. El servidor es la autoridad: valida y persiste todo.
import { parseJson } from '../repository/progressRepository.js';
import { CARD_IDS } from '../config/cards.js';
import {
  STEP_REQ, UPGRADE_GOLD, MAX_LEVEL, CHEST_CAP,
  chestForResult, trophyDelta, goldForResult, leagueOf,
} from '../config/progression.js';

const START_GOLD = 100;
export const CURRENT_SEASON = 1;

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

export function createProgressionService(repo, chestFactory) {
  async function loadProfile(player) {
    const row = await repo.get(player);
    if (!row) return { player, gold: START_GOLD, trophies: 0, season: CURRENT_SEASON, cards: {}, chests: [] };
    return {
      player: row.player,
      gold: row.gold,
      trophies: row.trophies,
      season: row.season,
      cards: parseJson(row.cards, {}),
      chests: parseJson(row.chests, []),
    };
  }

  async function save(profile) {
    await repo.upsert({
      player: profile.player,
      gold: clampInt(profile.gold, 0, 1e9),
      trophies: clampInt(profile.trophies, 0, 1e7),
      season: profile.season || CURRENT_SEASON,
      cards: profile.cards || {},
      chests: (profile.chests || []).slice(0, CHEST_CAP),
    });
    return profile;
  }

  const levelOf = (p, id) => (p.cards[id] && p.cards[id].l) || 1;
  const countOf = (p, id) => (p.cards[id] && p.cards[id].c) || 0;

  function addCard(p, id, delta) {
    const slot = p.cards[id] || { c: 0, l: 1 };
    slot.c = Math.max(0, slot.c + delta);
    p.cards[id] = slot;
  }

  function publicProfile(p) {
    const collection = {};
    for (const id of CARD_IDS) collection[id] = { count: countOf(p, id), level: levelOf(p, id) };
    return {
      player: p.player, gold: p.gold, trophies: p.trophies, season: p.season,
      league: leagueOf(p.trophies), chests: p.chests.slice(), collection,
    };
  }

  return {
    loadProfile,
    publicProfile,

    async getProgress(player) {
      return publicProfile(await loadProfile(player));
    },

    async awardMatch(player, { result, crownsFor = 0 }) {
      const p = await loadProfile(player);
      const gold = goldForResult(result);
      const dtro = trophyDelta(result);
      p.gold += gold;
      p.trophies = Math.max(0, p.trophies + dtro);
      let chest = null;
      if (p.chests.length < CHEST_CAP) { chest = chestForResult(result, crownsFor); p.chests.push(chest); }
      await save(p);
      return { progress: publicProfile(p), reward: { gold, trophies: dtro, chest } };
    },

    async openChest(player, index) {
      const p = await loadProfile(player);
      const i = Number(index);
      if (!Number.isInteger(i) || i < 0 || i >= p.chests.length) return null;
      const kind = p.chests[i];
      p.chests.splice(i, 1);
      const reward = chestFactory.open(kind);
      p.gold += reward.gold;
      for (const [id, n] of Object.entries(reward.cards)) addCard(p, id, n);
      await save(p);
      return { progress: publicProfile(p), reward };
    },

    async upgradeCard(player, cardId) {
      const p = await loadProfile(player);
      if (!CARD_IDS.includes(cardId)) return null;
      const lvl = levelOf(p, cardId);
      const cnt = countOf(p, cardId);
      if (lvl >= MAX_LEVEL || cnt < STEP_REQ[lvl] || p.gold < UPGRADE_GOLD[lvl]) return null;
      addCard(p, cardId, -STEP_REQ[lvl]);
      p.gold -= UPGRADE_GOLD[lvl];
      p.cards[cardId].l = lvl + 1;
      await save(p);
      return { progress: publicProfile(p) };
    },
  };
}
