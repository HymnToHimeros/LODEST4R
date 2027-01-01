import { afterEach, describe, expect, it, vi } from "vitest";
import { askAs, checkIn, checkInWith } from "../server/check-in";
import type { Store } from "../server/store";

// Made-up logins against made-up answers. A real one is never used here.
const HOYO = { ltoken_v2: "secret-one", ltuid_v2: "123", ltmid_v2: "secret-two" };
const ROLES = [{ game_biz: "hk4e_global", game_uid: "1", region: "os_euro" }, { game_biz: "nap_global", game_uid: "2", region: "prod_gf_eu" }];
interface Sent { url: URL; method: string; headers: Record<string, string>; body?: string }
const web = (answer: (s: Sent) => object | number) => {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (url: URL | string, { method = "GET", headers = {}, body }: { method?: string; headers?: Record<string, string>; body?: string } = {}) => {
    const s = { url: new URL(url), method, headers, body };
    sent.push(s);
    const a = answer(s);
    return typeof a === "number" ? new Response("no", { status: a }) : new Response(JSON.stringify(a));
  });
  return sent;
};
const signed = (is: boolean) => ({ retcode: 0, data: { is_sign: is } });
const hoyolab = (own: (s: Sent) => object | number | undefined = () => undefined) => web((s) => own(s) ?? (s.url.pathname.includes("getUserGameRoles") ? { retcode: 0, data: { list: ROLES } } : s.method === "GET" ? signed(false) : { retcode: 0, data: {} }));
afterEach(() => vi.unstubAllGlobals());

describe("a login on the server", () => {
  it("only ever goes to its own websites, and no error says anything of it", async () => {
    const sent = web(() => 403), ask = askAs({ T: "a%2Bb\"c" }, { hosts: ["api.example.com"], open: ["open.example.com"] });
    const say = (url: string, body?: string) => ask({ method: body ? "POST" : "GET", url, headers: {}, body }).catch((e: Error) => e.message);
    for (const bad of ["http://api.example.com/x", "https://example.com/x", "https://api.example.com.evil.net/x", "https://api.example.com@evil.net/x"]) expect(await say(bad)).toMatch(/may not be sent there/);
    expect(sent).toHaveLength(0);
    expect(await say("https://api.example.com/x", '{"token":"{{cookie:T}}"}')).toBe("It answered with error 403.");
    expect([sent[0]!.headers.cookie, sent[0]!.body]).toEqual(['T=a%2Bb"c', '{"token":"a+b\\"c"}']);
    await say("https://open.example.com/x", '{"token":"{{cookie:T}}"}');
    expect([sent[1]!.headers.cookie, sent[1]!.body]).toEqual([undefined, '{"token":"{{cookie:T}}"}']);
  });
});

describe("the daily check-in", () => {
  it("is pressed in every game the login has an account in, and only where it is still open", async () => {
    const sent = hoyolab((s) => (s.url.pathname.includes("/zzz/") && s.method === "GET" ? signed(true) : undefined));
    expect(await checkInWith({ site: "hoyolab", cookies: HOYO })).toBe(2);
    expect(sent.filter((s) => s.method === "POST").map((s) => s.url.pathname)).toEqual(["/event/sol/sign"]);
    expect(sent.some((s) => s.url.pathname.includes("hkrpg"))).toBe(false);
  });
  it("goes on with the other games when one of them fails, and says which", async () => {
    hoyolab((s) => (s.url.pathname.includes("/sol/sign") ? { retcode: 0, data: { gt_result: { is_risk: true } } } : undefined));
    await expect(checkInWith({ site: "hoyolab", cookies: HOYO })).rejects.toThrow(/^Genshin Impact: HoYoLAB wants to check that you're human/);
  });
  it("signs in on SKPORT for every Endfield account, and takes nothing twice", async () => {
    const taken: string[] = [], given = { code: 0, data: { calendar: [{ available: true, done: false }] } };
    const sent = web(({ url, method, headers }) => {
      if (url.pathname.endsWith("/grant")) return { status: 0, data: { code: "c" } };
      if (url.pathname.endsWith("generate_cred_by_code")) return { code: 0, data: { cred: "p", token: "t" } };
      if (url.pathname.endsWith("/binding")) return { code: 0, data: { list: [{ appCode: "endfield", bindingList: [{ roles: [{ serverId: "3", roleId: "7" }, { serverId: "2", roleId: "8" }] }] }] } };
      if (method === "POST") { taken.push(headers["sk-game-role"]!); return { code: 0 }; }
      return headers["sk-game-role"] === "3_8_2" ? { code: 0, data: { calendar: [{ available: false, done: true }] } } : given;
    });
    expect(await checkInWith({ site: "skport", cookies: { ACCOUNT_TOKEN: "secret" } })).toBe(2);
    expect(taken).toEqual(["3_7_3"]);
    // The login itself went to one address only.
    expect([...new Set(sent.filter((s) => s.headers.cookie || s.body?.includes("secret")).map((s) => s.url.host))]).toEqual(["as.gryphline.com"]);
  });

  const work = async (left: object[]) => {
    const said: [string, Record<string, unknown>][] = [];
    const store = { call: async (name: string, args: Record<string, unknown>) => { if (name === "logins_for") return left; said.push([name, args]); return undefined; } } as unknown as Store;
    return { numbers: await checkIn({ store, ask: async () => "", now: 0, until: Infinity, more: {} }), said };
  };
  it("has nothing to do as long as nobody left a login", async () => {
    const sent = web(() => 500);
    expect(await work([])).toEqual({ numbers: { logins: 0, done: 0, failed: 0, later: 0 }, said: [] });
    expect(sent).toHaveLength(0);
  });
  it("writes down beside each login how it went, and nothing of the login", async () => {
    hoyolab((s) => (s.headers.cookie?.includes("over") ? { retcode: -100, message: "Please login" } : undefined));
    const { numbers, said } = await work([{ id: "a", site: "hoyolab", cookies: HOYO }, { id: "b", site: "hoyolab", cookies: { ...HOYO, ltoken_v2: "over" } }, { id: "c", site: "elsewhere", cookies: {} }]);
    expect(numbers).toEqual({ logins: 3, done: 2, failed: 2, later: 0 });
    expect(said.sort(([, a], [, b]) => String(a.id).localeCompare(String(b.id)))).toEqual([
      ["login_said", { id: "a", ok: true, trouble: null }],
      ["login_said", { id: "b", ok: false, trouble: "Your HoYoLAB login has stopped working. Sign in again." }],
      ["login_said", { id: "c", ok: false, trouble: "There is no check-in for elsewhere." }],
    ]);
    expect(JSON.stringify({ numbers, said })).not.toContain("secret");
  });
});
