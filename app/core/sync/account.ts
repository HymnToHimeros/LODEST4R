import { fromInvite, fromPassword, fromRecovery, newInvite, newRecovery, newSecrets, openInvite, openSecrets, shutInvite, shutSecrets, tidyName, whoOf, type Secrets } from "./locks";
import { askAccount, leave, Line, ServerNo, signIn, type Session, type Way } from "./server";

// Making an account and getting into it, from the person's side. All the sums are done here. See locks.ts for what the server hears of it.

/** Somebody who just came in. `logins` opens the game logins, and a device that came in with a code doesn't get it. */
export interface Came { name: string; session: Session; data: Uint8Array<ArrayBuffer>; logins?: Uint8Array<ArrayBuffer> }
type Locks = { pass: string; code: string; was?: string };

const line = (way: Way, s: Session) => new Line(way, s, async () => {});

/** The recovery code is only ever shown this once. Nobody can look it up again. */
export async function make(way: Way, name: string, password: string): Promise<Came & { recovery: string }> {
  const [me, recovery, secrets] = [await fromPassword(name, password), newRecovery(), newSecrets()], back = await fromRecovery(recovery);
  const { session } = await askAccount<{ session: Session }>(way, "make", { who: me.who, pass: me.pass, proof: back.proof, locks: { pass: await shutSecrets(me.lock, secrets), code: await shutSecrets(back.lock, secrets) } });
  return { name: tidyName(name), session, ...secrets, recovery };
}

/** The keys, out of the lock that fits. While a password is being changed there are two for a moment. */
async function unlock(lock: CryptoKey, ...locked: (string | undefined)[]): Promise<Secrets> {
  for (const l of locked) if (l) try { return await openSecrets(lock, l); } catch { /* The other one, then. */ }
  throw new Error("Your keys on the server don't fit this password. Use your recovery code.");
}
async function inside(way: Way, name: string, password: string) {
  const me = await fromPassword(name, password), session = await signIn(way, me.who, me.pass);
  const locks = await line(way, session).door<Locks>("account_locks");
  return { me, session, locks, secrets: await unlock(me.lock, locks.pass, locks.was) };
}

export async function enter(way: Way, name: string, password: string): Promise<Came> {
  const { session, secrets } = await inside(way, name, password);
  return { name: tidyName(name), session, ...secrets };
}

/** With the code another device shows. */
export async function comeIn(way: Way, code: string): Promise<Came> {
  const { id, lock } = await fromInvite(code), { session, box } = await askAccount<{ session: Session; box: string }>(way, "join", { id });
  return { session, ...(await openInvite(lock, box)) };
}

/** Without the password, but with the recovery code. Signs every other device out. */
export async function comeBack(way: Way, name: string, recovery: string, password: string): Promise<Came> {
  const [who, { proof, lock }] = [await whoOf(name), await fromRecovery(recovery)];
  const { code } = await askAccount<{ code: string }>(way, "look", { who, proof });
  const secrets = await openSecrets(lock, code), me = await fromPassword(name, password);
  const { session } = await askAccount<{ session: Session }>(way, "recover", { who, proof, pass: me.pass, locks: { pass: await shutSecrets(me.lock, secrets), code } });
  return { name: tidyName(name), session, ...secrets };
}

/** Signs every device out. This one goes on with the session it gives back. */
export async function newPassword(way: Way, name: string, old: string, next: string): Promise<Came> {
  const was = await inside(way, name, old), me = await fromPassword(name, next);
  await line(way, was.session).account("repass", { pass: me.pass, locks: { pass: await shutSecrets(me.lock, was.secrets), code: was.locks.code } });
  return { name: tidyName(name), session: await signIn(way, me.who, me.pass), ...was.secrets };
}

/** For somebody who lost the recovery code but knows the password. The old one stops working. */
export async function newCodeFor(way: Way, name: string, password: string): Promise<string> {
  const { session, locks, secrets } = await inside(way, name, password), l = line(way, session), recovery = newRecovery(), back = await fromRecovery(recovery);
  try { await l.account("recode", { proof: back.proof, locks: { pass: locks.pass, code: await shutSecrets(back.lock, secrets) } }); }
  // It was only signed in for this, and shouldn't stand in the list of devices.
  finally { await leave(way, session); }
  return recovery;
}

/** Everything on the server, for good. */
export async function erase(way: Way, name: string, password: string): Promise<void> {
  const me = await fromPassword(name, password);
  const { left } = await line(way, await signIn(way, me.who, me.pass)).account<{ left: number }>("erase");
  if (left !== 0) throw new ServerNo(500, "Not everything could be erased. Try again.");
}

/** A code that lets one more device in, once and for a quarter of an hour. */
export async function invite(l: Line, name: string, data: Uint8Array<ArrayBuffer>): Promise<{ code: string; id: string; until: number }> {
  const code = newInvite(), { id, lock } = await fromInvite(code);
  return { code, id, until: Date.parse(await l.door<string>("invite_make", { id, box: await shutInvite(lock, name, data) })) };
}
