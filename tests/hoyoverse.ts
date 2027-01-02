import type { Ask, LoginPlan, Puzzle } from "../app/core/connection";
import type { AccountHere, Host } from "../app/core/host";
import type { Kept } from "../app/core/sync/keeper";
import type { Way } from "../app/core/sync/server";

// HoYoverse and the Windows side in small, for tests: who is signed in, which logins still count, and what a login is allowed to do. Nobody in here is real.

type Bag = Record<string, any>;
interface Saved { hosts: string[]; open: string[]; cookie: Record<string, string>; typed: boolean }

/** HoYoverse: who somebody is, which of their logins still count, and what it wants to know from them. */
export function hoyoverse() {
  let n = 0;
  const it = {
    aid: "777", mid: "mid_one", games: ["hk4e_global", "hkrpg_global", "nap_global"],
    main: new Set<string>(), codes: new Set<string>(), keys: new Set<string>(),
    wants: [] as ("slide" | "old slide" | "mail")[], code: "246810", refuses: 0, down: false, /** It hands out a login that is no good. */ broken: false, /** What the key brings instead of an answer. */ says: 0,
    asked: [] as string[], mails: 0,
    /** Ends everything but the key, as it does after some days. */
    endAll: () => { it.main.clear(); it.codes.clear(); },
    login: () => { const l = `main${++n}`, c = `codes${n}`; if (!it.broken) { it.main.add(l); it.codes.add(c); } return { l, c }; },
    answer(a: Ask, cookie: Bag): { said: Bag; head?: Bag } {
      const path = new URL(a.url).pathname.split("/").at(-1)!, body = a.body ? (JSON.parse(a.body) as Bag) : {};
      it.asked.push(path);
      if (it.down) throw new Error("HoYoverse couldn't be reached. Are you online?");
      if (path === "appLoginByPassword") {
        if (it.refuses) return { said: { retcode: it.refuses, message: "no", data: null } };
        const proof = a.headers["x-rpc-aigis"]?.split(";"), seen = proof && (JSON.parse(atob(proof[1]!)) as Bag);
        if (it.wants[0]?.endsWith("slide")) {
          const v4 = it.wants[0] === "slide";
          if (proof?.[0] === "s1" && (v4 ? seen!.pass_token : seen!.geetest_validate) === "moved") it.wants.shift();
          else return { said: { retcode: -3101, message: "check", data: null }, head: { "x-rpc-aigis": JSON.stringify({ session_id: "s1", mmt_type: 1, data: JSON.stringify({ gt: "gt1", challenge: "ch1", new_captcha: 1, use_v4: v4, risk_type: "slide" }) }) } };
        }
        if (it.wants[0] === "mail") {
          const told = a.headers["x-rpc-verify"] ? (JSON.parse(a.headers["x-rpc-verify"]) as Bag) : undefined;
          if (told?.risk_ticket === "risk" && JSON.parse(told.verify_str).ticket === "ticket" && it.mails < 0) it.wants.shift();
          else return { said: { retcode: -3239, message: "verify", data: null }, head: { "x-rpc-verify": JSON.stringify({ risk_ticket: "risk", verify_str: JSON.stringify({ ticket: "ticket", verify_type: "email" }) }) } };
        }
        it.keys.add("key1");
        return { said: { retcode: 0, data: { token: { token: "key1", token_type: 1 }, user_info: { aid: it.aid, mid: it.mid, email: "s***e@example.com" } } } };
      }
      if (path === "createEmailCaptchaByActionTicket") { it.mails = 1; return { said: { retcode: 0 } }; }
      if (path === "verifyActionTicketPartly") { const good = body.email_captcha === it.code; if (good) it.mails = -1; return { said: { retcode: good ? 0 : -3205, message: "code" } }; }
      if (path === "getBySToken") {
        if (it.says || !it.keys.has(cookie.stoken) || cookie.mid !== it.mid) return { said: { retcode: it.says || -100, message: "over" } };
        const { l, c } = it.login();
        return { said: { retcode: 0, message: "OK", data: { tokens: [{ token_type: 2, token: l }, { token_type: 4, token: c }] } } };
      }
      if (path === "getUserGameRolesByCookie") return { said: it.main.has(cookie.ltoken_v2) ? { retcode: 0, data: { list: it.games.map((game_biz, i) => ({ game_biz, region: "os_euro", /* Who it is stands in the login itself. */ game_uid: `${(cookie.ltuid_v2 as string)[0]}0000000${i}` })) } } : { retcode: -100, message: "login" } };
      if (path === "genAuthKeyByCookieToken") return { said: it.codes.has(cookie.cookie_token_v2) ? { retcode: 0, data: { authkey: "k" } } : { retcode: -100, message: "login" } };
      throw new Error(`Nobody answers ${path}.`);
    },
  };
  return it;
}

/** What Windows does with saved logins (app/shell/src/login.rs), and a person at the window. */
export function windows(hoyo: ReturnType<typeof hoyoverse>, { way, person = () => true }: { way?: Way; person?: () => boolean } = {}) {
  const logins = new Map<string, Saved>(), log: string[] = [], said: string[] = [], notes = new Map<string, string>();
  const disk = { text: null as string | null, kept: null as Kept | null, key: "" };
  let open: string | null = null, looks = 0;
  const place = (all: any, path: string): { in: any; at: string } | undefined => {
    let at = all;
    const steps = path.split("/");
    for (const [i, s] of steps.entries()) {
      if (at == null) return undefined;
      if (i === steps.length - 1) return { in: at, at: s };
      const one = /^\[(\w+)=(.*)\]$/.exec(s);
      at = one ? (at as Bag[]).find((x) => String(x[one[1]!]) === one[2]) : at[s];
    }
    return undefined;
  };
  /** Asks, takes out what belongs to a login, and lets only the rest be seen. */
  const ask = (a: Ask, cookie: Bag) => {
    said.push(JSON.stringify(a));
    const { said: body, head } = hoyo.answer(a, cookie), found: Record<string, string> = {};
    for (const [name, places] of Object.entries(a.keep ?? {})) for (const p of places) { const t = place(body, p); if (t?.in?.[t.at]) { found[name] = String(t.in[t.at]); t.in[t.at] = "kept"; } }
    return { text: JSON.stringify({ ...body, ...(a.show?.length && { head: Object.fromEntries(Object.entries(head ?? {}).filter(([k]) => a.show!.includes(k))) }) }), found };
  };
  const need = (key: string) => { const l = logins.get(key); if (!l) throw new Error("There is no saved login. Sign in again."); return l; };
  const mark = (l: Saved) => `mark of ${Object.values(l.cookie).join()}`;
  const account: AccountHere | undefined = way && {
    way, keep: async (k) => { disk.kept = structuredClone(k); if (!k) disk.key = ""; }, kept: async () => structuredClone(disk.kept), note: async (of, t) => void (t === null ? notes.delete(of) : notes.set(of, t)), notes: async () => Object.fromEntries(notes),
    key: async (k) => { disk.key = k; },
    shut: async (slot) => { if (!disk.key) throw new Error("Sign in with your password once more."); const l = logins.get(slot); return l ? { text: btoa(JSON.stringify({ with: disk.key, slot, l, dust: Math.random() })), mark: mark(l) } : null; },
    open: async (slot, text) => { const x = JSON.parse(atob(text)) as { with: string; slot: string; l: Saved }; if (x.with !== disk.key || x.slot !== slot) throw new Error("That login in the account can't be opened on this PC."); logins.set(`${slot}-next`, x.l); return mark(x.l); },
    give: async (slot, site, headers) => way("/rest/v1/rpc/login_give", { slot, site, cookies: need(slot).cookie, what: ["check-in"] }, headers),
  };
  const host = {
    load: async () => ({ text: disk.text, previous: null }), save: async (t: string, base: number) => { if (disk.text && JSON.parse(disk.text).rev !== base) return false; disk.text = t; return true; }, onOtherSave: () => {},
    openLogin: async (browser: string) => { if (open) throw new Error("A window is open already."); [open, looks] = [browser, 0]; log.push(`open ${browser}`); },
    lookLogin: async (_browser: string, key: string, plan: LoginPlan) => {
      if (!open) return "closed";
      if (++looks < 3) return "waiting";
      // Nobody leaves a window open for ever.
      if (!person() || looks > 30) { open = null; return "closed"; }
      const old = logins.get(key);
      if (old?.cookie.ltuid_v2 === hoyo.aid && hoyo.main.has(old.cookie.ltoken_v2!)) return "same";
      const { l, c } = hoyo.login();
      const all: Record<string, string> = { ltoken_v2: l, ltuid_v2: hoyo.aid, ltmid_v2: hoyo.mid, cookie_token_v2: c, account_id_v2: hoyo.aid, account_mid_v2: hoyo.mid };
      logins.set(key, { hosts: plan.hosts, open: plan.open ?? [], typed: false, cookie: Object.fromEntries(plan.cookies[0]!.map((x) => [x, all[x]!])) });
      return "new";
    },
    closeLogin: async () => { open = null; },
    forgetLogin: async (key: string) => { if (logins.delete(key) && !/-(new|next)$/.test(key)) log.push(`forget ${key}`); },
    forgetBrowser: async (browser: string) => void log.push(`erase ${browser}`),
    ask: async (key: string, a: Ask) => { if (/-again(-next)?$/.test(key)) throw new Error("This only brings new logins."); return ask(a, need(key).cookie).text; },
    askOpen: async (hosts: string[], a: Ask) => { if (!hosts.includes(new URL(a.url).host)) throw new Error("This login may not be sent there."); return ask(a, {}).text; },
    renewing: {
      swap: async (key: string, hosts: string[], a: Ask) => { const { text, found } = ask(a, {}); if (Object.keys(found).length === Object.keys(a.keep!).length) logins.set(key, { hosts, open: [], cookie: found, typed: true }); return text; },
      renew: async (key: string, slots: [string, string[]][], by: NonNullable<LoginPlan["again"]>) => {
        const k = need(key), a = by.ask(), { text, found } = ask(a, Object.fromEntries(a.cookies!.map((c) => [c, k.cookie[c]]))), have: Record<string, string> = { ...k.cookie, ...found }, made: string[] = [];
        if (Object.keys(found).length) for (const [slot, names] of slots) {
          const old = logins.get(slot);
          if (!old || old.typed || !by.whose.cookies.some((c) => old.cookie[c] === have[by.whose.part]) || !names.every((c) => have[by.parts[c]!])) continue;
          logins.set(`${slot}-next`, { ...old, cookie: Object.fromEntries(names.map((c) => [c, have[by.parts[c]!]!])) });
          made.push(slot);
        }
        return { answer: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(text) as Bag).filter(([, v]) => typeof v !== "object"))), slots: made };
      },
      settle: async (slot: string, good: boolean, first = false) => { const next = logins.get(`${slot}-next`), goes = good && (first || logins.has(slot)); if (goes) logins.set(slot, next!); logins.delete(`${slot}-next`); return goes; },
      prove: async (browser: string, p: Puzzle): Promise<Record<string, string>> => { log.push(`check ${p.kind} in ${browser}`); return p.kind === 4 ? { captcha_id: "gt1", lot_number: "1", pass_token: "moved", gen_time: "2", captcha_output: "3", not_for_them: "x" } : { geetest_challenge: "ch1", geetest_validate: "moved", geetest_seccode: "moved|jordan" }; },
    },
    account,
  } as unknown as Host;
  return { host, logins, log, said, disk };
}
