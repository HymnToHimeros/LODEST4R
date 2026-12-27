import type { GamePack } from "./types";

export interface Reading {
  staminaId: string;
  value: number;
  at: number;
}

/** What every folder in connections/ provides. */
export interface Connection {
  /** Matches the connection id a game piece lists. */
  id: string;
  /** Returns the login to lock away, or throws with a plain reason. */
  signIn(): Promise<string>;
  fetch(pack: GamePack): Promise<Reading[]>;
}
