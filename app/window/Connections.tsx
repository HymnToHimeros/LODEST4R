import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Host, Store } from "../core/host";
import { isOn } from "../core/state";
import type { Account, AppState, ConnectionDef, GamePack } from "../core/types";
import { Book, Head } from "../../design/screens/parts";
import type { Connector } from "../ui/connections";
import { Dialog, Switch } from "../ui/parts";
import { when } from "../core/days";
import { wentWell } from "../ui/listened";
import { AllAtOnce, OtherOne, RISK, TypedLogin, whoOf, type Press } from "./Everything";

interface Props extends Press { store: Store; state: AppState; connector: Connector; host: Host; pack: GamePack; account: Account }

/** What can be done with a connection, and the warning that comes before switching one on. */
function useWires({ store, state, connector, host, pack, account }: Props) {
  const [warning, warn] = useState<ConnectionDef | null>(null);
  const [typing, type] = useState<ConnectionDef | null>(null);
  const start = (def: ConnectionDef, values?: Record<string, string>) =>
    trying(`"${def.name}" stayed off.`, connector.turnOn(pack, account, def.id, values).then(() => (connector.kind(def.id).asks ? read(def) : connector.kind(def.id).trail ? trail(def) : undefined)));
  const trying = (what: string, job: Promise<unknown>) => job.catch((e: Error) => store.say(`${what} ${e.message}`));
  const read = (def: ConnectionDef) => trying(`Nothing new yet from "${def.name}".`, connector.run(pack, account, def.id).then(() => store.say(`Looked just now: ${def.name}.`)));
  const trail = (def: ConnectionDef) => trying("The history wasn't read.", connector.readTrail(pack, account, def.id).then((n) => store.say(n ? `${n.toLocaleString("en-GB")} new ${pack.pullWords[n === 1 ? 0 : 1]} read.` : `Read just now. Nothing new since the last time. The newest ${pack.pullWords[1]} can take an hour to show up in the game's own list.`)));
  return {
    warn, read, trail, type,
    turnOff: (def: ConnectionDef) => trying(`"${def.name}" is still on.`, connector.turnOff(pack, account, def.id)),
    openSite: (def: ConnectionDef, site: string) => trying(`${site} didn't open.`, connector.openSite(pack, account, def.id)),
    readFile: (def: ConnectionDef, text: string) => trying("Nothing was read.", connector.readFile(pack, account, def.id, text).then(() => store.say("The file was read."))),
    stop: () => void host.stopHelper(),
    listen: (def: ConnectionDef) => void trying(`"${def.name}" stopped.`, connector.listen(pack, account, def.id)),
    allow: (def: ConnectionDef) => void trying("Nothing changed.", connector.allow()),
    dialog: warning && (
      <Dialog title={`Before you turn on ${warning.name}`} onClose={() => warn(null)}>
        <p class={`risk ${warning.risk}`}>{RISK[warning.risk]}</p>
        <dl>
          <dt>What it uses</dt><dd>{warning.uses}</dd>
          <dt>Where it goes</dt><dd>{warning.sentTo}</dd>
          <dt>What could go wrong</dt><dd>{warning.couldGoWrong}</dd>
          <dt>What you get</dt><dd>{warning.gives}</dd>
          <dt>Without it</dt><dd>{warning.instead}</dd>
        </dl>
        <p>{connector.kind(warning.id).site ? `${connector.kind(warning.id).typed ? "Your password is never stored. The key you get for it is, encrypted on this computer." : "Your login is stored encrypted on this computer."} You can turn this off and erase it any time.` : "You can turn this off any time."}</p>
        <div class="buttons">
          <button type="button" class="quiet" autofocus onClick={() => warn(null)}>Leave it off</button>
          <button type="button" onClick={() => {
            const def = warning;
            warn(null);
            if (connector.toType(pack, account, def.id)) type(def);
            else void start(def);
          }}>I understand, turn it on</button>
        </div>
      </Dialog>
    ) || typing && (
      <Dialog title={`Sign in to ${connector.kind(typing.id).site}`} onClose={() => type(null)}>
        <p>There is no page of theirs to do this on, so you type it in here. It goes to {connector.kind(typing.id).site} once, over an encrypted connection. It is never saved or written down anywhere.</p>
        <TypedLogin fields={connector.toType(pack, account, typing.id) ?? []} leave={{ name: "Cancel", go: () => type(null) }} send={(values) => {
          type(null);
          void (isOn(state, account.id, typing.id) ? trying("You are still signed out.", connector.signInAgain(pack, account, typing.id, values).then(() => store.say("You are signed in again."))) : start(typing, values));
        }} />
      </Dialog>
    ),
  };
}

/** Something was heard and nobody but the person knows whose it is. Nothing is lost until they say so. */
function Whose({ store, state, connector, pack }: Props) {
  const q = connector.question;
  if (q?.pack.id !== pack.id) return null;
  const mine = state.accounts.filter((a) => a.packId === pack.id);
  const game = pack.shortName ?? pack.name, who = [q.name, q.uid && `UID ${q.uid}`].filter(Boolean).join(", ");
  const settle = (id: string | null) => void connector.settle(id).catch((e: Error) => store.say(`It wasn't saved yet. ${e.message}`));
  return (
    <aside class="offer owner-ask" aria-label="Whose account is this?">
      <p><strong>Whose account is this?</strong> {who ? `${game} says ${who}. ${mine.length === 1 && mine[0]!.uid ? `${mine[0]!.name} has UID ${mine[0]!.uid} here.` : "None of your accounts here has that UID."}` : `${game} didn't say which of your accounts is playing.`} Everything it heard is kept until you choose.</p>
      <div class="buttons">
        {mine.map((a) => <button type="button" key={a.id} onClick={() => settle(a.id)}>Save it to {a.name}</button>)}
        <button type="button" class="quiet" onClick={() => settle(null)}>It's another account</button>
      </div>
    </aside>
  );
}

const ALONE = "Without signing in";

/** How listening is going, or what it waits for. */
function Ear({ state, connector, pack, account, def }: Props & { def: ConnectionDef }) {
  const game = pack.shortName ?? pack.name;
  const at = state.data[account.id]?.heard?.at;
  const now = connector.listening === `${account.id}/${def.id}`;
  const may = connector.allowed;
  const waits = connector.late.has(pack.id) ? `${game} was running before LODEST4R was. Start the game once more, and it listens.`
    : may === "yes" ? `Starts by itself when you open ${game}.`
    : may === "old" ? "LODEST4R is newer than the permission you gave Windows, so Windows has to allow it once more."
    : `Allow it once, and it starts by itself whenever you open ${game}. Until then, press "Listen now" before you start the game.`;
  const missed = connector.went.get(pack.id)?.path.notes?.missed ?? 0;
  const [copied, setCopied] = useState("");
  const copy = () => navigator.clipboard.writeText(connector.report(pack) ?? "").then(() => setCopied("Copied"), () => setCopied("Copying was blocked here"));
  return <><p class="ear" role="status" data-now={now}>{now ? connector.hearing : waits}{now && connector.heardSoFar ? <small>{connector.heardSoFar}</small> : null}{at ? <small>Last read {when(at)}.</small> : null}</p>
    {connector.went.has(pack.id) && <p class="ear-went">{wentWell(pack, connector.went.get(pack.id)!)}{missed > 0 && ` Open the ${pack.pullWords[0]} history in the game once, and LODEST4R fetches what is missing from there.`} <button type="button" class="link" onClick={copy}>{copied || "Copy a report"}</button></p>}
  </>;
}

/** Where the pull history stands: it keeps itself up to date, or the game has to leave a new link first. */
function pastOf(connector: Connector, pack: GamePack) {
  const p = connector.past(pack), game = pack.shortName ?? pack.name, word = pack.pullWords[0];
  if (p.link === "other") return p.trouble;
  if (p.link === "over") return `The link to your history has run out. Open the ${word} history in ${game} once, and it is read by itself.`;
  if (p.link === "good") return `Your ${word} history keeps itself up to date. Last read ${when(p.read!)}. New ${pack.pullWords[1]} can take an hour to show up.`;
  return `Open the ${word} history in ${game} once. LODEST4R notices and reads it by itself.`;
}

/** What the game's own screen said last, or what it takes until it says something. */
function topOf(connector: Connector, pack: GamePack, account: Account) {
  const game = pack.shortName ?? pack.name, grows = connector.capless(pack, account);
  if (connector.blind) return `The screen can't be read here. ${connector.blind}`;
  if (grows) return `Your highest ${grows} has to be known first. Type it in once on the Today page.`;
  if (connector.strangers.has(pack.id)) return `The UID on the screen isn't the one of ${account.name}, so nothing was taken over.`;
  const seen = pack.stamina.flatMap((x) => { const s = connector.shown(account, x.id); return s ? [{ ...s, name: x.name }] : []; });
  if (seen.length) return `On the screen ${when(Math.max(...seen.map((s) => s.at)))}: ${seen.map((s) => `${s.value} of ${s.of} ${s.name}`).join(", ")}.`;
  return `Waits for ${game}. It reads as soon as your ${pack.stamina[0]!.name} stands at the top right of the game's screen.`;
}

/** The connections of a game, grouped by where they come from. */
function groupsOf(connector: Connector, pack: GamePack) {
  const kinds = pack.connections.map((def) => ({ def, kind: connector.kind(def.id) }));
  const sites = [...new Set(kinds.flatMap((k) => k.kind.site ?? []))];
  return [
    ...sites.map((site) => ({ name: site, note: kinds.some((k) => k.kind.site === site && k.kind.typed) ? "You type your login in once. Only what comes back for it is kept, encrypted on this computer." : "You sign in on their own page. After that each of these has its own switch.", of: kinds.filter((k) => k.kind.site === site) })),
    { name: ALONE, note: "", of: kinds.filter((k) => !k.kind.site && !k.kind.helper) },
    { name: "Running game", note: "", of: kinds.filter((k) => k.kind.helper) },
    // Typing a password in is the last resort, so it stands last.
  ].filter((g) => g.of.length).sort((a, b) => Number(a.of.some((k) => k.kind.typed)) - Number(b.of.some((k) => k.kind.typed)));
}
/** The leaf that shows all games together, and the first one that is about a single game. */
export const ALL = "all";
export const listOf = (connector: Connector, pack: GamePack) => groupsOf(connector, pack)[0]?.name ?? ALL;

/** Everything that can fill this account by itself, grouped by where it comes from. */
export function Connections(props: Props) {
  const { state, connector, everything, games, pack, account, renew } = props;
  const w = useWires(props), [other, change] = useState<ConnectionDef | null>(null);
  // Windows may have been told something else since the last time.
  useEffect(() => void connector.lookAllowed(), [connector]);
  const groups = groupsOf(connector, pack), whole = everything.view(whoOf(games));

  const row = ({ def, kind }: (typeof groups)[number]["of"][number]) => {
    const on = isOn(state, account.id, def.id);
    const wrong = on ? connector.trouble.get(`${account.id}/${def.id}`) : undefined, itself = wrong?.signIn && renew(account, def.id);
    const listening = connector.listening === `${account.id}/${def.id}`;
    return (
      <li class="connection" key={def.id} data-on={on}>
        <div>
          <strong>{def.name}</strong><p>{def.short ?? def.gives}</p>
          {kind.trail && on && <p class="ear">{pastOf(connector, pack)}</p>}
          {kind.screen && on && <p class="ear">{topOf(connector, pack, account)}</p>}
          {kind.helper && on && <Ear {...props} def={def} />}
          {wrong && <p class="wrong" role="alert">{wrong.text}</p>}
        </div>
        <Switch id={`wire-${def.id}`} on={on} label={def.name} onChange={(yes) => (yes ? w.warn(def) : void w.turnOff(def))} />
        {on && (
          <div class="buttons">
            {!wrong?.signIn && kind.asks && <button type="button" class="quiet" onClick={() => w.read(def)}>Update now</button>}
            {kind.trail && <button type="button" disabled={connector.reading !== ""} onClick={() => w.trail(def)}>{connector.reading === `${account.id}/${def.id}` ? "Reading…" : `Read my ${pack.pullWords[1]}`}</button>}
            {kind.helper && (listening
              ? <button type="button" class="quiet" onClick={w.stop}>Stop listening</button>
              : <>
                {connector.allowed !== "yes" && <button type="button" onClick={() => w.allow(def)}>{connector.allowed === "old" ? "Allow it again" : "Let it start by itself"}</button>}
                <button type="button" class="quiet" disabled={connector.listening !== ""} onClick={() => w.listen(def)}>Listen now</button>
              </>)}
            {kind.file && (
              <label class="file">Choose a file
                <input type="file" accept={kind.files} onChange={async (e) => {
                  const box = e.currentTarget;
                  const f = box.files?.[0];
                  if (!f) return;
                  const text = kind.bytes ? new TextDecoder("x-user-defined").decode(await f.arrayBuffer()) : await f.text();
                  box.value = "";
                  void w.readFile(def, text);
                }} />
              </label>
            )}
            {kind.paste && (
              <form class="inline" onSubmit={(e) => {
                e.preventDefault();
                const box = e.currentTarget.elements.namedItem("text") as HTMLInputElement;
                if (box.value.trim()) void w.readFile(def, box.value.trim());
                box.value = "";
              }}>
                <label for={`paste-${def.id}`}>{kind.paste}</label>
                <input id={`paste-${def.id}`} name="text" type="text" autocomplete="off" />
                <button type="submit" class="quiet">Read it</button>
              </form>
            )}
            {kind.typed && <button type="button" class={wrong?.signIn ? "" : "quiet"} onClick={() => w.type(def)}>Sign in again</button>}
            {kind.site && !kind.typed && <button type="button" class={wrong?.signIn ? "" : "quiet"} onClick={() => w.openSite(def, kind.site!)}>{wrong?.signIn ? "Sign in again" : `Open ${kind.site}`}</button>}
            {itself && <button type="button" class="link" onClick={itself}>Let it do this by itself…</button>}
          </div>
        )}
      </li>
    );
  };
  return (
    <>
      <Head title="Connections" side={`${pack.connections.filter((c) => isOn(state, account.id, c.id)).length} of ${pack.connections.length} on, for ${account.name}`} />
      <Whose {...props} />
      <Book id={`${pack.id}/connections`} label="Where it comes from" pages={[{ id: ALL, name: "Everything", note: `${whole.on} of ${whole.parts.length} on`, leaf: () => <AllAtOnce {...props} /> }, ...groups.map((g) => ({ id: g.name, name: g.name, note: `${g.of.filter((k) => isOn(state, account.id, k.def.id)).length} of ${g.of.length} on`, leaf: () => (
        <section>
          <h2 class="unseen">{g.name}</h2>
          {g.note && <p class="lede">{g.note}</p>}
          {((on) => on && <p class="whose-login">Signed in for {account.name}{account.uid && `, UID ${account.uid}`}. <button type="button" class="link" onClick={() => change(on.def)}>Use another account…</button></p>)(g.of.find((k) => k.kind.shared && isOn(state, account.id, k.def.id)))}
          <ul class="wires">{g.of.map(row)}</ul>
        </section>
      ) }))]} />
      {w.dialog}
      {other && <OtherOne pack={pack} account={account} site={connector.kind(other.id).site!} close={() => change(null)} go={() => { change(null); void connector.another(pack, account, other.id).catch((e: Error) => props.store.say(`Nothing was changed. ${e.message}`)); }} />}
    </>
  );
}

/** On a page that could fill itself: one line that says so and does it right there. */
export function Offer({ page, all, ...props }: Props & { page: string; all: () => void }): ComponentChildren {
  const w = useWires(props);
  const key = `later/${props.account.id}/${page}`;
  const [gone, set] = useState(() => localStorage.getItem(key) !== null);
  // Said once is enough, also after a restart.
  const hide = () => { localStorage.setItem(key, "1"); set(true); };
  // The one that is about this page alone comes first.
  const fits = props.pack.connections.filter((c) => c.pages?.includes(page)).sort((a, b) => a.pages!.length - b.pages!.length);
  if (props.connector.question?.pack.id === props.pack.id) return <Whose {...props} />;
  const busy = fits.find((c) => props.connector.trouble.has(`${props.account.id}/${c.id}`) && isOn(props.state, props.account.id, c.id));
  const none = !fits.some((c) => isOn(props.state, props.account.id, c.id));
  if (busy) return <aside class="offer"><p><strong>"{busy.name}" stopped.</strong> {props.connector.trouble.get(`${props.account.id}/${busy.id}`)!.text}</p><button type="button" onClick={all}>See Connections</button></aside>;
  // The very first visit: one press that fills in this game and all the others.
  if (page === "today" && !gone && !props.everything.going && !props.pack.connections.some((c) => isOn(props.state, props.account.id, c.id))) return (
    <aside class="offer">
      <p><strong>{props.pack.shortName ?? props.pack.name} can fill itself in{props.games.length > 1 && ", and so can your other games"}.</strong> You sign in with your account{props.games.length > 1 && "s"}, and from then on LODEST4R keeps {props.games.length > 1 ? "them" : "it"} up to date by itself.</p>
      <div class="buttons"><button type="button" onClick={props.turnOn}>Turn everything on…</button><button type="button" class="quiet" onClick={hide}>Not now</button></div>
    </aside>
  );
  // One press on the page itself is all it takes from now on.
  const back = page === "pulls" ? fits.find((c) => props.connector.kind(c.id).trail && isOn(props.state, props.account.id, c.id)) : undefined;
  if (back) return (
    <aside class="offer">
      <p>{pastOf(props.connector, props.pack)}</p>
      <div class="buttons"><button type="button" disabled={props.connector.reading !== ""} onClick={() => w.trail(back)}>{props.connector.reading ? "Reading…" : "Read now"}</button></div>
    </aside>
  );
  // Where there is something already, nothing pushes it down.
  const d = props.state.data[props.account.id], full = { pulls: Object.values(d?.pulls ?? {}).some((p) => p.length), people: d?.about.owned?.length, bag: d?.about.bag }[page];
  if (!fits[0] || !none || gone || full) return w.dialog || null;
  return (
    <aside class="offer">
      <p><strong>This page can fill itself in.</strong> {fits[0].short ?? fits[0].gives}</p>
      <div class="buttons"><button type="button" onClick={() => w.warn(fits[0]!)}>Turn on…</button><button type="button" class="quiet" onClick={hide}>Not now</button></div>
      {w.dialog}
    </aside>
  );
}
