import type { GamePack } from "./types";

/** A question for a website. The shell adds the login itself, so nothing here ever sees it. */
export interface Ask {
  method: "GET" | "POST";
  url: string;
  headers: Record<string, string>;
  body?: string;
}

/** How a person signs in, and where that login may be sent. Fixed when the login is stored. */
export interface LoginPlan {
  /** Connections with the same id share one login. */
  id: string;
  /** The company's own sign-in page. */
  page: string;
  /** The only websites this login is ever sent to. */
  hosts: string[];
  /** The cookies that together prove someone is signed in. */
  cookies: string[];
}

/** What a connection found out. Everything is optional. */
export interface Reading {
  stamina?: { staminaId: string; value: number; at: number }[];
  /** Things already done, to be ticked. Never unticks anything. */
  done?: { itemId: string; count: number }[];
}

export interface Connection {
  /** Matches the connection id a game piece lists. */
  id: string;
  /** Missing for a connection that needs no login. */
  login?: LoginPlan;
  /** How often it may run by itself. */
  everyMinutes: number;
  /** No need to run while this item is ticked. */
  untilDone?: string;
  run(pack: GamePack, server: string, ask: (a: Ask) => Promise<string>): Promise<Reading>;
}

/** Only the person can fix this, by signing in again or on the website. Trying again by itself would not help. */
export class NeedsPerson extends Error {}
