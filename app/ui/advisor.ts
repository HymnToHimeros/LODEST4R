import type { Ask, Told } from "../../logic/core/advise";

// Whoever works the teams out. It takes some seconds of hard thinking, so the app does it beside the window (advisor.beside.ts), never in it.
// The thinking itself is in advisor.work.ts.

/** An answer, and what the page says about all answers of this game. */
export interface Said {
  told: Told;
  /** What was fought out. */
  mode: string;
  /** Extra copies of somebody count. */
  copies: boolean;
  trust: string[];
  thanks: { name: string; url: string }[];
  /** Places a piece of gear can have, for finding the picture of a set. */
  places: string[];
  /** The day the game's data is from. */
  made: string;
}
export interface Question {
  game: string;
  ask: Ask;
  /** Only the first, quick answer. */
  quick?: boolean;
}
export interface Advisor {
  /** Newer data for a game, as the server has it. Whoever asks later gets answers from it. If it can't be read, the data that came with the app stays. */
  bring(game: string, text: string): void;
  /** `hear` gets better and better answers, or why there is none. Gives back how to call it off. */
  ask(q: Question, hear: (said: Said | Error) => void): () => void;
}

/** So long after the quick answer the hard thinking begins. Somebody may still be ticking off whom they have. */
export const PAUSE = 900;
