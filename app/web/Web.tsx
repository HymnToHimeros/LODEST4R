import { useEffect, useMemo, useState } from "preact/hooks";
import { Store, type Host } from "../core/host";
import { newState } from "../core/state";
import { Keeper, type Ground } from "../core/sync/keeper";
import { Door, Pages } from "../phone/Pages";
import { shelf, useKeeper } from "../ui/account";
import { beside } from "../ui/advisor.beside";
import { useStore } from "../ui/hooks";
import { Content } from "../ui/live";
import { useUpkeep } from "../ui/upkeep";
import { useAlone } from "./alone";
import { ComeIn } from "./ComeIn";
import { pass } from "./fetch";
import { ThisPhone } from "./ThisPhone";

const MINUTE = 60_000;
const advisor = beside();
/** A phone is looked at for a moment and then put away, so it asks more often while somebody looks. */
const every = () => (document.hidden ? 5 * MINUTE : MINUTE / 2);

interface Here { host: Host; ground: Ground; /** Erases everything that is kept on this phone. */ clear: () => Promise<void> }

/** LODEST4R on a phone, wherever it is and with the PC off. Everything comes from the person's account and is kept on the phone. */
export function Web(here: Here) {
  const [mine, take] = useAlone();
  const store = useMemo(() => new Store(here.host), [here.host, mine]);
  const [ready, set] = useState<Store | null>(null);
  useEffect(() => { if (mine) void store.start().then(() => set(store)); }, [store, mine]);
  if (mine === false) return <Door state={store.state} title="LODEST4R is open already" text="It is open in another tab or window of this browser."><div class="buttons"><button type="button" onClick={take}>Use it here</button></div></Door>;
  return ready === store && mine ? <Mine store={store} {...here} /> : <Door state={store.state} title="" busy />;
}

function Mine({ store, host, ground, clear }: Here & { store: Store }) {
  const state = useStore(store);
  const keeper = useMemo(() => new Keeper(store, ground, shelf, every), [store, ground]);
  useKeeper(keeper);
  useUpkeep(store, state);
  const [gone, went] = useState<{ unsent: number } | null>(null);
  const [seen, see] = useState(0), clashes = state.clashes?.length ?? 0;
  const { line } = keeper;
  useEffect(() => { pass.get = line && (() => line.pass()); return () => { pass.get = undefined; }; }, [line]);
  const erase = async () => {
    await store.join((s) => ({ ...newState(), rev: s.rev + 1 }));
    await clear();
  };
  // Somebody signed this phone out from another device. What it shows is then no longer meant to be seen here.
  const { thrownOut } = keeper;
  useEffect(() => { if (thrownOut) { went({ unsent: keeper.unsent }); void erase(); } }, [thrownOut]);
  // Whoever is in again and then signs out themselves reads nothing of that time.
  useEffect(() => { if (keeper.name) went(null); }, [keeper.name]);

  // What the LODEST4R server knows about the games: codes, events and news. It hears nothing about the person.
  const content = useMemo(() => new Content(store, host, localStorage, (by, slow) => `This phone's clock is ${by} minutes ${slow ? "slow" : "fast"}, so every timer here is off by as much. Its settings can set the time by themselves.`), [store, host]);
  const on = Object.keys(state.packs).filter((id) => state.packs[id]!.enabled).join(), { server } = state.settings;
  useEffect(() => content.open(), [content]);
  useEffect(() => {
    void content.tick();
    const t = setInterval(() => document.hidden || void content.tick(), MINUTE);
    return () => clearInterval(t);
  }, [content, on, server]);

  // So that the start page can tell what happened since somebody last looked.
  useEffect(() => {
    if (!state.accounts.length) return;
    const note = () => void (document.hidden || store.do({ do: "visit" }));
    note();
    document.addEventListener("visibilitychange", note);
    return () => document.removeEventListener("visibilitychange", note);
  }, [store, state.accounts.length > 0]);

  if (!keeper.opened) return <Door state={state} title="" busy />;
  if (!keeper.name) return <ComeIn key={gone ? "gone" : "new"} keeper={keeper} state={state} gone={gone} />;
  if (!state.accounts.length) return keeper.last
    ? <Door state={state} title="Nothing to show yet" text="Add your first game in LODEST4R on your computer. It then appears here by itself." />
    : <Door state={state} title={keeper.trouble ? "The server isn't answering" : "Fetching your games"} text={keeper.trouble} busy />;
  return (
    <Pages store={store} host={host} advisor={advisor} lost={keeper.missed > 1 ? "No connection. What you type is sent later." : keeper.missed ? undefined : keeper.trouble || undefined}
      hint={clashes > seen ? { text: clashes === 1 ? "Two of your devices said something different." : `Two of your devices said ${clashes} things differently.`, name: "Choose what counts", later: () => see(clashes) } : undefined}
      settings={() => <ThisPhone keeper={keeper} store={store} state={state} out={async () => { await keeper.out(true); await erase(); }} />} />
  );
}
