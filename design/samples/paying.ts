import type { EventsView, EventView, GiftView, PayView, RewardsView } from "../screens/types";

// Sample events and rewards for looking at the design, the same for every game. None of them are real.
const from = { sure: "Exact", from: [{ name: "Sample source", url: "https://example.org" }], seen: "1 January" };

export function paying(money: string, one: string, many: string, stamina: string): { events: EventsView; rewards: RewardsView } {
  const coins = (much: string): GiftView => ({ name: money, much }), stuff = (much: string): GiftView => ({ name: "Sample material", much });
  const event = (id: string, name: string, days: number, gone: number, much: string, more: Partial<EventView> = {}): EventView => ({ id, name, kind: "Event", left: `${days} days left`, big: [String(days), "days left"], gone, days: "Until a day in January at 04:00.", money: `${much} ${money}`, gives: [coins(much), stuff("12")], ticks: true, ...from, ...more });
  const pay = (id: string, name: string, often: string, much: string, pulls: number, more: Partial<PayView> = {}): PayView => ({ id, name, often, gives: [coins(much), stuff("3")], money: `${much} ${money}`, pulls, ...from, ...more });
  const daily = pay("daily", "Sample dailies", "Every day", "60", 0.4), weekly = pay("weekly", "Sample weekly round", "Every week", "225", 1.4), tower = pay("tower", "Sample tower", "Every 42 days", "800", 5, { parts: [1, 2, 3].map((n) => ({ name: `Floor ${n}`, how: "With every star.", gives: [coins("200")] })) });
  const story = ["The first sample chapter", "The second sample chapter"].map((name, i) => pay(`story-${i}`, name, "Once", "60", 0.4, { once: true }));
  return {
    events: {
      left: { money: `1,440 ${money}`, pulls: `9 ${many}` }, done: [event("done", "Sample event that is done", 3, 0.8, "300", { done: "ticked", adds: "can" })], earlier: false, read: "Sample text that says where it comes from and how fresh it is.",
      rooms: [
        { id: "now", name: "Now", note: "3 open", shelves: [{ name: "Ends this week", items: [event("feast", "Sample festival", 4, 0.7, "620", { how: "Light a sample lantern in each of the seven places.", needs: "Level 20", parts: [1, 2].map((n) => ({ name: `Day ${n}`, gives: [coins("310")] })) })] }, { name: "Still open for longer", items: [event("race", "Sample race", 18, 0.2, "420"), event("fight", "Sample fight", 24, 0.1, "400")] }] },
        { id: "coming", name: "Coming", note: "in 3 days", shelves: [{ name: "Events", items: [event("soon", "Sample event to come", 3, 0, "420", { left: "begins in 3 days", big: ["3", "days until it begins"], ticks: false })] }] },
      ],
    },
    rewards: {
      version: { name: "Version 1.0", days: "42 days", pulls: `40 ${many}`, sure: "Estimated", sources: [["daily", "Sample dailies", "16", 0.4, daily], ["tower", "Sample tower", "10", 0.25, tower], ["weekly", "Sample weekly round", "8", 0.2, weekly], ["events", "Events so far", "6", 0.15, undefined]].map(([id, name, n, share, p]) => ({ id: id as string, name: name as string, often: "", pulls: `${n as string} ${many}`, money: `${Number(n) * 160} ${money}`, share: share as number, sure: "Estimated", ...(p ? { pay: p as PayView } : { page: "events" as const }) })) },
      again: [{ name: "Every day", items: [daily] }, { name: "Every week", items: [weekly] }, { name: "Endgame", items: [tower] }],
      once: [{ id: "story", name: "Story", note: "2 sample chapters", money: `120 ${money}`, pulls: `less than one ${one}`, pics: [], shelves: [{ name: "", items: story }], got: 0.5, has: "Half of it ticked off" }],
      whole: { pulls: `120 ${many}`, got: 0.1, has: `About 12 ${many} of 120 ticked off` },
      passes: [{ name: "", items: [pay("card", "Sample monthly card", "Every 30 days", "2,700", 16.9, { costs: [{ name: "US dollars", much: "4.99" }] })] }],
      stamina: [{ name: "", items: [{ ...pay("domain", "Sample domain", "As often as you like", "0", 0), gives: [stuff("2 to 3")], money: "", other: "2 to 3 Sample material", costs: [{ name: stamina, much: "20" }] }] }],
      read: "Sample text that says where it comes from and how fresh it is.",
    },
  };
}
