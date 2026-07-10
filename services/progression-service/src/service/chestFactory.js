// Patrón Factory: fabrica el botín de un cofre (oro + reparto de cartas) según
// su tipo. Aísla la aleatoriedad para poder inyectar un RNG determinista en tests.
import { CHESTS } from '../config/progression.js';
import { CARD_IDS } from '../config/cards.js';

const defaultRng = Math.random;

export function createChestFactory(rng = defaultRng) {
  const randInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  return {
    /** Devuelve { gold, cards: {id: n} } para el tipo de cofre dado. */
    open(kind) {
      const def = CHESTS[kind] || CHESTS.wood;
      const gold = randInt(def.gold[0], def.gold[1]);
      let toGive = randInt(def.cards[0], def.cards[1]);
      const kinds = Math.min(CARD_IDS.length, 2 + Math.floor(rng() * 3));
      const picks = shuffle(CARD_IDS).slice(0, kinds);
      const cards = {};
      let k = 0;
      while (toGive > 0) {
        const id = picks[k % picks.length];
        cards[id] = (cards[id] || 0) + 1;
        toGive--; k++;
      }
      return { gold, cards };
    },
  };
}
