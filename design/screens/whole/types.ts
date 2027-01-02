import type { Game } from "../types";

// What the pages of all games together show, and what can be done there. Each part is asked for only while its page is open.

/** One thing to do in the time there is. */
export interface StepView {
  id: string;
  game: string;
  name: string;
  why: string;
  /** For the icon, where the game has one for it. */
  icon?: string;
  minutes: number;
  /** The minutes come from how long this person took before. */
  own?: boolean;
  /** Minutes until the game is running, on the first step in it. */
  opens?: number;
  outside?: boolean;
  /** What it uses is ticked off or counted down along with it. */
  counts?: boolean;
  done?: "yes" | "left";
  took?: number;
}
export interface RouteView {
  /** What fits into that many minutes, without the things left out. */
  plan(minutes: number, without: string[]): { steps: StepView[]; minutes: number; /** How many other things there are to do. */ more: number };
  begin(minutes: number, without: string[]): void;
  now?: { steps: StepView[]; at: number; since: number; began: number; minutes: number; ended?: number };
  step(how: "yes" | "left"): void;
  stop(): void;
}

export interface MonthView {
  /** Written like 2026-12. */
  id: string;
  name: string;
  short: string;
  earned?: { pulls: number; sure: string; from: string; typed?: boolean; parts: { name: string; pulls: number }[] };
  spent?: { pulls: number; typed?: boolean };
  left?: { pulls: number; sure: string };
  apart: number;
}
export interface SavingsView {
  game: Game;
  one: string;
  many: string;
  saved: number;
  /** Oldest first. The last one is running. */
  months: MonthView[];
  /** What comes in during an average month. */
  usual?: number;
  /** What the savings are for, and when this pace gets there. */
  goal?: { pulls: number; when: string };
}

export interface SessionView {
  id: string;
  game: Game;
  day: string;
  time: string;
  minutes: number;
  typed?: boolean;
  note?: string;
  /** Still going on, or things may still arrive. */
  open?: boolean;
  /** Taken in the game during that time, oldest first. */
  photos?: { name: string; url: string; time: string }[];
  gains: { kind: string; big?: string; text: string; sure: string }[];
}
export interface JournalView {
  /** Minutes by game for each day, oldest first. */
  days: { name: string; short: string; minutes: Record<string, number> }[];
  sessions: SessionView[];
  /** How long all of this week, and the week before. */
  week: number;
  before: number;
}

export interface LaneItem { id: string; kind: "banner" | "event" | "trial" | "version"; name: string; note: string; at: number; /** Runs from the first day on until `at`. */ runs?: boolean; sure: string; pulls?: number; chance?: string; faces?: string[] }
export interface CalendarView { from: number; days: number; lanes: { game: Game; items: LaneItem[]; one: string; many: string }[] }

export interface SkyStar { name: string; at: number; pulls: number; hard: number; lost?: boolean; face?: string }
/** One game's part of the sky. `dust` is how many other pulls there were. `guess` if it shows who is owned, because there is no history. */
export interface SkyPart { game: Game; stars: SkyStar[]; dust: number; guess?: boolean; one: string; many: string }

export interface Whole {
  route: RouteView;
  savings(): SavingsView[];
  typeLog(game: string, month: string, what: "earned" | "spent", pulls: number | null): void;
  journal(): JournalView;
  writeJournal(game: string, day: string, minutes: number, note: string): void;
  noteJournal(id: string, note: string): void;
  dropJournal(id: string): void;
  calendar(): CalendarView;
  sky(): SkyPart[];
  /** Keeps a finished picture where the person finds it, and says where that is. */
  savePicture?(picture: Blob, name: string): Promise<string>;
  /** The same for one that was taken in a game. */
  photoWallpaper?(game: string, name: string): Promise<void>;
  /** Puts a picture on the desktop. Missing where that can't be done. */
  wallpaper?(picture: Blob): Promise<void>;
}
