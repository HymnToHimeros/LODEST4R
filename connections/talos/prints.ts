import type { FoundPrint, Get, PrintSource } from "../../app/core/prints";

// Talos Pioneers is a website where players share factory blueprints for Arknights: Endfield. No login.
// Its rules (talospioneers.com/en/api-terms) allow free tools that name it and link to it. They forbid copying its collection
// or taking the place of its own search. So one page of answers is asked for at a time, only when the person presses the button,
// and only a blueprint the person picks is kept.

const API = "api.talospioneers.com";
const SITE = "https://talospioneers.com/en/blueprints";
const DAY = 1;
const MONTH = 30;

interface Thing { slug: string; name: string }
interface Shared {
  id: string; code?: string; title: string; region?: string; server_region?: string; width?: number | null; height?: number | null;
  facilities?: Thing[]; item_outputs?: Thing[]; creator?: { name?: string } | null; gallery?: { url?: string; thumbnail?: string }[]; likes_count?: number; updated_at?: string;
}
const REGIONS: Record<string, string> = { valley_iv: "Valley IV", wuling: "Wuling" };
const secure = (url?: string) => (url?.startsWith("https://assets.talospioneers.com/") ? url : undefined);

export function readShared(b: Shared): FoundPrint {
  const pic = secure(b.gallery?.[0]?.url), small = secure(b.gallery?.[0]?.thumbnail);
  return {
    id: b.id, name: b.title.trim() || "Blueprint", likes: b.likes_count ?? 0, changed: b.updated_at?.slice(0, 10) ?? "",
    // Some write "in the description" or a link where the code belongs, and some put several codes there.
    codes: [...new Set(b.code?.match(/\bEFO?01[A-Za-z0-9]{8,}/g) ?? [])],
    server: (b.server_region ?? "").replaceAll("_", "-"), region: REGIONS[b.region ?? ""] ?? "",
    ...(b.width && b.height && { size: [b.width, b.height] as [number, number] }),
    // Their lists say which machines, not how many: every count is 1.
    makes: (b.item_outputs ?? []).map((x) => x.name), machines: (b.facilities ?? []).map((x) => x.name),
    by: b.creator?.name ?? "", link: `${SITE}/${encodeURIComponent(b.id)}`, ...(pic && { pic }), ...(small && { small }),
  };
}

const source: PrintSource = {
  packId: "endfield",
  site: "Talos Pioneers",
  home: SITE,
  hosts: [API],
  async things(get: Get) {
    const { data } = JSON.parse(await get("talos-items.json", `https://${API}/api/v1/items`, MONTH)) as { data: (Thing & { output_facility_craft_table?: unknown[] })[] };
    return data.filter((x) => x.output_facility_craft_table?.length && /^\w+$/.test(x.slug)).map((x) => ({ id: x.slug, name: x.name })).sort((a, b) => a.name.localeCompare(b.name));
  },
  async find(get, thing, server) {
    const on = server.replaceAll("-", "_");
    const q = new URLSearchParams({ "filter[item_output]": thing, "filter[server_region]": on, sort: "-likes_count" });
    const { data, meta } = JSON.parse(await get(`talos-${thing}-${on}.json`.toLowerCase().replace(/[^a-z0-9.]+/g, "-"), `https://${API}/api/v1/blueprints?${q}`, DAY)) as { data: Shared[]; meta?: { total?: number } };
    return { total: meta?.total ?? data.length, found: data.map(readShared) };
  },
};
export default source;
