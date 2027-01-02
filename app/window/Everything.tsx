import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { STAR } from "../../design/screens/Orbit";
import { Glyph } from "../../design/screens/parts";
import { Ring } from "../../design/screens/Ring";
import type { Store } from "../core/host";
import type { Theirs } from "../core/connection";
import type { Account, AppState, GamePack, Risk } from "../core/types";
import type { Choice, Connector } from "../ui/connections";
import type { Everything, Group, Part, View, Wait } from "../ui/everything";
import type { OpenGame } from "../ui/games";
import { Dialog, Switch } from "../ui/parts";

/** What everybody needs who shows or starts the one press. */
export interface Press {
  everything: Everything;
  games: OpenGame[];
  /** Asks whether everything may be switched on, with the one warning that comes before it. */
  turnOn: () => void;
  /** Opens a page of a game, or the list of its connections. */
  show: (packId: string, page?: string) => void;
  /** Opens the form that lets the sign-in of this connection renew itself. Missing where it can't, or already does. */
  renew: (account: Account, connectionId: string) => (() => void) | undefined;
}
interface Props extends Press { store: Store; state: AppState; connector: Connector }

/** Where it is remembered that somebody would rather sign in by hand. */
const LATER = "later/all/sign-back";
export const RISK: Record<Risk, string> = { low: "Low risk", medium: "Some risk", high: "High risk" };
const and = (names: string[]) => new Intl.ListFormat("en-GB").format([...new Set(names)]);
const nameOf = (p: GamePack) => p.shortName ?? p.name;
const gamesOf = (parts: Part[]) => and(parts.map((p) => nameOf(p.pack)));
/** "Gift codes and Events in this game and that one". A long list would only hide what matters. */
const whatOf = (parts: Part[]) => { const all = [...new Set(parts.map((p) => p.def.name))]; return `${and(all.length > 4 ? [...all.slice(0, 3), `${all.length - 3} more`] : all)} in ${gamesOf(parts)}`; };
export const whoOf = (games: OpenGame[]) => games.map(({ pack, account }) => ({ pack, account }));

/** A login that has to be typed in, because there is no page of theirs for it. It is handed on once and kept nowhere. */
export function TypedLogin({ fields, button = "Sign in", wrong, busy, send, leave }: { fields: { name: string; label: string; secret?: true }[]; button?: string; wrong?: string; busy?: boolean; send: (values: Record<string, string>) => void; leave: { name: string; go: () => void } }) {
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const box = e.currentTarget, values = Object.fromEntries([...new FormData(box)].map(([k, v]) => [k, String(v)]));
      box.reset();
      send(values);
    }}>
      {fields.map((f) => <label key={f.name}>{f.label}{f.secret ? <input name={f.name} type="password" required autocomplete="off" disabled={busy} /> : <input name={f.name} type="text" required autocomplete="off" spellcheck={false} disabled={busy} />}</label>)}
      {wrong && <p class="wrong" role="alert">{wrong}</p>}
      <div class="buttons"><button type="submit" disabled={busy}>{busy ? "Signing in…" : button}</button><button type="button" class="quiet" disabled={busy} onClick={leave.go}>{leave.name}</button></div>
    </form>
  );
}

/** Who somebody is in a game, as far as it is known. */
const person = ({ uid, name, level }: Partial<Theirs>) => [name, uid && `UID ${uid}`, level && `level ${level}`].filter(Boolean).join(", ");

/** Something about a sign-in that only the person can say: whether another game's is the right one here too, or whether this is somebody else. */
export function WhichOne({ c, connector, title: Title, step }: { c: Choice; connector: Connector; title?: "h2"; step?: ComponentChildren }) {
  const game = nameOf(c.pack), head = c.lends ? `${c.site} for ${game}` : `Another ${game} account`;
  return <>
    {Title && <Title>{head} {step}</Title>}
    {c.lends ? <>
      <p class="say">Sign in with the account you play {game} with. If it is one you signed in with already, nobody has to do it again.</p>
      <div class="buttons answers"><button type="button" onClick={() => connector.choose("")}>Sign in for {game}</button>
        {c.lends.map((l) => <button key={l.holder} type="button" class="quiet" onClick={() => connector.choose(l.holder)}>Same as {and(l.of.map((x) => nameOf(x.pack)))}<small>{person(l.who)}</small></button>)}
        <button type="button" class="link" onClick={() => connector.choose(null)}>Skip this one</button></div>
    </> : <>
      <p class="say">You signed in as {and(c.other!.map(person))}. Here {c.account.name} has UID {c.account.uid ?? c.account.heardAs}. If the new one is right, it takes that place: what {c.site} said about the other one goes, and what you typed and your {c.pack.pullWords[1]} stay.</p>
      <div class="buttons"><button type="button" onClick={() => connector.choose("")}>It's the right one</button><button type="button" class="quiet" onClick={() => connector.choose(null)}>Leave it out</button></div>
    </>}
  </>;
}
/** The same wherever somebody is, when a single switch asks for it. */
export const WhichDialog = ({ c, connector }: { c: Choice; connector: Connector }) => <Dialog kind="which-one" title={c.lends ? `${c.site} for ${nameOf(c.pack)}` : `Another ${nameOf(c.pack)} account`} onClose={() => connector.choose(null)}><WhichOne {...{ c, connector }} /></Dialog>;

/** Puts another account on one game. Said before the window opens, because it changes what stands here. */
export function OtherOne({ pack, account, site, close, go }: { pack: GamePack; account: Account; site: string; close: () => void; go: () => void }) {
  const game = nameOf(pack);
  return (
    <Dialog title={`Another ${site} account for ${game}`} onClose={close}>
      <p>{site}'s page opens empty, and you sign in with the account you play {game} with. Your other games keep theirs.</p>
      <p>Once it works, what {site} said about {account.uid ? `UID ${account.uid}` : "the other one"} goes, and the new one fills it in. What you typed and your {pack.pullWords[1]} stay. Close the window, and nothing changes.</p>
      <div class="buttons"><button type="button" class="quiet" autofocus onClick={close}>Leave it</button><button type="button" onClick={go}>Open {site}</button></div>
    </Dialog>
  );
}

/** What a way is called, what it does and what could go wrong, for all games together. `bare` are those that no website tells anything about. */
function told(g: Group, bare: string[]): { name: string; does: string; wrong: string } {
  if (g.once) return { name: `Your ${g.site} account, for ${gamesOf(g.parts)}`, ...g.once };
  switch (g.way) {
    case "history": return {
      name: "Pull histories", does: "When you open your pull history in a game, the game leaves a link on this computer. LODEST4R reads the history behind it by itself and keeps it, also after the game has forgotten it.",
      wrong: "It isn't an official way in, so an update can break it and the makers could object to it. Whoever has such a link can see your pulls for about a day. LODEST4R doesn't keep it.",
    };
    case "screen": return {
      name: "Stamina from the game's own screen", does: `While a game is in front, Windows reads the top right corner of its picture, where your stamina stands, like a photo.${bare.length ? ` No website tells it for ${and(bare)}, so there this is the only way.` : ""}`,
      wrong: "Nothing leaves this computer, and no picture is kept. A number can be misread, so each one is read twice and only counts if both agree.",
    };
    case "listen": return {
      name: "From the running game", does: "Listens to what a game and its server say to each other, and reads your savings and your whole bag from it. It starts by itself with the game. Windows asks you once whether it may.",
      wrong: "The makers of the games don't approve of tools like this. Your account is at your own risk, and nobody can promise that it stays without consequences. It can stop after a game update, and antivirus programs may complain about it.",
    };
    default: return {
      name: "Public lists", does: "Gift codes, events, what your goals need, and the characters you put on display in the game. No login. A file from another tool is only read when you pick one.",
      wrong: "These are public websites, some of them run by fans. Each one sees that somebody asked, and your UID where it is needed.",
    };
  }
}

/** The one warning before everything is switched on. It says what each way does and what could go wrong, and any of them can be left out. */
export function TurnOn({ state, connector, everything, games, close, begin }: Omit<Props, "turnOn" | "show" | "store" | "renew"> & { close: () => void; begin: (groups: Group[]) => void }) {
  const [who, choose] = useState(() => new Set(games.map((g) => g.account.id)));
  const [without, leave] = useState(() => new Set<string>());
  const flip = (all: Set<string>, id: string) => { const next = new Set(all); if (!next.delete(id)) next.add(id); return next; };
  const all = games.flatMap((game) => state.accounts.filter((a) => a.packId === game.pack.id).map((account, _, mine) => ({ game, account, name: mine.length > 1 ? `${nameOf(game.pack)}, ${account.name}` : nameOf(game.pack) })));
  const chosen = all.filter((x) => who.has(x.account.id)).map(({ game, account }) => ({ pack: game.pack, account })), groups = everything.ways(chosen), start = groups.filter((g) => !without.has(g.id));
  const bare = chosen.filter(({ pack }) => !pack.connections.some((c) => connector.kind(c.id).site)).map(({ pack }) => nameOf(pack));
  const typed = start.filter((g) => g.way === "typed").map((g) => g.site!);
  const asks = [
    ...start.filter((g) => g.way === "site").map((g) => { const each = and(g.parts.map((p) => nameOf(p.pack))), many = new Set(g.parts.map((p) => p.account.id)).size > 1; return `You sign in to ${g.site} on its own page, ${many ? `one after the other for ${each}` : `for ${each}`}.`; }), typed.length && `Your login for ${and(typed)} is typed in here.`,
    start.some((g) => g.way === "listen") && "Windows asks once whether LODEST4R may listen.", "Everything else happens by itself, and keeps itself up to date from then on.",
  ].filter(Boolean).join(" ");
  return (
    <Dialog kind="turn-on" title="Turn everything on" onClose={close}>
      <p class="lede">{groups.length ? asks : "Everything is on already in these games."}</p>
      {all.length > 1 && <div class="chips" role="group" aria-label="In these games">{all.map((x) => <button key={x.account.id} type="button" aria-pressed={who.has(x.account.id)} onClick={() => choose(flip(who, x.account.id))}><Glyph game={x.game} of="game" size={28} />{x.name}</button>)}</div>}
      {groups.map((g) => {
        const { name, does, wrong } = told(g, bare), on = !without.has(g.id);
        return (
          <div key={g.id} class={`way-on ${on ? "" : "left-out"}`}>
            <Switch id={`way-${g.id}`} on={on} label={name} onChange={() => leave(flip(without, g.id))} />
            <header><h3>{name}</h3><p class={`risk ${g.risk}`}>{RISK[g.risk]}</p></header>
            <p>{does}</p><p>{wrong}</p>
            <details><summary>{g.parts.length === 1 ? "What comes on" : `All ${g.parts.length} that come on`}</summary>{chosen.map(({ pack, account }) => { const mine = g.parts.filter((p) => p.account.id === account.id); return mine.length > 0 && <p key={account.id}><b>{nameOf(pack)}</b> {mine.map((p) => p.def.name).join(", ")}</p>; })}</details>
          </div>
        );
      })}
      <div class="buttons">
        <button type="button" class="quiet" autofocus onClick={close}>{groups.length ? "Leave it as it is" : "Close"}</button>
        {groups.length > 0 && <button type="button" disabled={!start.length} onClick={() => begin(start)}>I understand, turn it on</button>}
      </div>
    </Dialog>
  );
}

/** What to say once it is through. */
export function saidAfter({ on, parts, waits }: View) {
  const need = waits.length ? ` ${waits.length === 1 ? "One thing still waits" : `${waits.length} things still wait`} for you under Connections.` : "";
  return on === parts.length ? `Everything is on.${need}` : `${on} of ${parts.length} connections are on.${need || " Connections says why the rest stayed off."}`;
}

/** The same star as in the ring, so that a line below is found again up there. */
const Sign = ({ at }: { at: string }) => <svg class={`light is-${at}`} viewBox="-10 -10 20 20" aria-hidden="true"><path d={STAR} /></svg>;

/** One thing that only the person can do, with the button for it. */
function Need({ w, store, connector, everything, show, renew, type, quiet }: Pick<Props, "store" | "connector" | "everything" | "show" | "renew"> & { w: Wait; type: (p: Part) => void; quiet: boolean }) {
  const p = w.parts[0]!, game = nameOf(p.pack), site = w.site ?? p.def.name;
  const press = (name: string, go: () => unknown) => <button type="button" class={quiet ? "quiet" : ""} onClick={() => void go()}>{name}</button>;
  const open = () => connector.openSite(p.pack, p.account, p.def.id).catch((e: Error) => store.say(`${site} didn't open. ${e.message}`));
  const still = `${w.text} Until then ${w.parts.length > 1 ? "these stand" : "this stands"} still: ${whatOf(w.parts)}.`;
  const [title, text, button] = ((): [string, string | undefined, ComponentChildren?] => {
    switch (w.fix) {
      case "whose": {
        const of = connector.mates(p.account, p.def.id).filter((x) => x.account.id === x.holder && x.account.id !== p.account.id), from = of.length ? `${and(of.map((x) => nameOf(x.pack)))}'s ${site} sign-in` : `another ${site} sign-in`;
        return [`Is this your ${game} account?`, w.text ?? `${game} uses ${from}${p.account.uid ? `. In ${game} that is ${person(p.account)}` : ""}. If it isn't yours, sign in with the right one. What the wrong one filled in goes, and what you typed stays.`, <div class="buttons">
          {press(`Sign in for ${game}`, () => connector.another(p.pack, p.account, p.def.id).catch((e: Error) => store.say(`Nothing was changed. ${e.message}`)))}
          {!w.text && <button type="button" class="quiet" onClick={() => void connector.agree(p.account, connector.kind(p.def.id).login!)}>Yes, it's mine</button>}</div>];
      }
      case "sign in": { const itself = renew(p.account, p.def.id); return [`Sign in to ${site} once more${connector.kind(p.def.id).shared ? `, for ${gamesOf(w.parts)}` : ""}`, still, <>{press("Sign in", open)}{itself && <button type="button" class="link" onClick={itself}>Let it do this by itself…</button>}</>]; }
      case "type": return [`Sign in to ${site} once more`, still, press("Sign in", () => type(p))];
      case "website": return [`${site} needs you`, w.text, press(`Open ${site}`, open)];
      case "allow": return ["Windows has to allow the listening once", `For ${gamesOf(w.parts)}. Until then it doesn't start by itself.`, press("Allow it", () => connector.allow().catch((e: Error) => store.say(`Nothing changed. ${e.message}`)))];
      case "numbers": return ["Numbers you typed in yourself", `Your ${w.parts.length > 1 ? "accounts say" : "account says"} ${and(w.says!.length > 4 ? [...w.says!.slice(0, 3), `${w.says!.length - 3} more`] : w.says!)}. You typed something else, so nothing was replaced.`, press("Use theirs", () => everything.settle(w.parts))];
      case "history": return w.key === "history" ? ["Open your pull history in the game once", `In ${gamesOf(w.parts)}. That leaves a link on this computer, and LODEST4R notices and reads it by itself.`] : [`Another account's history in ${game}`, w.text];
      case "cap": return [`Your highest ${connector.capless(p.pack, p.account)} in ${game}`, `${w.text} Type it in once on its Today page.`, press("Open Today", () => show(p.pack.id, "today"))];
      case "uid": return [`Your UID in ${game}`, `${whatOf(w.parts)} can't be looked up without it.`, (
        <form class="inline" onSubmit={(e) => {
          e.preventDefault();
          const uid = (e.currentTarget.elements.namedItem("uid") as HTMLInputElement).value.trim();
          if (uid) void store.do({ do: "editAccount", accountId: p.account.id, name: p.account.name, server: p.account.server, uid }).then(() => connector.tick());
        }}><input name="uid" type="text" inputMode="numeric" pattern="[0-9]{6,12}" title="Only the digits" required autocomplete="off" placeholder="UID" aria-label={`Your UID in ${game}`} /><button type="submit" class="quiet">Save</button></form>
      )];
    }
  })();
  return <li><Sign at="you" /><span><strong>{title}</strong>{text && <small>{text}</small>}</span>{button}</li>;
}

/** The first leaf of the Connections page: one press for every game, how it is going, and what still needs somebody. */
export function AllAtOnce({ store, state, connector, everything, games, turnOn, show, renew }: Props) {
  const [typing, type] = useState<Part | null>(null), [ending, end] = useState(false), [later, leave] = useState(() => localStorage.getItem(LATER) !== null);
  const who = whoOf(games), { parts, on, waits, apart, wrong } = everything.view(who), total = parts.length, most = on > total / 2, { asks, going } = everything;
  // Switching off is for every account, also for those that nobody is looking at.
  const lit = everything.view(everything.everybody(who)).parts.filter((p) => p.on);
  // Whoever leaves while something is asked of them hears where it goes on.
  useEffect(() => {
    everything.watched++;
    return () => { everything.watched--; setTimeout(() => { if (!everything.watched && everything.asks && everything.asks.way !== "listen") store.say(`${everything.asks.site} still waits for you, under Connections.`); }, 400); };
  }, [everything, store]);
  /** With two accounts in a game, its name alone doesn't say which one is meant. */
  const forWhom = (of: Part[]) => and(of.map((p) => (state.accounts.filter((a) => a.packId === p.pack.id).length > 1 ? `${nameOf(p.pack)}, ${p.account.name}` : nameOf(p.pack))));
  const arcs = games.map((g) => {
    const mine = parts.filter((p) => p.account.id === g.account.id);
    return { id: g.pack.id, name: nameOf(g.pack), skin: g.skin.id, sign: <Glyph game={g} of="game" size={34} />, on: mine.filter((p) => p.on).length, lights: mine.map((p) => ({ id: p.def.id, name: `${nameOf(g.pack)}: ${p.def.name}`, at: p.stand.at })) };
  });
  // Once everything stands, the one thing that would still ask for somebody every few days.
  const ends = going || later ? undefined : parts.find((p) => p.on && p.stand.at === "good" && connector.kind(p.def.id).runsOut && renew(p.account, p.def.id)), site = ends && connector.kind(ends.def.id).site;
  const step = everything.steps > 1 && <small>{everything.step} of {everything.steps}</small>, skip = { name: "Skip this one", go: () => void everything.skip() };
  return (
    <section aria-label="Everything at once">
      <div class="at-once">
        <Ring arcs={arcs} label={`${on} of ${total} connections are on. ${arcs.map((a) => `${a.name} ${a.on} of ${a.lights.length}`).join(", ")}.`} open={show}><b>{on}</b><span>of {total} on</span></Ring>
        <div role="status">
          {connector.choice && going ? <WhichOne c={connector.choice} connector={connector} title="h2" step={step} /> : asks?.way === "site" ? <>
            <h2>{connector.kind(asks.parts[0]!.def.id).shared ? `Sign in to ${asks.site} for ${forWhom(asks.parts)}` : `Sign in to ${asks.site}`} {step}</h2>
            <p class="say">A window of theirs has opened. Sign in there with the account you play {gamesOf(asks.parts)} with, and it closes by itself. If Google turns you away, use your email and password.</p>
            <div class="buttons"><button type="button" class="quiet" onClick={skip.go}>{skip.name}</button></div>
          </> : asks?.way === "typed" ? <>
            <h2>Sign in to {asks.site} {step}</h2>
            <p class="say">There is no page of theirs for this, so you type it in here{state.accounts.filter((a) => a.packId === asks.part.pack.id).length > 1 && `, for ${asks.part.account.name}`}. It goes to {asks.site} once and is never saved.</p>
            <TypedLogin key={asks.part.account.id} fields={asks.fields} wrong={asks.wrong} busy={asks.sending} send={(v) => everything.typed(v)} leave={skip} />
          </> : asks ? <>
            <h2>Windows has a question {step}</h2>
            <p class="say">Say yes there, and LODEST4R may listen whenever one of your games starts. It is asked this once for all of them.</p>
          </> : going ? <>
            <h2>Filling your games</h2>
            <p class="say">This takes a few minutes. Meanwhile you can go anywhere in LODEST4R.</p>
          </> : on === total ? <>
            <h2>Everything is on</h2>
            <p class="say">{waits.length ? `${waits.length === 1 ? "One thing" : `${waits.length} things`} below still ${waits.length === 1 ? "needs" : "need"} you. The rest keeps itself up to date.` : "LODEST4R keeps your games up to date by itself. Nothing needs you."}</p>
          </> : <>
            <h2>{most ? "Most of it is on" : on ? "Turn on the rest" : "Turn everything on"}</h2>
            <p class="say">{most ? "What is on keeps itself up to date. The rest stays off until you want it." : on ? "What is on already stays as it is. You are only asked for what is still missing." : "Sign in with your own accounts, one after the other. From then on LODEST4R fills all your games by itself: stamina, check-ins, gift codes, characters and pulls."}</p>
            <div class="buttons"><button type="button" class={most ? "quiet" : ""} onClick={turnOn}>{on ? "Turn on the rest…" : "Turn everything on…"}</button></div>
          </>}
        </div>
      </div>
      {!going && waits.length > 0 && <section class="needs-you"><h3>Waiting for you</h3><ul class="rows">{waits.map((w) => <Need key={w.key} {...{ w, store, connector, everything, show, renew, type }} quiet={!most} />)}</ul></section>}
      {!going && apart.length > 0 && <section class="needs-you"><h3>Stayed off</h3><ul class="rows">{apart.map((x) => <li key={x.text}><Sign at="off" /><span><strong>{whatOf(x.parts)}</strong><small>{x.text}</small></span></li>)}</ul></section>}
      {!going && wrong.length > 0 && <section class="needs-you"><h3>Tried again by itself</h3><ul class="rows">{wrong.map((x) => <li key={x.text}><Sign at="wrong" /><span><strong>{whatOf(x.parts)}</strong><small>{x.text}</small></span></li>)}</ul></section>}
      {ends && <aside class="offer"><p><strong>{site} can sign itself back in{connector.kind(ends.def.id).shared && ` for ${and(connector.mates(ends.account, ends.def.id).map((x) => nameOf(x.pack)))}`}.</strong> Part of its sign-in ends every few days. Type your login in once, and LODEST4R does the rest from then on.</p><div class="buttons"><button type="button" class={waits.length ? "quiet" : ""} onClick={renew(ends.account, ends.def.id)}>Show me</button><button type="button" class="quiet" onClick={() => { localStorage.setItem(LATER, "1"); leave(true); }}>Not now</button></div></aside>}
      {lit.length > 0 && !going && <p class="all-off"><button type="button" class="link" onClick={() => end(true)}>Turn everything off…</button></p>}
      {typing && (
        <Dialog title={`Sign in to ${connector.kind(typing.def.id).site}`} onClose={() => type(null)}>
          <p>It goes to {connector.kind(typing.def.id).site} once, over an encrypted connection. It is never saved or written down anywhere.</p>
          <TypedLogin fields={connector.toType(typing.pack, typing.account, typing.def.id) ?? []} leave={{ name: "Cancel", go: () => type(null) }} send={(v) => {
            const p = typing;
            type(null);
            void connector.signInAgain(p.pack, p.account, p.def.id, v).then(() => store.say("You are signed in again."), (e: Error) => store.say(`You are still signed out. ${e.message}`));
          }} />
        </Dialog>
      )}
      {ending && (
        <Dialog title="Turn everything off" onClose={() => end(false)}>
          <p>{lit.length === 1 ? "The one connection" : `All ${lit.length} connections`} in {gamesOf(lit)} {lit.length === 1 ? "goes" : "go"} off, and the sign-ins for them are erased from this computer. What was read so far stays, and you can go on by typing.</p>
          <div class="buttons"><button type="button" class="quiet" autofocus onClick={() => end(false)}>Keep it on</button><button type="button" class="danger" onClick={() => { end(false); void everything.off(who).then(() => store.say("Everything is off, and the sign-ins are erased."), (e: Error) => store.say(e.message)); }}>Turn everything off</button></div>
        </Dialog>
      )}
    </section>
  );
}
