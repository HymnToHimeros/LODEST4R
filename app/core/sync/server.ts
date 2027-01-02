import { DOOR } from "../live";

// Talks to the LODEST4R server about one account. What goes through here is locked already, or is only a sum (see locks.ts).

/** One question to the server and its answer, whatever it says. Throws only if there was no answer. */
export type Way = (path: string, body: unknown, headers: Record<string, string>) => Promise<{ status: number; text: string }>;
/** What this device may do with the account: `token` holds for an hour, `again` gets the next one. */
export interface Session { token: string; again: string; until: number }

/** The server said no. Its words are meant for the person. */
export class ServerNo extends Error { constructor(readonly status: number, text: string) { super(text); } }
/** This device isn't signed in any more, because somebody signed it out or the account is gone. */
export class SignedOut extends Error { constructor() { super("This device was signed out of the account."); } }

/** What the sign-in service says when a session is really over. Anything else that refuses, such as a filter on the way, says nothing about that. */
const OVER = new Set(["refresh_token_not_found", "refresh_token_already_used", "session_not_found", "session_expired", "user_not_found", "user_banned"]);
const read = (text: string): Record<string, unknown> | null => { try { return JSON.parse(text) as Record<string, unknown>; } catch { return null; } };
const MINUTE = 60_000;
const QUIET = "The LODEST4R server doesn't answer properly right now.";

/** Making an account, getting into one and erasing it. */
export async function askAccount<T>(way: Way, what: string, more: Record<string, unknown>, token?: string): Promise<T> {
  const { status, text } = await way("/functions/v1/account", { do: what, ...more }, { apikey: DOOR, ...(token && { authorization: `Bearer ${token}` }) });
  const got = read(text);
  if (status === 200 && got) return got as T;
  throw new ServerNo(status, typeof got?.error === "string" ? got.error : QUIET);
}

const sessionOf = (got: Record<string, unknown> | null, now: number): Session | null =>
  typeof got?.access_token === "string" && typeof got.refresh_token === "string" ? { token: got.access_token, again: got.refresh_token, until: now + Number(got.expires_in) * 1000 } : null;

/** With what was worked out from the name and the password. */
export async function signIn(way: Way, who: string, pass: string): Promise<Session> {
  const { status, text } = await way("/auth/v1/token?grant_type=password", { email: `${who}@name.lodest4r.invalid`, password: pass }, { apikey: DOOR });
  const s = status === 200 ? sessionOf(read(text), Date.now()) : null;
  if (s) return s;
  throw new ServerNo(status, status === 400 ? "This name and this password don't belong together." : status === 429 ? "That was tried too often. Wait a while and try again." : QUIET);
}

/** Ends a session. If the server doesn't hear of it, the session can still be ended from another device. */
export const leave = (way: Way, s: Session) => way("/auth/v1/logout?scope=local", {}, { apikey: DOOR, authorization: `Bearer ${s.token}` }).then(() => {}, () => {});

/** A device that is signed in. It gets itself the next pass in time, and tells `keep` about it before it is used. */
export class Line {
  private next?: Promise<Session>;
  constructor(private way: Way, private session: Session, private keep: (s: Session) => Promise<void>) {}

  private async fresh(): Promise<Session> {
    const { status, text } = await this.way("/auth/v1/token?grant_type=refresh_token", { refresh_token: this.session.again }, { apikey: DOOR });
    const got = read(text), s = status === 200 ? sessionOf(got, Date.now()) : null;
    if (!s) {
      // Only a clear no means that it is over. Anything else may be better in a minute.
      if (status >= 400 && status < 500 && (OVER.has(String(got?.error_code)) || OVER.has(String(got?.code)))) throw new SignedOut();
      throw new ServerNo(status, QUIET);
    }
    this.session = s;
    await this.keep(s);
    return s;
  }
  /** Two questions at once must not both ask for the next pass, because each one holds only once. */
  async pass(anew = false): Promise<string> {
    if (!anew && this.session.until - Date.now() > 2 * MINUTE) return this.session.token;
    this.next ??= this.fresh().finally(() => { this.next = undefined; });
    return (await this.next).token;
  }

  /** One of the doors in server/database/100_accounts.sql. */
  async door<T>(name: string, more: Record<string, unknown> = {}): Promise<T> {
    for (let again = false; ; again = true) {
      const { status, text } = await this.way(`/rest/v1/rpc/${name}`, more, { apikey: DOOR, authorization: `Bearer ${await this.pass(again)}` });
      if (status >= 200 && status < 300) return (text ? JSON.parse(text) : null) as T;
      const no = read(text);
      if (status === 401 && no?.code === "PT401") throw new SignedOut();
      // The pass ran out after all, such as on a PC whose clock is wrong.
      if (status === 401 && !again) continue;
      throw new ServerNo(status, typeof no?.code === "string" && no.code.startsWith("PT") && typeof no.message === "string" ? no.message : QUIET);
    }
  }
  account<T>(what: string, more: Record<string, unknown> = {}): Promise<T> {
    return this.pass().then((token) => askAccount<T>(this.way, what, more, token));
  }
}
