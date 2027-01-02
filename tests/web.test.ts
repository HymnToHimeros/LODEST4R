import { readFileSync } from "node:fs";
import { PAGE } from "../app/ui/account";
import { beforeEach, describe, expect, it } from "vitest";
import { isClosed, mapFor } from "../app/map/source";
import { read as readPins } from "../connections/hoyolab-map/map";
import { partOf } from "../app/web/fetch";
import { accountServer } from "./account-server";
import { mapsFunction } from "./maps-function";

// The parts of the phone page from the internet (app/web) that can be tried without a browser. tests/web.mjs opens the page itself.

describe("the maps our server passes on", () => {
  const genshinMap = mapFor("genshin")!, starRailMap = mapFor("star-rail")!;
  const server = accountServer(), URL_ = `${genshinMap.closed![0]}v3/map/point/list?map_id=2`;
  let asked: [string, RequestInit | undefined][] = [], says = "{}", ask: Awaited<ReturnType<typeof mapsFunction>>;
  const get = (url: unknown, token = "pass", body = JSON.stringify({ url })) => ask(new Request("https://server.invalid/functions/v1/maps", { method: "POST", headers: { authorization: `Bearer ${token}` }, body }));
  beforeEach(async () => {
    asked = []; server.sessions.clear(); server.sessions.set("pass", { who: `someone ${Math.random()}`, password: true });
    ask ??= await mapsFunction(server, async (url, init) => { asked.push([url, init]); return new Response(says); });
  });

  it("are the same ones the app sends there", async () => {
    for (const closed of [genshinMap, starRailMap].flatMap((m) => m.closed!)) {
      expect(isClosed(`${closed}x`)).toBe(true);
      expect((await get(`${closed}x?map_id=1`)).status, closed).toBe(200);
    }
    expect(isClosed("https://static.example/x")).toBe(false);
    expect(asked.map(([url]) => url)).toEqual([genshinMap, starRailMap].flatMap((m) => m.closed!).map((c) => `${c}x?map_id=1`));
  });
  it("are nothing but those", async () => {
    const [start] = genshinMap.closed!;
    for (const url of ["https://example.com/", `${start}../../../login`, `${start}%2e%2e/%2e%2e/x`, `${start}..\\..\\x`, start!.replace("https:", "http:"), start!.replace(".com", ".com:8443"), start!.replace("https://", "https://me:you@"), start!.replace(".com/", ".com@example.com/"), 7, null, undefined]) expect((await get(url)).status, String(url)).toBe(404);
    expect((await get("", "pass", "no list")).status).toBe(502);
    expect(asked).toEqual([]);
  });
  it("are for people with an account, and nothing of theirs goes along", async () => {
    expect([(await get(URL_, "")).status, (await get(URL_, "made up")).status, asked.length]).toEqual([401, 401, 0]);
    await get(URL_);
    expect(asked).toEqual([[URL_, expect.objectContaining({ headers: { "user-agent": "LODEST4R" }, redirect: "error" })]]);
    expect(JSON.stringify(asked)).not.toMatch(/someone|pass|Bearer/);
  });
  it("aren't asked for without an end", async () => {
    for (let n = 0; n < 600; n++) expect((await get(URL_)).status).toBe(200);
    expect([(await get(URL_)).status, asked.length]).toEqual([429, 600]);
  });
  it("say the same after being made smaller", async () => {
    const pins = [
      { id: 1, label_id: 3, x_pos: -37.62606429900552, y_pos: 1225.3404809058375, author_name: "someone", ctime: "2026-12-30 15:02:53", display_state: 1, area_id: 1, ext_attrs: "{}", ext_attrs_map: {}, z_level: 0, icon_sign: 0, point_group: null },
      { id: 2, label_id: 17, x_pos: 5, y_pos: 0, author_name: "", ctime: "", display_state: 1, area_id: 7, related_jump_id: "88" },
    ];
    says = JSON.stringify({ retcode: 0, message: "OK", data: { point_list: pins, label_list: [] } });
    const small = (await (await get(URL_)).json()).data.point_list as typeof pins, tree = [{ id: 1, name: "Waypoints", icon: "", children: [{ id: 3, name: "Waypoint", icon: "", children: [] }, { id: 17, name: "Chest", icon: "", children: [] }] }];
    expect(small).toEqual([{ id: 1, label_id: 3, x_pos: -37.63, y_pos: 1225.34, area_id: 1 }, { id: 2, label_id: 17, x_pos: 5, y_pos: 0, area_id: 7, related_jump_id: "88" }]);
    const near = (p: typeof pins) => { const r = readPins(tree, p, []); return { ...r, places: r.places.map((x) => ({ ...x, x: Math.round(x.x), y: Math.round(x.y) })) }; };
    expect(near(small)).toEqual(near(pins));
    // Anything else comes through as it is.
    says = "{\"retcode\":-1,\"message\":\"busy\",\"data\":null}";
    expect(await (await get(URL_)).text()).toBe(says);
  });
});

it("cuts pictures on a phone as the PC does", () => {
  // The same cases as in app/shell/src/picture.rs.
  const size = (...a: Parameters<typeof partOf>) => { const { w, h } = partOf(...a); return [w, h]; };
  expect([size(200, 100, 30, 50), size(200, 100, 100, 50), size(200, 100, 400, 400), size(200, 100, 60, 0), size(200, 100, 200, 0)]).toEqual([[30, 50], [100, 50], [100, 100], [60, 30], [200, 100]]);
  expect(partOf(40, 100, 40, 40)).toMatchObject({ x: 0, y: 0, width: 40, height: 40 });
  // A large upright one is closed in on head and shoulders.
  expect(partOf(1000, 2000, 100, 100)).toEqual({ x: 100, y: 20, width: 800, height: 800, w: 100, h: 100 });
});

/** On hold since 2 January 2027: the person doesn't want a page that anybody can open. */
describe("the phone page while it has no address", () => {
  it("is offered nowhere in the program", () => {
    expect(PAGE).toBe("");
    const [account, phone] = ["YourAccount", "YourPhone"].map((f) => readFileSync(`app/window/settings/${f}.tsx`, "utf8"));
    // Every way to the code asks first whether there is an address.
    expect([account!.match(/\{PAGE && asking === "phone" && <PhoneIn/g)?.length, account!.match(/<PhoneIn/g)?.length]).toEqual([1, 1]);
    expect([phone!.match(/\{PAGE && inviting && keeper && <PhoneIn/g)?.length, phone!.match(/<PhoneIn/g)?.length]).toEqual([1, 1]);
  });
});
