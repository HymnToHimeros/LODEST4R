import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { chanceWithin, duration, isChecked, nextReset, resetShare, staminaNow } from "../core/calc";
import type { Store } from "../core/host";
import { emptyData } from "../core/state";
import type { Account, AppState, GamePack } from "../core/types";

export interface GameView {
  store: Store;
  state: AppState;
  pack: GamePack;
  account: Account;
  now: number;
}

const dataOf = (v: GameView) => v.state.data[v.account.id] ?? emptyData();
const offset = (v: GameView) => (v.pack.servers.find((s) => s.id === v.account.server) ?? v.pack.servers[0]!).utcOffset;
const clock = (t: number) => new Date(t).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });

export const Certain = ({ children }: { children: string }) => <small class="certain">{children}</small>;

/** The slim four-point star that marks a place on every dial and line. */
export const Star = () => <svg class="star" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-12Q.9-.9 12 0 .9.9 0 12-.9.9-12 0-.9-.9 0-12Z" /></svg>;

const TICKS = Array.from({ length: 60 }, (_, i) => i);

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** A fine ring with a star travelling round it. The style sheet moves both from --at. */
export function Dial({ share, children }: { share: number; children?: ComponentChildren }) {
  const at = clamp(share);
  return (
    <div class={`dial ${at === 1 ? "is-full" : ""}`} style={{ "--at": at }}>
      <svg viewBox="-104 -104 208 208" aria-hidden="true">
        <circle class="halo" r="64" />
        <g class="ticks">{TICKS.map((i) => <path key={i} class={i / 60 < at ? "on" : ""} d={`M0-${i % 15 ? 78 : 81}V-${i % 15 ? 74 : 71}`} transform={`rotate(${i * 6})`} />)}</g>
        <circle class="track" r="88" />
        <circle class="arc" r="88" />
        <path class="mark" d="M0-17Q1.2-1.2 17 0 1.2 1.2 0 17-1.2 1.2-17 0-1.2-1.2 0-17Z" />
      </svg>
      {children && <div class="dial-text">{children}</div>}
    </div>
  );
}

/** A game's letters inside a thin ring that fills with its first stamina. */
export function Ring({ view }: { view: GameView }) {
  const first = view.pack.features.stamina === "absent" ? undefined : staminaViews(view)[0];
  const at = first?.live ? clamp(first.live.value / first.def.cap) : 0;
  return (
    <span class="ring" style={{ "--at": at }}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true"><circle class="track" r="47" /><circle class="arc" r="47" /></svg>
      {view.pack.badge}
    </span>
  );
}

export function Switch({ on, label, onChange, id }: { on: boolean; label: string; onChange: (on: boolean) => void; id: string }) {
  return <button id={id} type="button" role="switch" aria-checked={on} aria-label={label} class="switch" onClick={() => onChange(!on)}><i /></button>;
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function staminaViews(v: GameView) {
  const d = dataOf(v);
  return v.pack.stamina.map((def) => ({ def, entry: d.stamina[def.id], pending: d.pending[def.id], live: staminaNow(def, d.stamina[def.id], v.now) }));
}

const focus = (el: HTMLInputElement | null) => el?.focus();

export function Stamina({ view, edit }: { view: GameView; edit?: boolean }) {
  const { store, account } = view;
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      {staminaViews(view).map(({ def, live, pending }) => (
        <div class="stamina" key={def.id}>
          <Dial share={live ? live.value / def.cap : 0}>
            <b>{live ? live.value : "–"}</b>
            <span>of {def.cap}</span>
          </Dial>
          <div class="stamina-text">
          <h3>{def.name}</h3>
          <p>
            {!live ? "Not known yet" : live.full ? "Full" : <>Full in <strong>{duration(live.fullAt - view.now)}</strong><span class="when"><br />{clock(live.fullAt)}</span></>}{" "}
            {live && <Certain>Estimated</Certain>}
          </p>
          {edit && pending && (
            <div class="ask">
              <p>The connection says <strong>{pending.value}</strong>. You typed something else, so nothing was replaced.</p>
              <button type="button" onClick={() => store.do({ do: "settlePending", accountId: account.id, staminaId: def.id, take: "import" })}>Use {pending.value}</button>
              <button type="button" class="quiet" onClick={() => store.do({ do: "settlePending", accountId: account.id, staminaId: def.id, take: "mine" })}>Keep mine</button>
            </div>
          )}
          {edit && open !== def.id && <button id={`ch-${account.id}-${def.id}`} type="button" class="quiet" onClick={() => setOpen(def.id)}>{live ? "Change" : "Type it in"}</button>}
          {edit && open === def.id && (
            <form class="inline" onSubmit={(e) => {
              e.preventDefault();
              const box = e.currentTarget.elements.namedItem("value") as HTMLInputElement;
              if (box.value !== "") void store.do({ do: "typeStamina", accountId: account.id, staminaId: def.id, value: Number(box.value) });
              setOpen(null);
            }}>
              <label for={`st-${account.id}-${def.id}`}>What you have now</label>
              <input id={`st-${account.id}-${def.id}`} name="value" type="number" inputMode="numeric" min="0" max="9999" ref={focus} onKeyDown={(e) => e.key === "Escape" && setOpen(null)} />
              <button type="submit">Set</button>
            </form>
          )}
          </div>
        </div>
      ))}
    </>
  );
}

function Line({ at, soft }: { at: number; soft?: number }) {
  return (
    <div class="line" aria-hidden="true" style={{ "--at": clamp(at) }}>
      {soft !== undefined && <i class="soft" style={{ left: `${soft * 100}%` }} />}
      <i class="gone" />
      <span><Star /></span>
    </div>
  );
}

export function Resets({ view }: { view: GameView }) {
  return (
    <ul class="rows">
      {view.pack.resets.map((r) => {
        const t = nextReset(r, offset(view), view.now);
        return (
          <li key={r.id}>
            <span>{r.name}</span><strong title={clock(t)}>{duration(t - view.now)}</strong>
            <Line at={resetShare(r, offset(view), view.now)} />
          </li>
        );
      })}
    </ul>
  );
}

export function checks(v: GameView) {
  const d = dataOf(v);
  return v.pack.checklist.map((c) => {
    const reset = v.pack.resets.find((r) => r.id === c.reset)!;
    return { ...c, resetName: reset.name, done: isChecked(reset, offset(v), d.checks[c.id], v.now) };
  });
}

export function Checklist({ view, still }: { view: GameView; still?: boolean }) {
  return (
    <ul class="checks">
      {checks(view).map((c) => (
        <li key={c.id}>
          {still ? <span class={c.done ? "done" : ""}>{c.name}</span> : (
            <label>
              <input id={`ck-${view.account.id}-${c.id}`} type="checkbox" checked={c.done}
                onChange={(e) => view.store.do({ do: "check", accountId: view.account.id, itemId: c.id, on: e.currentTarget.checked })} />
              <span class={c.done ? "done" : ""}>{c.name}</span>
            </label>
          )}
        </li>
      ))}
    </ul>
  );
}

const percent = (x: number) => (x >= 1 ? "100%" : `${(x * 100).toFixed(1)}%`);

export function Pulls({ view, edit }: { view: GameView; edit?: boolean }) {
  const d = dataOf(view);
  return (
    <>
      {view.pack.banners.map((b) => (
        <div class="banner" key={b.id}>
          <h4>{b.name}</h4>
          {b.counters.map((c) => {
            const key = `${b.id}/${c.id}`;
            const since = d.counters[key] ?? 0;
            const left = Math.max(1, c.hard - since);
            return (
              <div class="counter" key={c.id}>
                <p class="counter-name">{c.name}</p>
                <Line at={since / c.hard} soft={c.softFrom && c.softFrom / c.hard} />
                <dl class="figures">
                  <div><dt>Since the last one</dt><dd>{since}</dd></div>
                  <div><dt>Chance in the next 10</dt><dd>{percent(chanceWithin(c, since, 10))}</dd><Certain>{c.certainty === "exact" ? "Exact" : c.certainty === "estimated" ? "Estimated" : "Rule of thumb"}</Certain></div>
                  <div><dt>Guaranteed within</dt><dd>{left}</dd><small>{(left * b.costPerPull).toLocaleString()} {b.currency}</small></div>
                </dl>
                {edit && (
                  <div class="steps">
                    <button type="button" onClick={() => view.store.do({ do: "setCounter", accountId: view.account.id, key, pulls: Math.min(c.hard - 1, since + 1) })}>+1</button>
                    <button type="button" onClick={() => view.store.do({ do: "setCounter", accountId: view.account.id, key, pulls: Math.min(c.hard - 1, since + 10) })}>+10</button>
                    <button type="button" class="quiet" onClick={() => view.store.do({ do: "setCounter", accountId: view.account.id, key, pulls: 0 })}>Got it, start over</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
