import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import type { Game } from "./types";

const kept = new Map<string, unknown>();
/** Remembers a tap while the preview is open, so changing tabs loses nothing. */
export function useKept<T>(key: string, first: T): [T, (v: T) => void] {
  const [value, set] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : first));
  return [value, (v) => { kept.set(key, v); set(v); }];
}

export const Sure = ({ children }: { children: string }) => <small class="certain">{children}</small>;

/** A thin line with the game's own mark standing where things are now. */
export function Line({ game, at, soft }: { game: Game; at: number; soft?: number }) {
  const { Mark } = game.skin;
  return (
    <div class="line" aria-hidden="true" style={{ "--at": Math.min(1, at) }}>
      {soft !== undefined && <i class="soft" style={{ left: `${soft * 100}%` }} />}
      <i class="gone" />
      <span class="pin"><Mark /></span>
    </div>
  );
}

export function Panel({ title, side, wide, children }: { title: string; side?: string; wide?: boolean; children: ComponentChildren }) {
  return (
    <section class={`panel ${wide ? "wide" : ""}`}>
      <header class="panel-head"><h2>{title}</h2>{side && <p>{side}</p>}</header>
      {children}
    </section>
  );
}

export function Tick({ id, name, times = 1, done = 0 }: { id: string; name: string; times?: number; done?: number }) {
  const [n, set] = useKept(id, done);
  return (
    <li>
      <button type="button" class="tick" aria-pressed={n === times} onClick={() => set(n === times ? 0 : n + 1)}>
        <i style={{ "--at": n / times }} />
        <span>{name}</span>
        {times > 1 && <small>{n} of {times}</small>}
      </button>
    </li>
  );
}

export function Scene({ game }: { game: Game }) {
  return <img class="scene" src={game.skin.scene} alt="" style={{ objectPosition: `${game.skin.focus}% 40%` }} />;
}
