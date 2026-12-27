import type { Connection } from "../../app/core/connection";

/** A pretend connection. It touches no account and no network, and makes up its numbers. */
const practice: Connection = {
  id: "practice-login",
  async signIn() {
    return "practice-only";
  },
  async fetch(pack) {
    return pack.stamina.slice(0, 1).map((s) => ({
      staminaId: s.id,
      value: Math.floor(s.cap * (0.2 + Math.random() * 0.6)),
      at: Date.now(),
    }));
  },
};
export default practice;
