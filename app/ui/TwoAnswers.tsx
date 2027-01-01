import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import { answer, answersOf } from "./answers";

/** What two devices said differently, each with both answers to choose from. Nothing if there is nothing to choose. */
export function TwoAnswers({ store, state }: { store: Store; state: AppState }) {
  const all = answersOf(state);
  if (!all.length) return null;
  const take = (id: string, which: "this" | "other") => void answer(store, id, which);
  return (
    <section aria-label="Two answers">
      <h2>Two answers</h2>
      <p class="lede">You typed something different on two devices. The newer one counts. If it's the wrong one, press the other.</p>
      <ul class="both-said">
        {all.map((a) => (
          <li key={a.id}>
            <strong>{a.what}</strong>{a.where && <small>{a.where}</small>}
            <div class="pair" role="group" aria-label={a.what}>
              <button type="button" aria-pressed="true" onClick={() => take(a.id, "this")}><b>{a.now}</b><small>Counts now. Keep it</small></button>
              <button type="button" aria-pressed="false" onClick={() => take(a.id, "other")}><b>{a.other}</b><small>{a.when ? `Typed ${a.when}` : "Typed on another device"}. Take this one</small></button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
