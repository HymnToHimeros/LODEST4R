import { useState } from "preact/hooks";
import { when } from "../../core/days";
import type { Host, Store } from "../../core/host";
import type { Keeper } from "../../core/sync/keeper";
import type { AppState } from "../../core/types";
import type { Left } from "../../ui/account";
import { useLook } from "../../ui/AccountParts";
import { messageOf, useJob } from "../../ui/Boxes";
import type { Connector, Use } from "../../ui/connections";
import type { SignIn } from "../../ui/logins";
import { Dialog, Switch } from "../../ui/parts";
import { OtherOne } from "../Everything";
import type { Renew } from "../SignBackIn";
import { STAR } from "../../../design/screens/Orbit";
import { Glyph } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";

interface Props extends Renew { host: Host; store: Store; state: AppState; connector: Connector; keeper?: Keeper; games: Game[]; /** Opens a game's connections. */ wires: (gameId: string) => void; /** Goes to where somebody makes an account or signs in to it. */ toAccount: () => void }
const and = (names: string[]) => new Intl.ListFormat("en-GB").format([...new Set(names)]);
const gamesOf = (s: SignIn) => and(s.uses.map((x) => x.pack.shortName ?? x.pack.name));

/** Every sign-in for the games in one place: whether it renews itself, and who may use it besides this computer. */
export function GameLogins({ host, store, state, connector, keeper, games, logins, renew, wires, toAccount }: Props) {
  const all = logins.signIns(), inside = Boolean(keeper?.name), [asking, ask] = useState<{ what: "keep" } | { what: "leave"; s: SignIn } | { what: "other"; x: Use } | null>(null);
  const { look, fresh } = useLook(keeper), { busy, wrong, run, tell } = useJob();
  const say = (job: Promise<unknown>) => void job.catch((e) => store.say(messageOf(e)));
  const close = () => { tell(""); ask(null); };
  const there = (s: SignIn) => look?.logins.find((l) => s.uses.some((x) => `${x.account.id}_${x.plan.part}` === l.slot));
  /** Left there by another computer, or by this one before it was signed out. */
  const others = look?.logins.filter((l) => !all.some((s) => there(s) === l)) ?? [], kept = Object.keys(state.safe ?? {}).filter((k) => !k.endsWith("-again")).length;
  const takeBack = (l: Left) => say(logins.takeBack(l.slot).then(fresh));
  const first = state.accounts[0]?.packId;
  return (
    <>
      <section>
        <p class="lede">{all.length ? "Where LODEST4R is signed in for your games. Each login lies locked on this computer, and nobody can look at it, not even you." : "LODEST4R isn't signed in anywhere yet. Turn a connection on, and its sign-in stands here."}</p>
        {!all.length && first && <div class="buttons"><button type="button" onClick={() => wires(first)}>Connections</button></div>}
      </section>
      {all.map((s) => {
        const { plan: { name, again, alone, typed }, browser } = s, lost = s.uses.find((x) => connector.trouble.get(`${x.account.id}/${x.id}`)?.signIn), twice = all.filter((x) => x.plan.id === s.plan.id).length > 1, copy = there(s);
        const open = () => { const x = lost ?? s.uses[0]!; return typed ? wires(x.pack.id) : say(connector.openSite(x.pack, x.account, x.id)); };
        return (
          <section key={browser} class={`login ${lost ? "is-lost" : ""}`}>
            <header>
              <span class="of-games">{games.filter((g) => s.uses.some((x) => x.pack.id === g.content.id)).map((g) => <Glyph key={g.content.id} game={g} of="game" size={40} />)}</span>
              <div><h2>{name}{twice && `, ${s.plan.whose ? gamesOf(s) : s.uses[0]!.account.name}`}</h2><p><svg class={`light is-${lost ? "wrong" : "good"}`} viewBox="-10 -10 20 20" aria-hidden="true"><path d={STAR} /></svg>{lost ? "Signed out" : "Signed in"} for {gamesOf(s)}{lost && `. ${connector.trouble.get(`${lost.account.id}/${lost.id}`)!.text}`}</p></div>
              <button type="button" class={lost ? "" : "quiet"} onClick={open}>{lost ? "Sign in" : typed ? "Connections" : `Open ${name}`}</button>
            </header>
            <ul class="rows">
              {s.plan.whose && [...new Map(s.uses.map((x) => [x.account.id, x])).values()].map((x) => { const game = x.pack.shortName ?? x.pack.name; return (
                <li key={x.account.id}><span>{game}{state.accounts.filter((a) => a.packId === x.pack.id).length > 1 && `, ${x.account.name}`}<small>{x.account.uid ? `UID ${x.account.uid}${x.account.level ? `, level ${x.account.level}` : ""}` : "Its UID isn't known yet"}</small></span><button type="button" class="quiet" aria-label={`Use another account for ${game}`} onClick={() => ask({ what: "other", x })}>Use another account</button></li>
              ); })}
              {again && host.renewing ? (
                <li><span>Sign back in by itself<small class={s.again?.over ? "wrong" : ""}>{s.again?.over ? `${name} no longer takes the key it gave for this. Type your login in once more` : s.again ? `The last new login came ${when(s.again.at)}` : again.why}</small></span>
                  {s.again?.over && <button type="button" onClick={() => renew(s)}>Type it in</button>}
                  <Switch id={`again-${browser}`} on={Boolean(s.again)} label={`Let ${name} sign itself back in`} onChange={(on) => (on ? renew(s) : say(logins.end(s)))} /></li>
              ) : <li><span>{alone ? "It renews itself" : "When it runs out"}<small>{alone ?? "You sign in once more. LODEST4R can't do that by itself there"}</small></span></li>}
              {s.away && host.account && (
                <li><span>Check in every day, also while this computer is off<small class={copy?.ok === false ? "wrong" : ""}>{!inside ? "Your LODEST4R account can do that for you" : copy ? copy.ok === false ? `It didn't work ${when(Date.parse(copy.said!))}. ${copy.trouble ?? ""}` : copy.said ? `Done ${when(Date.parse(copy.said))}` : "It starts with the next round" : "The LODEST4R server does it, with a copy of this login"}</small></span>
                  {inside ? <>
                    {copy?.ok === false && <button type="button" onClick={() => say(logins.leave(s).then(fresh))}>Leave a new copy</button>}
                    <Switch id={`away-${browser}`} on={Boolean(copy)} label={`Check in on ${name} every day, also while this computer is off`} onChange={(on) => (on ? ask({ what: "leave", s }) : say(logins.takeBack(copy!.slot).then(fresh)))} />
                  </> : <button type="button" class="quiet" onClick={toAccount}>Your account</button>}</li>
              )}
            </ul>
          </section>
        );
      })}
      {others.length > 0 && <section>
        <h2>Left on the server by another computer</h2>
        <ul class="rows">{others.map((l) => <li key={l.slot}><span>A login for the daily check-in<small>Since {when(Date.parse(l.given))}{l.trouble && `. ${l.trouble}`}</small></span><button type="button" class="quiet" onClick={() => takeBack(l)}>Take it back</button></li>)}</ul>
      </section>}
      {host.account && host.renewing && <section>
        <h2>On your other computers</h2>
        <ul class="rows">
          <li><span>Keep my game logins in my account<small>{!inside ? "With a LODEST4R account, another computer of yours is signed in for your games at once" : state.settings.keepLogins && !logins.kept ? `Another computer of yours keeps its logins there${kept ? `, ${kept === 1 ? "one" : kept} so far` : ""}. Those of this computer stay here` : state.settings.keepLogins ? kept ? `${kept === 1 ? "One login is" : `${kept} logins are`} there, locked. Turn a connection on on another computer, and nobody has to sign in` : "Nothing is there yet. Each login goes there as soon as it was used" : "Then nobody has to sign in again on another computer of yours"}</small></span>
            {inside && state.settings.keepLogins && !logins.kept && <button type="button" class="quiet" onClick={() => say(logins.keepAll(false))}>Take them all out</button>}
            {inside ? <Switch id="keep-logins" on={logins.kept} label="Keep my game logins in my account" onChange={(on) => (on ? ask({ what: "keep" }) : say(logins.keepAll(false)))} /> : <button type="button" class="quiet" onClick={toAccount}>Your account</button>}</li>
        </ul>
      </section>}
      {asking?.what === "other" && <OtherOne pack={asking.x.pack} account={asking.x.account} site={asking.x.plan.name} close={close} go={() => { const { x } = asking; close(); void connector.another(x.pack, x.account, x.id).catch((e) => store.say(`Nothing was changed. ${messageOf(e)}`)); }} />}
      {asking?.what === "keep" && (
        <Dialog title="Keep your game logins in your account?" onClose={() => busy || close()}>
          <p class="risk medium">Some risk</p>
          <dl>
            <dt>What you get</dt><dd>Turn a connection on on another computer of yours, and it is signed in already. When one of them gets a new login, the others get it too.</dd>
            <dt>What leaves this computer</dt><dd>Your saved logins for websites, locked with a key that only goes to computers where you typed your LODEST4R password. The server can't open them, and neither can your phone.</dd>
            <dt>What could go wrong</dt><dd>Whoever knows your LODEST4R password could use these logins. So it has to be one that nobody can guess.</dd>
          </dl>
          {wrong && <p class="wrong" role="alert">{wrong}</p>}
          <div class="buttons"><button type="button" class="quiet" autofocus disabled={busy} onClick={close}>Leave it off</button><button type="button" disabled={busy} onClick={() => void run(async () => { await logins.keepAll(true); close(); })}>{busy ? "Locking them…" : "I understand, turn it on"}</button></div>
        </Dialog>
      )}
      {asking?.what === "leave" && (
        <Dialog title="Check in while this computer is off?" onClose={() => busy || close()}>
          <p class="risk high">High risk</p>
          <dl>
            <dt>What you get</dt><dd>The LODEST4R server presses {asking.s.plan.name}'s daily check-in for you, in every game of this sign-in.</dd>
            <dt>What leaves this computer</dt><dd>A copy of this login. Everything else in your account is locked so that the server can't read it. This copy it can read, or it couldn't use it. It uses it for the check-in alone, and it is erased there as soon as you turn this off.</dd>
            <dt>What could go wrong</dt><dd>Whoever broke into that server could use your {asking.s.plan.name} account. And {asking.s.plan.name} doesn't officially allow anybody to check in for you.</dd>
            <dt>Without it</dt><dd>LODEST4R checks in for you whenever this computer is on.</dd>
          </dl>
          {wrong && <p class="wrong" role="alert">{wrong}</p>}
          <div class="buttons"><button type="button" class="quiet" autofocus disabled={busy} onClick={close}>Leave it off</button><button type="button" disabled={busy} onClick={() => void run(async () => { await logins.leave(asking.s); fresh(); close(); })}>{busy ? "Sending the copy…" : "I understand, turn it on"}</button></div>
        </Dialog>
      )}
    </>
  );
}
