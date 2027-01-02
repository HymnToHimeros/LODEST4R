// How Silver Palace writes down what somebody wears, and what it is worth there. Nobody reads an account of it yet, so all of it is typed in by hand.
import type { Facts } from "../core/own.ts";

export const facts = (): Facts => ({
  top: [80, 80, 0], places: {}, mains: {}, stats: {}, worn: 4, full: () => 4, extra: (place) => place === "Epiphany", few: 1,
  skill: (level) => 1.08 ** (Math.min(12, Math.max(1, level)) - 10),
  alias: { ashley: "ashley" },
  words: { set: "4 pieces of", extra: "The Epiphany", skills: "methods", copies: "P", stats: {}, places: {} },
});
