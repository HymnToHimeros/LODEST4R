import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { chanceWithin, duration, isChecked, nextReset, staminaNow } from "../core/calc";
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

export function Stamina({ view, edit }: { view: GameView; edit?: boolean }) {
  const { store, account } = view;
  return (
    <>
      {staminaViews(view).map(({ def, live, pending }) => (
        <div class="stamina" key={def.id}>
          <div class="figure">
            <b>{live ? live.value : "–"}</b>
            <span>of {def.cap} {def.name}</span>
          </div>
          <div class="meter" role="img" aria-label={live ? `${live.value} of ${def.cap}` : "Not known yet"}>
            <i style={{ width: `${live ? Math.min(100, (live.value / def.cap) * 100) : 0}%` }} />
          </div>
          <p>
            {!live ? "Not known yet." : live.full ? "Full." : <>Full in <strong>{duration(live.fullAt - view.now)}</strong>, {clock(live.fullAt)}.</>}{" "}
            {live && <Certain>Estimated</Certain>}
          </p>
          {edit && pending && (
            <div class="ask">
              <p>The connection says <strong>{pending.value}</strong>. You typed something else, so nothing was replaced.</p>
              <button type="button" onClick={() => store.do({ do: "settlePending", accountId: account.id, staminaId: def.id, take: "import" })}>Use {pending.value}</button>
              <button type="button" class="quiet" onClick={() => store.do({ do: "settlePending", accountId: account.id, staminaId: def.id, take: "mine" })}>Keep mine</button>
            </div>
          )}
          {edit && (
            <form class="inline" onSubmit={(e) => {
              e.preventDefault();
              const box = e.currentTarget.elements.namedItem("value") as HTMLInputElement;
              if (box.value === "") return;
              void store.do({ do: "typeStamina", accountId: account.id, staminaId: def.id, value: Number(box.value) });
              box.value = "";
              box.blur();
            }}>
              <label for={`st-${account.id}-${def.id}`}>What you have now</label>
              <input id={`st-${account.id}-${def.id}`} name="value" type="number" inputMode="numeric" min="0" max="9999" />
              <button type="submit">Set</button>
            </form>
          )}
        </div>
      ))}
    </>
  );
}

export function Resets({ view }: { view: GameView }) {
  return (
    <ul class="rows">
      {view.pack.resets.map((r) => {
        const t = nextReset(r, offset(view), view.now);
        return <li key={r.id}><span>{r.name}</span><strong title={clock(t)}>{duration(t - view.now)}</strong></li>;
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
                <div><span>{c.name}</span><strong>{since} pulls since the last one</strong></div>
                <div><span>Chance in the next 10</span><strong>{percent(chanceWithin(c, since, 10))} <Certain>{c.certainty === "exact" ? "Exact" : c.certainty === "estimated" ? "Estimated" : "Rule of thumb"}</Certain></strong></div>
                <div><span>Guaranteed within</span><strong>{left} pulls, {(left * b.costPerPull).toLocaleString()} {b.currency}</strong></div>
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
