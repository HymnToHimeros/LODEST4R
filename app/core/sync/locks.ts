// The locks of an account. Everything is locked here, on the person's own device, before it goes anywhere.
// The server never gets the name, the password, a code or a key. It only gets sums that it can compare, but that lead back to none of them.

const words = new TextEncoder();
const plain = new TextDecoder();
type Bytes = Uint8Array<ArrayBuffer>;
const bytesOf = (text: string): Bytes => words.encode(text) as Bytes;

export const toText = (b: Uint8Array): string => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
export const toBytes = (text: string): Bytes => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
/** The same, without the letters that mean something in an address. */
const toWord = (b: Uint8Array) => toText(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const toHex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
export const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

/** A name as it is shown. */
export const tidyName = (typed: string) => typed.normalize("NFKC").trim().replace(/\s+/g, " ");
/** However somebody types their name, it is the same one. */
export const nameOf = (typed: string) => tidyName(typed).toLowerCase();
/** What is wrong with a name, or nothing. */
export const wrongName = (typed: string) => { const n = [...nameOf(typed)].length; return n < 3 ? "A name needs at least 3 letters." : n > 40 ? "That name is too long." : ""; };

const COMMON = /^(.)\1*$|^(?:0123456789|1234567890|9876543210|qwertzuiop|qwertyuiop|password|passwort|lodest4r|lodestar|letmein|iloveyou)[\d!.?]*$/i;
/** What is wrong with a password, or nothing. It is the only thing between the account and somebody who knows the name. */
export function wrongPassword(typed: string, name = ""): string {
  const p = typed.normalize("NFKC");
  if ([...p].length < 10) return "That password is too short. It needs at least 10 letters.";
  if (COMMON.test(p) || (name && nameOf(p).replace(/[\d\W_]/g, "") === nameOf(name).replace(/[\d\W_]/g, ""))) return "That password is too easy to guess. Take a few words that don't belong together.";
  return "";
}

// ------------------------------------------------------------------ codes that are written down or scanned

/** No I, L, O or U, because they are taken for something else. */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const RECOVERY = 25, INVITE = 16;
const newCode = (n: number) => [...random(n)].map((b) => LETTERS[b % 32]).join("");
export const newRecovery = () => newCode(RECOVERY);
export const newInvite = () => newCode(INVITE);
/** How a code is shown, in groups that can be read out. */
export const grouped = (code: string) => code.match(code.length === RECOVERY ? /.{5}/g : /.{4}/g)!.join("-");
/** A code the way somebody typed it. Nothing if it can't be one. */
export function readCode(typed: string, what: "recovery" | "invite"): string | null {
  const c = typed.toUpperCase().replace(/[\s\-–—]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return c.length === (what === "recovery" ? RECOVERY : INVITE) && [...c].every((x) => LETTERS.includes(x)) ? c : null;
}

// ------------------------------------------------------------------ keys

const sum = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytesOf(text)));
/** Several things out of one secret, none of which leads to another. */
async function out(secret: Bytes) {
  const root = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits", "deriveKey"]);
  const how = (what: string) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: bytesOf(`lodest4r/1/${what}`) });
  return {
    word: async (what: string) => toWord(new Uint8Array(await crypto.subtle.deriveBits(how(what), root, 256))),
    lock: (what: string) => crypto.subtle.deriveKey(how(what), root, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
    print: (what: string) => crypto.subtle.deriveKey(how(what), root, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]),
  };
}

/** Slow on purpose, so that guessing takes forever. About half a second on a PC. */
const ROUNDS = 600_000;
async function slowly(typed: string, salt: string): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", bytesOf(typed), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt: await sum(salt), iterations: ROUNDS }, key, 512));
}
/** What the server calls somebody. It never hears the name itself, and trying out names is slow as well. */
export const whoOf = async (name: string) => toHex(await slowly(nameOf(name), "lodest4r/1/who")).slice(0, 40);

export interface Opened { who: string; /** What the server lets this person in by. */ pass: string; lock: CryptoKey }
export async function fromPassword(name: string, password: string): Promise<Opened> {
  const [who, slow] = await Promise.all([whoOf(name), slowly(password.normalize("NFKC"), `lodest4r/1/name/${nameOf(name)}`)]), root = await out(slow);
  return { who, pass: await root.word("sign-in"), lock: await root.lock("lock") };
}
export async function fromRecovery(code: string): Promise<{ proof: string; lock: CryptoKey }> {
  const root = await out(bytesOf(code));
  return { proof: await root.word("recovery/proof"), lock: await root.lock("recovery/lock") };
}
export async function fromInvite(code: string): Promise<{ id: string; lock: CryptoKey }> {
  const root = await out(bytesOf(code));
  return { id: await root.word("invite/id"), lock: await root.lock("invite/lock") };
}

const START = 12;
/** Locks something. `what` says what it is, and it only opens again as just that. */
export async function shut(lock: CryptoKey, what: string, inside: Bytes): Promise<string> {
  const iv = random(START), shutIt = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bytesOf(`lodest4r/1/${what}`) }, lock, inside));
  const all = new Uint8Array(START + shutIt.length);
  all.set(iv); all.set(shutIt, START);
  return toText(all);
}
/** Throws if it is the wrong key, if anybody changed anything in it, or if it is something else than `what`. */
export async function open(lock: CryptoKey, what: string, text: string): Promise<Bytes> {
  const all = toBytes(text);
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(0, START), additionalData: bytesOf(`lodest4r/1/${what}`) }, lock, all.subarray(START)));
}

/** The two keys of an account: one opens what was saved, the other the game logins. A phone only ever gets the first. */
export interface Secrets { data: Bytes; logins: Bytes }
export const newSecrets = (): Secrets => ({ data: random(32), logins: random(32) });
export const shutSecrets = (lock: CryptoKey, s: Secrets) => { const both = new Uint8Array(64); both.set(s.data); both.set(s.logins, 32); return shut(lock, "keys", both); };
export async function openSecrets(lock: CryptoKey, text: string): Promise<Secrets> {
  const both = await open(lock, "keys", text);
  if (both.length !== 64) throw new Error("These keys can't be read.");
  return { data: both.slice(0, 32), logins: both.slice(32) };
}
export const shutInvite = (lock: CryptoKey, name: string, data: Bytes) => shut(lock, "invite", bytesOf(JSON.stringify({ name, data: toText(data) })));
export async function openInvite(lock: CryptoKey, text: string): Promise<{ name: string; data: Bytes }> {
  const it = JSON.parse(plain.decode(await open(lock, "invite", text))) as { name: string; data: string };
  return { name: it.name, data: toBytes(it.data) };
}

// ------------------------------------------------------------------ papers

/** What a device works with. Neither can be read out of the browser again. */
export interface Keys { paper: CryptoKey; name: CryptoKey }
export async function keysOf(data: Bytes): Promise<Keys> {
  const root = await out(data);
  return { paper: await root.lock("paper"), name: await root.print("paper/name") };
}

/** One part of what is saved: each piece of it by its name, with the time it was changed last. */
export type Pieces = Record<string, [at: number, value: unknown]>;
export interface Paper { /** What is in it: "self", "now:game-main". */ of: string; /** Goes up when an older LODEST4R couldn't understand it any more. */ form: number; pieces: Pieces }

/** What a paper is called on the server. It doesn't say what is in it. */
export const callIt = async (keys: Keys, of: string) => toWord(new Uint8Array(await crypto.subtle.sign("HMAC", keys.name, bytesOf(of)))).slice(0, 32);

const through = async (b: Bytes, way: GenericTransformStream): Promise<Bytes> => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(way as ReadableWritablePair<Bytes, Bytes>)).arrayBuffer());

/** A paper, packed and locked. It only opens under its own name and with its own number, so nobody can pass off an old one or another one. */
export async function writePaper(keys: Keys, name: string, version: number, p: Paper): Promise<string> {
  return shut(keys.paper, `paper/${name}/${version}`, await through(bytesOf(JSON.stringify(p)), new CompressionStream("gzip")));
}
export async function readPaper(keys: Keys, name: string, version: number, body: string): Promise<Paper> {
  const p = JSON.parse(plain.decode(await through(await open(keys.paper, `paper/${name}/${version}`, body), new DecompressionStream("gzip")))) as Paper;
  if (typeof p?.of !== "string" || typeof p.form !== "number" || typeof p.pieces !== "object" || !p.pieces || (await callIt(keys, p.of)) !== name) throw new Error("This can't be read.");
  return p;
}
