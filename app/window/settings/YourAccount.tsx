import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { dayOf, when } from "../../core/days";
import type { AccountHere, Host, Store } from "../../core/host";
import { backupText } from "../../core/state";
import { comeBack, enter, erase, invite, make, newCodeFor, newPassword, type Came } from "../../core/sync/account";
import type { Keeper } from "../../core/sync/keeper";
import { grouped, readCode, toText, wrongName, wrongPassword } from "../../core/sync/locks";
import type { AppState } from "../../core/types";
import { deviceName, PAGE, type Look } from "../../ui/account";
import { Dialog } from "../../ui/parts";
import { TwoAnswers } from "../../ui/TwoAnswers";
import { Star } from "../../../design/screens/Orbit";
import { keep, useKept } from "../../../design/screens/parts";
import { Code } from "./Code";

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** Something the person waits for, and what went wrong with it. */
function useJob() {
  const [busy, set] = useState(false), [wrong, tell] = useState("");
  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    set(true);
    tell("");
    try { await job(); } catch (e) { tell(messageOf(e)); } finally { set(false); }
  };
  return { busy, wrong, tell, run };
}

interface Field { name: string; label: string; note?: string; secret?: "new" | "old"; code?: true; first?: string }
/** A few boxes. What was typed stays there until it worked. */
export function Boxes({ id, fields, button, wait, busy, wrong, danger, send, children }: { id: string; fields: Field[]; button: string; /** What stands on the button meanwhile. */ wait: string; busy: boolean; wrong: string; danger?: boolean; send: (v: Record<string, string>) => void; children?: ComponentChildren }) {
  const [shown, show] = useState(false), first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <form class="door-in" onSubmit={(e) => { e.preventDefault(); send(Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]))); }}>
      {fields.map((f, i) => (
        <div key={f.name}>
          <label for={`${id}-${f.name}`}>{f.label}</label>
          <span class="box">
            <input ref={i === 0 ? first : undefined} id={`${id}-${f.name}`} name={f.name} type={(f.secret && !shown ? "password" : "text") as "text"} required defaultValue={f.first} spellcheck={false} autocapitalize={f.code ? "characters" : "none"} autocomplete={f.secret ? (f.secret === "new" ? "new-password" : "current-password") : f.code ? "off" : "username"} aria-describedby={f.note ? `${id}-${f.name}-note` : undefined} disabled={busy} />
            {f.secret && <button type="button" class="link" aria-pressed={shown} onClick={() => show(!shown)}>{shown ? "Hide" : "Show"}</button>}
          </span>
          {f.note && <small id={`${id}-${f.name}-note`}>{f.note}</small>}
        </div>
      ))}
      {wrong && <p class="wrong" role="alert">{wrong}</p>}
      <div class="buttons"><button type="submit" class={danger ? "danger" : ""} disabled={busy}>{busy ? wait : button}</button>{children}</div>
    </form>
  );
}

const PASSWORD = "At least 10 letters. A few words in a row are good and easy to remember";
const ANYWHERE = "Your games, numbers and goals are the same on this computer and on your phone, also while this computer is off.";

/** The recovery code, for the only time anybody can see it. */
function Recovery({ code, host, store, done }: { code: string; host: Host; store: Store; done: () => void }) {
  return (
    <section class="calm-page">
      <div class="sign" aria-hidden="true"><i /><Star /></div>
      <h2>Write this down</h2>
      <p class="lede">If you ever forget your password, this code is the only way back into your account. Nobody can look it up for you, and it is shown only now.</p>
      <p class="code-card" aria-label="Recovery code">{grouped(code).split("-").map((g, i) => <b key={i}>{g}</b>)}</p>
      <div class="buttons"><button type="button" onClick={done}>I have written it down</button><button type="button" class="quiet" onClick={() => void host.copy(grouped(code)).then(() => store.say("The code is copied. Put it somewhere safe, such as where you keep your passwords."), (e: Error) => store.say(e.message))}>Copy it</button></div>
    </section>
  );
}

type Door = "start" | "make" | "enter" | "lost";
const DOOR = "account/door";
/** Opens the page right where somebody signs in who has an account. */
export const toSignIn = () => keep(DOOR, "enter" satisfies Door);
/** Nobody is signed in here. */
function Outside({ keeper, come }: { keeper: Keeper; /** Signs this computer in, and shows a code if there is one. */ come: (c: Came, recovery?: string) => Promise<void> }) {
  const [at, go] = useKept<Door>(DOOR, "start"), { busy, wrong, tell, run } = useJob(), { way } = keeper.ground;
  const to = (d: Door) => { tell(""); go(d); };
  const name: Field = { name: "name", label: "Name" };
  const back = <button type="button" class="quiet" disabled={busy} onClick={() => to("start")}>Back</button>;
  if (at === "make") return (
    <section class="calm-page">
      <h2>Make your account</h2>
      <p class="lede">A name and a password are all it needs. No email, no phone number.</p>
      <Boxes key="make" id="make" fields={[{ ...name, note: "Only you ever see it. Capital letters don't matter" }, { name: "password", label: "Password", secret: "new", note: PASSWORD }]} button="Make the account" wait="Making it…" busy={busy} wrong={wrong} send={({ name, password }) => void run(async () => {
        const no = wrongName(name!) || wrongPassword(password!, name);
        if (no) throw new Error(no);
        const { recovery, ...came } = await make(way, name!, password!);
        await come(came, recovery);
      })}>{back}</Boxes>
    </section>
  );
  if (at === "enter") return (
    <section class="calm-page">
      <h2>Sign in</h2>
      <p class="lede">What is on this computer and what is in your account are put together. Nothing is thrown away.</p>
      <Boxes key="enter" id="enter" fields={[name, { name: "password", label: "Password", secret: "old" }]} button="Sign in" wait="Signing in…" busy={busy} wrong={wrong} send={({ name, password }) => void run(async () => come(await enter(way, name!, password!)))}>{back}</Boxes>
      <p><button type="button" class="link" disabled={busy} onClick={() => to("lost")}>I forgot my password</button></p>
    </section>
  );
  if (at === "lost") return (
    <section class="calm-page">
      <h2>Back in with your recovery code</h2>
      <p class="lede">It is the code of 25 letters you wrote down when you made the account. Every other device is signed out after this.</p>
      <Boxes key="lost" id="lost" fields={[name, { name: "code", label: "Recovery code", code: true }, { name: "password", label: "A new password", secret: "new", note: PASSWORD }]} button="Let me in" wait="Opening it…" busy={busy} wrong={wrong} send={({ name, code, password }) => void run(async () => {
        const is = readCode(code!, "recovery"), no = (!is && "That code can't be right. It has 25 letters and numbers.") || wrongPassword(password!, name);
        if (no) throw new Error(no);
        await come(await comeBack(way, name!, is!, password!));
      })}>{back}</Boxes>
    </section>
  );
  return (
    <>
      <section class="calm-page">
        <div class="sign" aria-hidden="true"><i /><Star /></div>
        <h2>{keeper.trouble ? "You were signed out here" : "LODEST4R on every device"}</h2>
        <p class="lede">{keeper.trouble ? `${keeper.trouble} Everything on this computer is still here.` : ANYWHERE}</p>
        <div class="buttons"><button type="button" onClick={() => to(keeper.trouble ? "enter" : "make")}>{keeper.trouble ? "Sign in again" : "Make an account"}</button></div>
        <p><button type="button" class="link" onClick={() => to(keeper.trouble ? "make" : "enter")}>{keeper.trouble ? "Make a new account" : "I have one already"}</button></p>
      </section>
      <section>
        <h2>Good to know</h2>
        <ul class="plain-list">
          <li>Everything is locked on this computer before it leaves it, and only your own devices can open it. Nobody else can read it, not even whoever looks after the server.</li>
          <li>So nobody can give you a new password either. That is what the recovery code is for, which you get at the start.</li>
          <li>Without an account LODEST4R works exactly as before, and everything stays on this computer.</li>
        </ul>
      </section>
    </>
  );
}

/** The code that lets a phone in, once. */
export function PhoneIn({ keeper, host, store, close }: { keeper: Keeper; host: Host; store: Store; close: () => void }) {
  const [made, set] = useState<{ code: string; id: string; until: number } | null>(null), [at, turn] = useState<"open" | "used" | "over">("open"), [wrong, tell] = useState("");
  const [round, again] = useState(0);
  useEffect(() => {
    let here = true, t = 0;
    const { line, data, name } = keeper;
    set(null); turn("open"); tell("");
    if (!line || !data) return tell("Sign in again on this computer first.");
    invite(line, name, data).then((i) => {
      if (!here) return;
      set(i);
      const look = async () => {
        const now = Date.now() > i.until ? "over" : await line.door<"open" | "used" | "over">("invite_look", { id: i.id }).catch(() => "open" as const);
        if (!here) return;
        turn(now);
        if (now === "open") t = window.setTimeout(look, 2500);
      };
      t = window.setTimeout(look, 4000);
    }, (e) => here && tell(messageOf(e)));
    return () => { here = false; clearTimeout(t); void line.door("invite_end").catch(() => {}); };
  }, [keeper, round]);
  const link = made && `${PAGE}#${made.code}`;
  return (
    <Dialog title={at === "used" ? "Your phone is in" : "Point your phone's camera here"} onClose={close}>
      {at === "used" ? <p>It shows your games from now on, wherever you are. This computer can be off.</p>
        : wrong ? <p class="wrong" role="alert">{wrong}</p>
        : at === "over" ? <p>This code ran out. Codes hold for a quarter of an hour.</p>
        : !made ? <p aria-busy="true">One moment.</p> : (
          <>
            <Code text={link!} />
            <p class="code-card small" aria-label="The same code to type in">{grouped(made.code).split("-").map((g, i) => <b key={i}>{g}</b>)}</p>
            <p class="note">Press the link that appears. Your phone asks for these letters only if it can't read the picture. The code works once, for a quarter of an hour.</p>
          </>
        )}
      <div class="buttons">
        {at !== "used" && (wrong || at === "over") && <button type="button" onClick={() => again(round + 1)}>Make a new code</button>}
        {at === "open" && link && <button type="button" class="quiet" onClick={() => void host.copy(link).then(() => store.say("The address is copied. Whoever opens it gets into your account, so send it only to yourself."), (e: Error) => store.say(e.message))}>Copy the address</button>}
        <button type="button" class={at === "used" ? "" : "quiet"} onClick={close}>Done</button>
      </div>
    </Dialog>
  );
}

type Asking = "phone" | "password" | "code" | "out" | "erase" | { day: string } | { device: string; name: string };
const dayName = (day: string) => new Date(`${day}T12:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

/** Somebody is signed in here. */
function Inside({ keeper, host, store, state, showCode }: { keeper: Keeper; host: Host; store: Store; state: AppState; showCode: (code: string) => void }) {
  const [look, see] = useState<Look | null>(null), [asking, ask] = useState<Asking | null>(null), [wrong, tell] = useState("");
  const account = host.account!, { way } = account, { name } = keeper, { line } = keeper;
  const fresh = () => void line?.door<Look>("account_look").then((l) => { see(l); tell(""); }, (e) => tell(messageOf(e)));
  useEffect(fresh, [line]);
  const close = () => ask(null);
  const stands = keeper.busy ? "Looking…" : keeper.trouble || (keeper.waiting ? "Something new goes to your account in a moment" : keeper.last ? "Everything here is in your account" : "Looking…");
  const today = dayOf(Date.now()), days = look?.days ?? [];
  return (
    <>
      <section class="whose-account">
        <div class="sign" aria-hidden="true"><i /><Star /></div>
        <div><h2>{name}</h2><p class={keeper.trouble ? "wrong" : "lede"} role="status">{stands}</p></div>
      </section>
      <TwoAnswers store={store} state={state} />
      <section>
        <ul class="rows">
          <li><span>Use LODEST4R on your phone<small>Anywhere, also while this computer is off. It needs no app, only its camera once</small></span><button type="button" onClick={() => ask("phone")}>Show the code</button></li>
        </ul>
      </section>
      <section>
        <h2>Signed in</h2>
        {look ? (
          <ul class="rows">
            {look.devices.map((d) => <li key={d.id}><span>{deviceName(d.what)}<small>{d.here ? "This one" : `Seen ${when(Date.parse(d.seen))}`}</small></span>{!d.here && <button type="button" class="quiet small" aria-label={`Sign out ${deviceName(d.what)}`} onClick={() => ask({ device: d.id, name: deviceName(d.what) })}>Sign out</button>}</li>)}
          </ul>
        ) : <p class={wrong ? "wrong" : "note"}>{wrong || "One moment."}</p>}
      </section>
      <section>
        <h2>Your account</h2>
        <ul class="rows">
          {days.length > 0 && <li class="with-pick"><span>Go back to an earlier day<small>Your account remembers how everything stood for a few days</small></span><select id="earlier-day" aria-label="Go back to" value="" onChange={(e) => { const day = e.currentTarget.value; e.currentTarget.value = ""; if (day) ask({ day }); }}><option value="">Choose a day</option>{days.map((d) => <option key={d} value={d}>{d === today ? "This morning" : dayName(d)}</option>)}</select></li>}
          <li><span>Password<small>Changing it signs every other device out</small></span><button type="button" class="quiet" onClick={() => ask("password")}>Change it</button></li>
          <li><span>Recovery code<small>For the day you forget your password. A new one takes the place of the old one</small></span><button type="button" class="quiet" onClick={() => ask("code")}>New code</button></li>
          <li><span>Sign out on this computer<small>Everything stays here. It only stops going to your account</small></span><button type="button" class="quiet" onClick={() => ask("out")}>Sign out</button></li>
          <li><span>Erase the account<small>Everything that is on the server, for good</small></span><button type="button" class="quiet" onClick={() => ask("erase")}>Erase it…</button></li>
        </ul>
      </section>
      {asking === "phone" && <PhoneIn keeper={keeper} host={host} store={store} close={() => { close(); fresh(); }} />}
      {asking === "password" && <WithPassword title="Change your password" fields={[{ name: "old", label: "The password you have now", secret: "old" }, { name: "next", label: "The new one", secret: "new", note: PASSWORD }]} button="Change it" wait="Changing it…" close={close} go={async ({ old, next }) => {
        const no = wrongPassword(next!, name);
        if (no) throw new Error(no);
        await keeper.renew((await newPassword(way, name, old!, next!)).session);
        store.say("Your new password counts from now on. Every other device was signed out.");
      }} />}
      {asking === "code" && <WithPassword title="Make a new recovery code" text="The old code stops working. The new one is shown once, so have something to write with." fields={[{ name: "password", label: "Your password", secret: "old" }]} button="Make a new code" wait="Making it…" close={close} go={async ({ password }) => showCode(await newCodeFor(way, name, password!))} />}
      {asking === "out" && (
        <Dialog title="Sign out on this computer?" onClose={close}>
          <p>Everything stays here, and everything stays in your account. They only stop telling each other what is new.</p>
          <div class="buttons"><button type="button" class="quiet" autofocus onClick={close}>Stay signed in</button><button type="button" onClick={() => { close(); void keeper.out().catch((e: Error) => store.say(e.message)); }}>Sign out</button></div>
        </Dialog>
      )}
      {asking === "erase" && <WithPassword title="Erase the account?" text="Everything on the server is erased for good: your games, the earlier days, every signed-in device and every game login left there. What is on this computer stays. What is on your phone goes." fields={[{ name: "password", label: "Your password", secret: "old" }]} button="Erase everything" wait="Erasing…" danger close={close} go={async ({ password }) => {
        await erase(way, name, password!);
        await keeper.out(true);
        store.say("Your account is erased. Nothing of it is left on the server.");
      }} />}
      {typeof asking === "object" && asking && "device" in asking && (
        <Dialog title={`Sign out the ${asking.name}?`} onClose={close}>
          <p>It sees nothing new any more, and what it shows is erased there as soon as somebody opens it. You can let it in again any time.</p>
          <div class="buttons"><button type="button" class="quiet" autofocus onClick={close}>Leave it in</button><button type="button" onClick={() => { const { device } = asking; close(); void line?.door("device_end", { device }).then(fresh, (e: Error) => store.say(messageOf(e))); }}>Sign it out</button></div>
        </Dialog>
      )}
      {typeof asking === "object" && asking && "day" in asking && <Earlier day={asking.day} {...{ keeper, host, store, state, close }} />}
    </>
  );
}

/** Something that only counts with the password. */
function WithPassword({ title, text, fields, button, wait, danger, go, close }: { title: string; text?: string; fields: Field[]; button: string; wait: string; danger?: boolean; go: (v: Record<string, string>) => Promise<void>; close: () => void }) {
  const { busy, wrong, run } = useJob();
  return (
    <Dialog title={title} onClose={() => busy || close()}>
      {text && <p>{text}</p>}
      <Boxes id="again" fields={fields} button={button} wait={wait} danger={danger} busy={busy} wrong={wrong} send={(v) => void run(async () => { await go(v); close(); })}><button type="button" class="quiet" disabled={busy} onClick={close}>Cancel</button></Boxes>
    </Dialog>
  );
}

function Earlier({ day, keeper, host, store, state, close }: { day: string; keeper: Keeper; host: Host; store: Store; state: AppState; close: () => void }) {
  const { busy, wrong, run } = useJob();
  return (
    <Dialog title={day === dayOf(Date.now()) ? "Back to this morning?" : `Back to ${dayName(day)}?`} onClose={() => busy || close()}>
      <p>Everything stands again as it did when that day began, on this computer and on your other devices. What came after it is gone there.</p>
      {host.saveBackup && <p>What you have now is put into your Documents first, as a backup.</p>}
      {wrong && <p class="wrong" role="alert">{wrong}</p>}
      <div class="buttons">
        <button type="button" class="quiet" autofocus disabled={busy} onClick={close}>Keep what I have</button>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          const where = await host.saveBackup?.(backupText(state), `LODEST4R before going back ${dayOf(Date.now())}`);
          await keeper.back(day);
          store.say(`Everything stands as it did ${day === dayOf(Date.now()) ? "this morning" : `on ${dayName(day)}`}.${where ? ` What you had is saved as ${where}.` : ""}`);
          close();
        })}>{busy ? "Going back…" : "Go back"}</button>
      </div>
    </Dialog>
  );
}

/** Signs this computer in, and hands over the key for the game logins. */
async function bring(keeper: Keeper, account: AccountHere, came: Came) {
  await keeper.come(came);
  if (came.logins) await account.key(toText(came.logins));
  void keeper.turn();
}

/** The person's own LODEST4R account: making one, what it does, and every way out of it. */
export function YourAccount({ host, store, state, keeper }: { host: Host; store: Store; state: AppState; keeper?: Keeper }) {
  const [code, show] = useState("");
  if (!keeper || !host.account) return <section><h2>Your account</h2><p class="lede">{ANYWHERE}</p><p class="note">This works in the Windows app only.</p></section>;
  const { account } = host;
  if (code) return <Recovery code={code} host={host} store={store} done={() => show("")} />;
  return keeper.name ? <Inside {...{ keeper, host, store, state }} showCode={show} /> : <Outside keeper={keeper} come={async (came, recovery) => {
    if (!recovery) return bring(keeper, account, came);
    // The account is there already, so its code has to be seen whatever happens now.
    show(recovery);
    await bring(keeper, account, came).catch((e) => store.say(`Your account is made, but this computer couldn't keep its sign-in. ${messageOf(e)}`));
  }} />;
}
