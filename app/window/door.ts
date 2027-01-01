import { useEffect } from "preact/hooks";
import type { Host, Store } from "../core/host";
import { forPhone, fromPhone } from "../core/phone";
import type { AppState } from "../core/types";

/** Keeps the person's phone up to date while they have that switched on, and does what it asks for. */
export function useDoor(store: Store, host: Host, state: AppState) {
  const { phone: on } = state.settings, { phone } = host;
  useEffect(() => { void phone?.set(on).catch((e: Error) => store.say(e.message)); }, [phone, store, on]);
  useEffect(() => {
    if (!on || !phone) return;
    const t = setTimeout(() => void phone.tell(forPhone(store.state)), 200);
    return () => clearTimeout(t);
  }, [phone, store, on, state]);
  useEffect(() => phone?.onAsk((id, text) => void (async () => {
    const error = store.state.settings.phone ? await fromPhone(store, text) : "Your phone is switched off in LODEST4R.";
    // Told before the answer, so the phone's next look already shows it.
    await phone.tell(forPhone(store.state));
    await phone.done(id, error);
  })()), [phone, store]);
}
