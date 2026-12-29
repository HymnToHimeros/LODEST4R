import { Icon } from "./Icons";
import type { Game } from "./types";

/** Starts the game itself. `poster` is only the sign, `line` fits into the line above a page, `full` says what it does. */
export function Launch({ game, as }: { game: Game; as: "poster" | "line" | "full" }) {
  const s = game.start, { short } = game.content;
  if (!s || (s.state === "missing" && as === "poster")) return null;
  const still = s.state === "open" || s.state === "starting";
  const button = (
    <button type="button" class={`launch as-${as} is-${s.state} ${as === "full" ? "enter" : ""}`} aria-disabled={still || undefined} aria-label={as === "poster" || as === "line" ? `${s.label} ${s.state === "missing" ? "" : short}`.trim() : undefined}
      title={as === "full" ? undefined : s.note ?? (still ? undefined : `${s.label} ${short}`)} onClick={(e) => { e.stopPropagation(); if (!still) s.go(); }}>
      {still ? <i class="beat" aria-hidden="true" /> : <Icon of={s.state === "missing" ? "find" : s.state === "update" ? "load" : "play"} />}<span>{as === "full" && !still && s.state !== "missing" ? `${s.label} ${short}` : as === "full" && still ? `${short} is ${s.state === "open" ? "running" : "starting"}` : s.label}</span>
    </button>
  );
  return as === "full" ? button : <span class={`launch-at ${s.news || s.state === "update" ? "has-news" : ""}`}>{button}</span>;
}

/** What there is to say about it, and the second thing one could do. */
export function LaunchNote({ game }: { game: Game }) {
  const s = game.start;
  if (!s?.note) return null;
  return <p class="launch-note" role="status">{s.note}{s.other && <> <button type="button" class="link" onClick={s.other.go}>{s.other.label}</button></>}</p>;
}
