import type { ComponentChildren, ComponentType } from "preact";

/** How one game looks. Nothing here says how a game works. */
export interface Skin {
  id: string;
  /** Place in the list of games. */
  order: number;
  scene: string;
  /** Which part of the scene to keep in view when it is cropped, 0 to 100 from the left. */
  focus: number;
  Mark: ComponentType;
  /** This game's own clock, drawn by hand. It fills up from 0 to 1, and what it holds stands in its middle. */
  Dial: ComponentType<{ share: number; children?: ComponentChildren }>;
  /** A small sign for a group of characters, such as an element. */
  Sign?: ComponentType<{ of: string }>;
  /** The game's artwork shows people standing, head to foot, so the face is near the top. */
  standing?: true;
}

/** Where a picture stands in its place: which point of it, in percent, and how large. At 1 all of it is in sight. */
export interface ArtAt { x: number; y: number; zoom: number }
/** What the person chose to see somewhere: a character by name, a picture of their own, or nobody. `from` is the whole picture a cut-out came from. */
/** `from` is the picture it was cut from, or the one `at` was set on. */
export interface ArtChoice { who?: string; pic?: string; from?: string; at?: ArtAt; none?: boolean }
export interface Cover { name: string; art?: string; card?: string; face?: string; tone?: string; at?: ArtAt }
/** The pages where somebody stands at the side, before the game's own clock. */
export type Side = "planner" | "world" | "works" | "town" | "records" | "guide" | "manager" | "connections" | "workshop" | "album" | "bag" | "team";
/** The pages a character fills. */
export type Place = "start" | "today" | "pulls" | Side;

export interface Energy {
  id: string;
  name: string;
  short: string;
  /** Null until it has been typed in once. */
  now: number | null;
  cap: number;
  /** "10h 8m", or empty when it is full. */
  full: string;
  at: string;
  sure: string;
  spends: number[];
  /** A connection says something else than what was typed. */
  other?: number;
  extra?: { name: string; now: number; cap: number; note: string };
  /** Something about to be lost, in one sentence. */
  warn?: string;
  /** While it is filling: hours until it is full, and how much comes in an hour. */
  fills?: { hours: number; perHour: number };
  /** The maximum differs between accounts, so it can be typed in. */
  grows?: boolean;
}

/** A second count that runs beside the first on the same banner, such as one to the featured prize. */
export interface Count { id: string; name: string; at: number; of: number; note: string }

export interface Item { id: string; name: string; times?: number; done?: number; note?: string; /** Somebody else does it. */ by?: string }

export interface Banner {
  id: string;
  name: string;
  /** What is being counted, such as "5-star character". */
  prize: string;
  /** The one people are after, if there is one. */
  featured?: string;
  since: number;
  soft?: number;
  hard: number;
  /** Is the next one certain to be the featured one? */
  sure?: boolean;
  /** How many pulls the savings pay for, and the chance over `tries` pulls. */
  saved: number;
  tries: number;
  chance: string;
  chanceSure: string;
  most: number;
  mostCost: string;
  /** `other` is what a connection found instead of a number typed in. */
  pays: { id: string; name: string; have: number; other?: number }[];
  note?: string;
  also?: Count[];
  /** Presents that come after so many pulls. `got` once they are there. */
  gifts?: (Count & { got?: boolean })[];
  /** All pulls made on this one banner. `had` is true once the featured one came. `next` if the count starts anew with the next banner. */
  run?: { at: number; had?: boolean; next: boolean; other?: number };
  /** What the history says about luck. `better` is the share of players who needed more, in percent. */
  luck?: { average: string; usual: string; better: number; best: number; worst: number; won?: string; usualWon?: string; of: number };
  months?: { name: string; pulls: number }[];
  /** `least` marks one whose count began before the history does. */
  last?: { name: string; pulls: number; won?: boolean; least?: boolean; face?: string }[];
  /** What the savings will have grown to by the chosen day. */
  later?: { tries: number; chance: string };
  /** Where this count comes from, and how fresh it is. `warn` if something needs a look. */
  source?: { text: string; warn?: boolean };
  /** How many pulls the history holds. */
  kept?: number;
  /** The history says something else than what was typed. */
  other?: { since: number; sure?: boolean };
}

/** Savings that keep count by themselves. `typed` is what they started from, if they are something else by now. */
export interface Moves {
  on: boolean;
  since?: string;
  typed?: string;
  /** More went out than anybody knew was there. */
  short?: boolean;
  lines: { name: string; note: string; gives: string; out: boolean; sure: string }[];
}

/** Somebody else who looks after the account. */
/** One time somebody looked after the account. Days are written like 2027-01-31. */
export interface ServiceView {
  from: number;
  who?: string;
  begin: string;
  until: string;
  days: string;
  state: "ahead" | "now" | "over";
  /** Whole days that are over, days still to come and all of them. The last two are missing without a last day. */
  done: number;
  left?: number;
  total?: number;
  /** Rounds of its tasks that are over. */
  seen: { done: number; missed: number; unknown: number };
  does: string[];
}
export interface HelperView {
  on: boolean;
  who: string;
  /** The day it is now for the game. */
  today: string;
  /** The first day of the service, empty before there is one. */
  begin: string;
  until: string;
  /** What is known about the service that is on or planned. */
  service?: ServiceView;
  /** Those that are over, the newest first. */
  earlier: ServiceView[];
  /** The connections that look whether things get done. */
  eyes: string[];
  does: string[];
  gives: Record<string, number>;
  /** Days that are left, empty without a last day. */
  left?: string;
  /** What is still to come from it, and by when. */
  next?: string;
  nextTo?: string;
  /** `round` says whether this round is done already, for those that take longer than a day. */
  jobs: HelperJob[];
}
export interface HelperJob {
  id: string;
  name: string;
  every: "day" | "week" | "longer";
  usual?: number;
  coin?: string;
  round?: boolean;
  /** How this round stands, as far as anybody knows. */
  state: "done" | "open" | "unknown";
  /** Who looked and when, or what it would take. */
  says: string;
  /** Checked by itself, could be if a connection were on, or can't be. */
  check: "on" | "off" | "never";
  /** The rounds before this one, oldest first. */
  past: { name: string; was: "done" | "missed" | "unknown" }[];
}

/** What the savings are for, and how likely it is to get all of it. */
export interface Wishlist {
  items: { id: string; name: string; prize: string; copies: number; most: number }[];
  /** Chance by pulls made, 0 to 1, from no pull to `most` in even steps. */
  curve: number[];
  most: number;
  now: { pulls: number; chance: string };
  later?: { pulls: number; chance: string; day: string };
  marks: { name: string; pulls: number; more: string }[];
}

/** A day on which something new begins. */
export interface Ahead { name: string; what: string; day: string; left: string; sure: string; iso: string; pulls?: number; chance?: string }

/** Something that comes round every few weeks, with how far this account is if anybody knows. */
export interface Challenge { id?: string; name: string; left: string; ticked?: boolean; /** Somebody else does it. */ by?: string; done?: number; of?: number; unit?: string }

/** Saving up until a day. */
export interface Saving { until: string; days: number; income: { id: string; name: string; note: string; on: boolean; /** It is on the checklist, so it is known whether it gets done. */ listed?: boolean }[]; extra: number; unit: string }

/** `on` are the weekdays it is open, 0 is Sunday. `of` is how many it took in all, once some of them are there. */
export interface NeedView { id: string; name: string; left: number; of?: number; on?: number[]; who?: { name: string; face?: string }[]; note: string; cost?: string; typed?: boolean; pic?: string }

export interface Planner {
  /** `steps` say where somebody stands, as far as anybody knows. */
  goals: { id: string; name: string; text: string; tone?: string; face?: string; steps?: { name: string; now: number; to: number }[] }[];
  /** Things to farm, by when they can be farmed. The first group is what is open today. */
  groups: { name: string; today?: boolean; items: NeedView[] }[];
  /** The days of a week, if some things can only be farmed on certain ones. */
  week?: { day: number; name: string; today: boolean }[];
  /** About what all of it costs. `days` is without buying anything. */
  effort?: { amount: string; unit: string; days: number; daily: string; left: string };
  /** Choices for when something can be farmed. */
  days: { id: string; name: string }[];
  read?: string;
}

export interface Choice { id: string; name: string; on: boolean }
/** `score` is how close the chosen extra stats come to the best possible. */
export interface PieceView { /** Set if it was typed in by hand. */ typed?: string; slot: string; name: string; stars?: number; level: number; main: string; subs: string[]; /** Which of the extra stats are wanted ones, in the same order. */ counts?: boolean[]; score?: string; pic?: string }

/** What a piece typed in by hand can be. `most` is how many extra stats one has. */
export interface PieceForm { slots: string[]; stats: string[]; most: number; people: string[] }

export interface BagView {
  name: string;
  pieces: string;
  gear: string;
  stats: Choice[];
  slots: string[];
  /** Missing if pieces can't be typed in by hand. */
  type?: PieceForm;
  /** Best first. */
  items: (PieceView & { set: string; who?: string; stars: number; left?: string; /** What it will probably reach. */ likely?: string; /** Whose set and stats it suits best. */ suits?: string; worth?: boolean; spare?: boolean })[];
  sets: string[];
  /** `kind` is the group the game itself sorts it into, if anybody knows it. */
  weapons: { name: string; note: string; pic?: string; kind?: string; /** How far it has been levelled, 0 to 1. */ at?: number }[];
  things: { name: string; count: number; pic?: string; kind?: string }[];
  /** The groups of things that are there, in the order they stand in. */
  kinds: string[];
  read?: string;
}

export interface Person {
  id: string;
  name: string;
  rarity: number;
  level: number;
  /** Such as "C2". */
  rank: string;
  kind: string;
  /** Such as an element. Characters can be sorted by it. */
  group?: string;
  /** What it fights with, such as a weapon type. */
  type?: string;
  tone?: string;
  /** Addresses of pictures: wide artwork and a face. */
  art?: string;
  /** An upright picture, if there is one. */
  card?: string;
  face?: string;
  /** Where artwork of the person's own stands, and what it took the place of. */
  artAt?: ArtAt;
  gameArt?: string;
  gameFace?: string;
  gear?: { name: string; note: string; stars?: number; pic?: string; /** Such as "R1". */ short?: string; /** How far it has been levelled, 0 to 1. */ at?: number };
  skills: { name: string; level: number; pic?: string }[];
  /** One for each extra copy there can be. */
  ranks: { pic?: string; on: boolean }[];
  /** Such as "4 of Some Set". */
  sets: string[];
  pieces: PieceView[];
  /** Pieces that are always the same, so there is nothing to score: only to have or not. */
  kit?: { name: string; side: string; note?: string; slots: { slot: string; name: string; note: string; have: boolean; pic?: string; /** Set if it was typed in by hand. */ typed?: string }[] };
  /** The average of its pieces. */
  score?: string;
  /** Which extra stats count for this one. */
  stats: Choice[];
  /** The stats were guessed from the main stats this one wears. */
  guessed?: boolean;
  /** Pieces in the bag that would probably do better. */
  better?: { slot: string; main: string; set: string; level: number; from: string; to: string; pic?: string }[];
  /** On the cover of the game. */
  cover?: boolean;
  typed?: boolean;
  goal?: { level: number; gear: number; skills: number };
}

/* Pages only some games have. Each says how it is drawn, never for which game. */

/** A collection to complete. */
export interface AlbumView {
  name: string;
  one: string;
  many: string;
  /** Such as size or cost. */
  kinds: string[];
  items: { name: string; kind: string; have: boolean; where?: string; pic?: string; typed?: boolean }[];
  found: number;
  of: number;
  /** Better odds that run out each week. */
  luck?: { id: string; name: string; left: number; of: number; note: string };
}

/** Things that are made instead of found. */
export interface WorkshopView {
  name: string;
  /** Ready ones first. */
  make: { id: string; name: string; note: string; pic?: string; needs: { name: string; have: number; need: number; pic?: string }[] }[];
  short?: string;
  /** What is in the depot, for everything the pieces need. */
  stock: { name: string; have: number }[];
  /** Names of pieces whose costs are known, and of the characters to make them for. */
  known: string[];
  people: string[];
  /** The kinds of stats a piece can be raised in. */
  kinds: string[];
  raise: { id: string; name: string; note: string; pic?: string; stat: string; step: number; of: number; next: string }[];
  raiseSure: string;
  /** What a thing wants, and which of it the best one owned has. */
  matches?: { name: string; note: string; sure: string; known: string[]; items: { name: string; id?: string; typed?: boolean; pic?: string; who: string; wants: { name: string; have: boolean }[]; where: string }[] };
}

export interface FlowStep { name: string; note: string; pic?: string; slow?: boolean }
/** A factory: its lines, and the sums for a new one. */
export interface WorksView {
  name: string;
  sums: { name: string; value: string; of?: string; share?: number; note: string }[];
  lines: { id: string; name: string; rate: string; /** The same as a plain number. */ each: string; note: string; wrong?: boolean; pic?: string; steps: FlowStep[] }[];
  /** Every line's power together is held against this. */
  power: number;
  /** Recipes typed in by hand. */
  typed: { id: string; name: string; note: string }[];
  /** Missing until there are recipes. */
  plan?: { want: string; rate: number; choices: string[]; branches: FlowStep[][]; end: FlowStep; totals: { name: string; value: string }[]; sure: string };
  prints: Print[];
  /** Missing if the game has nothing to share by code. */
  sharing?: { how: string; servers: { id: string; name: string }[]; mine: string };
  /** The one that floats over the game, and how: its width in steps of 1 to 3, and how solid it is, in percent. */
  pinned?: Print;
  wide: number;
  solid: number;
}

/** A layout to build after. */
export interface Print {
  id: string;
  name: string;
  note: string;
  codes: { code: string; trouble?: string }[];
  /** It comes from another server, so the game won't take its code. */
  foreign?: string;
  server?: string;
  size?: [number, number];
  /** What it makes, how much, and the power it draws. */
  makes?: string;
  power?: { value: string; sure: string };
  pic?: string;
  /** Whose it is, and where it was found. */
  by?: string;
  link?: string;
  /** What has to be placed. A count of 0 means nobody said how many. */
  parts: { id: string; name: string; count: number; placed: number; pic?: string }[];
  placed: number;
  of: number;
  /** As it was typed, to change it. */
  typed: Record<string, string>;
}
/** One found on a website. */
export interface PrintFind { id: string; name: string; codes: string[]; server: string; size?: [number, number]; makes: string[]; machines: string[]; by: string; link: string; pic?: string; small?: string; likes: number; changed: string }

/** What there is to know about how the game works, to look up. */
export interface GuideView {
  name: string;
  topics: { id: string; name: string; notes: { id: string; title: string; text: string; /** How sure it is, and from where. */ sure: string; mine?: boolean }[] }[];
  links: { name: string; by: string; url: string; note: string }[];
}

/** Challenges that stay until they are cleared. */
export interface RecordsView {
  name: string;
  /** `cleared` ones typed in by hand can be brought back. */
  groups: { id: string; name: string; note: string; ends?: string; cleared: number; of: number; items: { id: string; name: string; note: string; worth: string; typed?: boolean }[]; back: { id: string; name: string }[] }[];
}

/** Life in the city: what to do with a slow stamina, and what earns by itself. */
export interface TownView {
  name: string;
  energy: string;
  worth: string;
  unit: string;
  note: string;
  sure: string;
  ways: { name: string; note: string; cost: number; gain: string; times: string }[];
  owned: { id: string; name: string; own: boolean; earns: string; note: string }[];
  waiting: { value: string; what: string; note: string };
  /** `next` is missing at the highest level. */
  standing: { name: string; level: number; now: number; next?: number; note: string };
}

/** Something to do, and why now. `worth` puts them in order, across games too. */
export interface FirstView {
  id: string;
  kind: "stamina" | "item" | "event" | "trial" | "codes" | "banner";
  name: string;
  why: string;
  when: "day" | "week" | "later";
  worth: number;
  /** When the chance is gone. */
  until: number;
  minutes: number;
  /** For things done more than once. */
  done?: number;
  of?: number;
  icon?: string;
  /** How much of the stamina it uses up. */
  spend?: number;
  /** Put aside until it comes round again. */
  aside?: boolean;
  /** The events that are ticked off with it. */
  events?: string[];
}

export interface WayPart { id: string; name: string; note: string; kind: "once" | "keeps" | "help"; pulls: number; sure: string; on: boolean; until?: number }
/** The way to somebody the savings are for. */
export interface WayView {
  name: string;
  face?: string;
  art?: string;
  tone?: string;
  saved: number;
  /** With what keeps coming in, and with everything open as well. */
  kept: number;
  all: number;
  need: number;
  most: number;
  short: number;
  state: "yes" | "close" | "no" | "open";
  verdict: string;
  more: string;
  /** All of it in one line. */
  line: string;
  odds: number;
  oddsName: string;
  chances: { now: string; then: string };
  day?: string;
  left?: string;
  /** The day is when the banner leaves. */
  runs?: boolean;
  open: WayPart[];
  keeps: WayPart[];
}
/** Whom one could save for. */
export interface AimsView { key: string; one: string; running: { name: string; face?: string; left: string; key: string }[]; names: string[] }

/** What happened while nobody looked. */
export interface AwayView {
  since: string;
  line: string;
  games: { game: string; pulls?: { was: number; now: number; words: string }; news: { id: string; text: string; note?: string; gives?: string; face?: string; bad?: boolean; sure: string }[] }[];
}

/** How reliable somebody who looks after the account is. */
export interface ReportView {
  who: string;
  days: { id: string; name: string; short: string }[];
  /** One mark for each day or round. `open` is still running, `none` is from before they began. */
  rows: { id: string; name: string; marks: { id: string; state: "done" | "missed" | "unknown" | "open" | "none"; title: string }[]; done: number; of: number }[];
  rounds: { id: string; name: string; marks: { id: string; state: "done" | "missed" | "unknown" | "open" | "none"; title: string }[]; done: number; of: number }[];
  verdict: string;
  more: string;
  waste: { name: string; all: number; days: { id: string; n: number }[] }[];
  /** What to send them. */
  letter: string;
}

/** Something somebody gets, or has to give for it. */
export interface GiftView {
  name: string;
  /** "60", "20 to 30". Missing where nobody says how much it is. */
  much?: string;
  pic?: string;
  /** The money it is, for the game's own sign. */
  sign?: string;
}
/** One step of something: a stage, a day, a task. */
export interface PartView { name: string; how?: string; needs?: string; gives: GiftView[] }
/** How far something can be trusted, and who says so. */
export interface KnownFrom { sure: string; from: { name: string; url: string }[]; /** "1 January" */ seen?: string }

/** Something that goes on in a game for a while. */
export interface EventView extends KnownFrom {
  id: string;
  name: string;
  /** "Event", "On the web", "In the mail", "Banner" ... */
  kind: string;
  /** The maker's own picture of it, with its name painted in. */
  pic?: string;
  /** "24 days left", "begins in 3 days", "stays in the game". */
  left: string;
  /** What stands in the clock, and the words under it. */
  big: [now: string, of: string];
  /** How much of its time is over, 0 to 1. */
  gone: number;
  /** "Until 26 January at 03:59", in full sentences. */
  days: string;
  /** What there is to earn to pull with, in words: "620 Primogems". */
  money: string;
  gives: GiftView[];
  /** Whom a banner features. */
  who?: { name: string; face?: string }[];
  also?: string;
  how?: string;
  needs?: string;
  parts?: PartView[];
  /** All tasks of it are in the long list of events, under this name. */
  tasks?: string;
  /** A page of its maker. */
  page?: string;
  /** Who says that it is done. */
  done?: "account" | "ticked";
  /** Nobody can be done with a banner, or with something that hasn't begun. */
  ticks?: boolean;
  typed?: boolean;
  /** Its reward can be put into the savings, or is in them already. */
  adds?: "can" | "is";
}
export interface EventsView {
  /** What is still to be had from everything that runs now. */
  left: { money: string; pulls: string };
  rooms: { id: string; name: string; note: string; shelves: { name: string; side?: string; items: EventView[] }[] }[];
  done: EventView[];
  /** There is a long list of earlier ones. */
  earlier: boolean;
  /** Where it comes from and how fresh it is, or why there is so little. */
  read: string;
}

/** Something that pays, once or again and again. */
export interface PayView extends KnownFrom {
  id: string;
  name: string;
  /** "Every day", "Once", "Every month, up to 5 times". */
  often: string;
  gives: GiftView[];
  /** What it gives to pull with, in words, and how many pulls that is. */
  money: string;
  pulls: number;
  /** The same once more in everything else, where it gives nothing to pull with. */
  other?: string;
  costs?: GiftView[];
  how?: string;
  needs?: string;
  parts?: PartView[];
  /** So many steps are in the long list of steps, under its id. */
  steps?: number;
  /** It is there only once, so it can be ticked off. */
  once?: boolean;
  /** All of it stands in a long list, one by one. Without a part the whole list is meant. */
  each?: { list: LongListName; part?: string };
}
/** One source of pulls in a version, as an arc on the ring. */
export interface PaySource { id: string; name: string; often: string; pulls: string; money: string; share: number; sure: string; pay?: PayView; page?: "events" }
/** A folder of things that are there only once. */
export interface PayFolder { id: string; name: string; /** What is in it, in a few words. */ note: string; /** All of it together. */ money: string; pulls: string; /** The pictures of a few things in it. */ pics: string[]; shelves: { name: string; items: PayView[] }[]; /** How much of it was ticked off, 0 to 1, and in words. */ got: number; has: string }
/** Something that can be ticked off once it was done: a record by its id, something in a long list, or a whole part of one without an id. */
export interface Gotten { id?: string; list?: LongListName; part?: string; pulls: number }
export interface RewardsView {
  /** Everything one version gives to everybody, without paying. */
  version: { name: string; days: string; pulls: string; sure: string; sources: PaySource[] };
  /** What comes round, heading by heading. */
  again: { name: string; items: PayView[] }[];
  once: PayFolder[];
  /** All folders together: how much there is, how much of it was ticked off, 0 to 1, and in words. */
  whole: { pulls: string; got: number; has: string };
  passes: { name: string; items: PayView[] }[];
  /** What a stamina can be spent on. */
  stamina: { name: string; items: PayView[] }[];
  /** How many offers the list of the shops has. Missing where nobody says what the shops sell. */
  shops?: number;
  /** Where it comes from and how fresh it is, or why there is nothing. */
  read: string;
}
export type LongListName = "achievements" | "quests" | "shops" | "events";
/** One of the long lists, part by part. It is fetched once somebody opens it. */
export interface LongList { state: "asking" | "here" | "none"; why?: string; parts: { name: string; money: string; pulls: number; items: PayView[] }[] }
/** Everything that gives something, or whose name fits. */
export interface FoundPays { /** More may still come, because a list is on its way. */ asking: boolean; total: number; items: { pay: PayView; /** Where it belongs. */ where: string; /** How much it gives of what was looked for. */ gives?: GiftView }[] }

/** What the screens show. A part that is missing simply isn't drawn. */
export interface GameContent {
  id: string;
  name: string;
  short: string;
  account: string;
  server: string;
  /** Addresses of the game's own small icons, by element, weapon type, stamina or currency. "game" is the game's own. */
  signs?: Record<string, string>;
  energies: Energy[];
  /** Everything open, best first. */
  first?: FirstView[];
  report?: ReportView;
  /** The one thing worth knowing at a glance. */
  headline: string;
  /** `daily` marks the one that starts again every day. */
  lists: { name: string; ends: string; items: Item[]; daily?: boolean }[];
  timers: { name: string; left: string; share: number; /** How often it comes round, if it does so by the calendar. */ every?: string }[];
  challenges?: Challenge[];
  /** Whoever is on the cover. */
  cover?: Cover;
  /** The same for each page, once the person's own choices are in. */
  covers?: Partial<Record<Place, Cover>>;
  /** Kept under a page, "all", "icon", or a character's part. See `art.ts`. */
  choices?: Record<string, ArtChoice>;
  /** Pictures of the person's own, newest first. */
  gallery?: string[];
  /** Everybody the game has, owned or not. */
  anyone?: { name: string; art?: string; card?: string; face?: string; tone?: string; rarity?: number; artAt?: ArtAt; gameArt?: string; gameFace?: string }[];
  /** `title` names the page where the game's word for it isn't a word for one pull. */
  pulls?: { title?: string; one: string; many: string; way?: WayView; aims?: AimsView; moves?: Moves; banners: Banner[]; wish?: Wishlist; ahead?: Ahead[]; running?: { name: string; ends: string; prizes: { name: string; art?: string; card?: string; face?: string; pic?: string }[] }[]; saving?: Saving };
  team?: TeamsView;
  backlog?: {
    /** Null when nothing is known yet. */
    pulls: number | null;
    /** What `pulls` counts. */
    what?: string;
    parts: { name: string; pulls: number }[];
    /** At least this much still lies around, by the marks on the map. */
    chests?: { pulls: number; amount?: number; worth: string; best: { name: string; worth: string }[] };
    areas: { id?: string; name: string; share: number; note?: string; pulls?: number; typed?: boolean; /** Every part of it is finished too. */ full?: boolean; /** Stands in the dial where a percentage would mislead. */ tally?: [done: number, of: number]; parts?: { name: string; share?: number; note: string }[] }[];
    events: { name: string; ends: string; pulls?: number; worth?: string }[];
    read?: string;
  };
  events?: EventsView;
  rewards?: RewardsView;
  planner?: Planner;
  bag?: BagView;
  album?: AlbumView;
  workshop?: WorkshopView;
  works?: WorksView;
  guide?: GuideView;
  records?: RecordsView;
  town?: TownView;
  /** A guess at whether somebody is playing, such as "Probably playing now". */
  playing?: string;
  helper?: HelperView;
  /** Gift codes: what can still be typed in, and what was. */
  codes?: { how: string; /** Whether they get redeemed by themselves. Missing if that can't be done for this game. */ auto?: boolean; open: CodeView[]; used: CodeView[] };
  /** The last times somebody probably played, newest first. */
  played?: { when: string; why: string; away: boolean; /** The game itself says when. */ sure: boolean }[];
  /** The other accounts of this game. */
  others?: { id: string; name: string; energy: string; playing?: string }[];
  roster?: { one: string; many: string; /** The game's word for what extra copies give. */ rankName?: string; gear: string; pieces: string; skills: string; maxLevel: number; maxRank: number; maxSkill?: number; rarities?: Record<number, string>; people: Person[]; type?: PieceForm; read?: string };
  /** A line the game's owner wants to be shown. */
  notice?: string;
  leaksOn: boolean;
  /** What is said about versions that aren't out yet, the next one first. What belongs to none comes last. */
  leaks: LeakedVersion[];
  /** Where all that comes from and how fresh it is, or why there is nothing. */
  leaksFrom?: string;
  /** `icon` is one of `signs`, if there is one for it. */
  next: { hours: number; time: string; what: string; icon?: string }[];
  /** What ends or begins in the days after that, and isn't done yet. */
  soon?: { hours: number; left: string; what: string }[];
}

/** A version that isn't out yet. Everything in it is leaked and unconfirmed. */
export interface LeakedVersion {
  version: string;
  /** `sure` says whether the day is announced or only follows from the usual rhythm. */
  begins?: { iso: string; day: string; left: string; sure: string };
  /** Who and what is new in it. Pictures can be missing. */
  people: { id: string; name: string; kind: string; about: string[]; face?: string; art?: string }[];
  items: LeakView[];
}
export interface LeakView {
  id: string;
  name: string;
  /** "Banner", "Event", "Story" ... The same word groups them. */
  kind: string;
  note: string;
  when?: string;
  by?: string;
  /** The post it comes from. */
  page?: string;
  /** Plain addresses on the web, eight at most. One in five fails at first and works when asked again. */
  pictures?: string[];
  /** How many pictures and videos the post has in all. */
  more?: string;
  /** It gives away the story, so everything but its name stays covered until somebody presses it. */
  spoiler?: boolean;
  /** Nobody has looked at it yet, so this is only how the post was sorted. */
  plain?: boolean;
  /** It came in within the last day. */
  fresh?: boolean;
}

/** Everything a person can do on the screens. Whoever shows a screen decides what happens. */
/** `id` only for one that was typed in, `page` where the maker's website takes it. */
export interface CodeView { id?: string; code: string; gives: string; note?: string; used: boolean; page?: string }

/** Where a pretend pull stands. */
export interface PretendStand { since: number; sure: boolean; run: number; had: boolean }
export interface Rehearsal {
  /** Where the account really stands now. */
  stand: PretendStand;
  /** How many the savings pay for, and the chance to get the featured one with them. */
  saved: number;
  chance: number;
  /** Who can be pulled for right now, as far as anybody knows. */
  wanted: string[];
  pull(stand: PretendStand): { next: PretendStand; hit?: { pulls: number; won?: boolean; sure: boolean } };
  /** One of those that count as a lost chance. */
  other(): string;
  face(name: string): string | undefined;
}

/** Somebody in the team builder, owned or not. The pictures are missing as long as nobody knows them. */
export interface Mate {
  id: string; name: string; rarity: number;
  art?: string; card?: string; face?: string; gameFace?: string; artAt?: ArtAt; tone?: string;
  /** Their element or path, for the game's own icon. */
  group?: string;
  /** Only known from a test version, and can still change. */
  leaked?: boolean;
}
/** Somebody in one team. */
export interface Seat extends Mate {
  /** What they are there for, in two or three words: "Main damage", "Heals", "Supports". */
  role: string;
  lead?: boolean;
  /** Their part of the damage, 0 to 1. Missing where it wasn't played out. */
  share?: number;
  /** How much of what they could do for this team they do as they are now, 0 to 1. Missing if nothing is known about them. */
  ready?: number;
  /** How they stand now, in a few words: "Level 80, Favonius Lance". */
  state?: string;
  /** What to give them for this team: weapon, set, main stats. */
  wears?: [weapon: string, set: string, stats: string];
}
/** One thing that makes a team stronger, and the percent it then has. */
export interface Lift { who: Mate; text: string; to: number }
/** One team. All percents are of the strongest team the game has, with everybody well built. */
export interface TeamCard {
  id: string;
  /** As everybody is now, and once everybody is finished. */
  now: number; once: number;
  /** The same next to the best team of whoever it is built around. */
  nowOfLead: number; onceOfLead: number;
  /** The one it is built around comes first. */
  seats: Seat[];
  good: string[]; weak: string[];
  /** What helps it most, best first. */
  lifts: Lift[];
  /** Who acts after whom. */
  order?: string;
  /** Guide pages that list it. Empty for teams of the app's own. */
  known: { name: string; url: string }[];
  /** "Known team", "Our own find", "Our idea for you". */
  kind: string;
}
/** Somebody the person doesn't have, and what they would add. */
export interface Wished {
  who: Mate;
  /** The best two teams before and after, in percent. Missing before where there were none. */
  from?: [one: number, two?: number]; to: [one: number, two?: number];
  /** The gain of both together in points, for a bar and for the order. */
  more: number;
  with: Mate[];
  note: string;
}
export interface BuildView { weapon: string; pic?: string; set: string; setPic?: string; stats: string; /** Who it belongs to. Empty when it fits nearly every team. */ with: Mate[]; teams: number; /** They wear this already. */ worn?: boolean }
/** Somebody of the person's own, as the team builder sees them. */
export interface Fighter extends Mate {
  /** Doesn't count, because the person said so. */
  out?: boolean;
  /** Only ticked here, without a level or gear, and with how many extra copies. */
  ticked?: boolean; copies?: number;
  ready?: number;
  state?: string;
  /** What nobody knows about them, in a sentence. They count as well built there. */
  unknown?: string;
  /** Their best team: its place in `teams`, and its percents. */
  best?: { id: string; now: number; once: number; with: Mate[] };
  /** What helps them most in that team, best first. */
  lifts: Lift[];
  builds: BuildView[];
  /** Other weapons and sets, and what the team gains or loses with them: "+4%". */
  swaps: { name: string; list: { name: string; pic?: string; worth: string }[] }[];
}
/** The team builder. Everything in it is an estimate. */
export interface TeamsView {
  /** "first": nothing is worked out yet. "finer": what is shown is a first answer, and a better one is on its way. */
  busy?: "first" | "finer";
  /** Why there is no team, in a sentence. */
  none?: string;
  /** Somebody's level, weapon or gear is known. Without it, `now` and `once` are the same. */
  knows: boolean;
  /** Best first, by `now` and by `once`. */
  teams: TeamCard[]; byOnce: string[];
  /** The two strongest teams that share nobody, by `now` and by `once`. */
  pair?: [string, string]; pairOnce?: [string, string];
  wished: Wished[];
  fighters: Fighter[];
  /** Everybody else in the game, to say that they are here too. */
  others: Mate[];
  /** What was fought out: "the Spiral Abyss". */
  mode: string;
  /** What extra copies of somebody are called, where they count for the teams. */
  copies?: string;
  /** How far to trust it, one thing at a time, and who helped. */
  trust: string[]; thanks: { name: string; url: string }[];
}

export interface Actions {
  /** Pulling for pretend on a banner. Changes nothing that is saved. */
  rehearse?(banner: string): Rehearsal | undefined;
  spend(energy: string, amount: number): void;
  setEnergy(energy: string, value: number): void;
  settle(energy: string, take: "import" | "mine"): void;
  tick(item: string, count: number): void;
  setPity(banner: string, pulls: number): void;
  gotOne(banner: string, featured: boolean): void;
  setSure(banner: string, on: boolean): void;
  save(currency: string, amount: number): void;
  settleSaved(currency: string, take: "import" | "mine"): void;
  settlePity(banner: string, take: "import" | "mine"): void;
  addPerson(p: { name: string; rarity: number; level: number; rank: number }): void;
  dropPerson(id: string): void;
  /** An empty name is for the bag as a whole. */
  want(person: string, stat: string, on: boolean): void;
  setGoal(id: string, goal: { level: number; gear: number; skills: number } | null): void;
  addNeed(name: string, count: number, days: string): void;
  gotNeed(id: string, count: number): void;
  /** Null when nobody looks after the account any more. */
  setHelper?(help: { who?: string; begin?: string; until: string; does: string[]; gives?: Record<string, number> } | null): void;
  /** Writes an earlier service down, or takes the one that began at `was` away. */
  pastHelper?(was: number | undefined, help: { who?: string; begin: string; until: string; does: string[] } | null): void;
  keepCount?(on: boolean): void;
  /** This round was done before, and what it brought is in the savings. */
  already?(item: string, on: boolean): void;
  setWish(banner: string, copies: number): void;
  /** Chooses what is shown somewhere, or takes the choice back. */
  setArt?(key: string, choice: ArtChoice | null): void;
  /** Keeps a picture of the person's own among theirs, or lets it go everywhere. */
  keepArt?(address: string): void;
  dropArt?(address: string): void;
  setSaving(change: { until?: string; extra?: number }): void;
  setIncome(id: string, on: boolean): void;
  useAccount(id: string): void;
  setArea(name: string, percent: number): void;
  dropArea(id: string): void;
  showLeaks(on: boolean): void;
  /** Something typed in or ticked off on a page only some games have. */
  own?(page: string, id: string, value: number): void;
  /** Something typed in on such a page that has more to it than a number. */
  keep?(page: string, item: Record<string, string>): void;
  drop?(page: string, id: string): void;
  /** Blueprints. `save` gives back its id. A pin with no id takes the pinned one away. */
  prints?: {
    save(p: Record<string, string>, id?: string): string;
    drop(id: string): void;
    pin(id: string): void;
    place(id: string, part: string, count: number): void;
    /** Takes all ticks back. */
    again(id: string): void;
    look(change: { wide?: number; solid?: number }): void;
  };
  setMost?(energy: string, value: number): void;
  /** Puts something aside until a moment, or with 0 brings it back. */
  aside?(id: string, until: number): void;
  /** Whom the savings are for, and on which banner. */
  setAim?(aim: { name: string; odds?: number } | null, banner?: string): void;
  /** Whether the way counts on something. */
  countOn?(id: string, on: boolean): void;
  /** So many pulls were just made. They count for everything that banner counts. */
  pulled?(banner: string, count: number): void;
  setRun?(banner: string, pulls: number): void;
  settleRun?(banner: string, take: "import" | "mine"): void;
  newBanner?(banner: string): void;
  addPiece?(piece: { who: string; name: string; slot: string; level: number; main: string; subs: [name: string, value: string][] }): void;
  dropPiece?(id: string): void;
  /** The team page is open, so its teams are worked out. That takes some seconds, so it isn't done before somebody looks. */
  teams?(): void;
  /** Ticks events off, or takes that back. */
  finish?(events: string[], on: boolean): void;
  /** Puts what an event gave into the savings, or takes it out again. */
  addEvent?(id: string, on: boolean): void;
  /** What there is of a long list. Asking for it has it fetched. */
  list?(name: LongListName): LongList;
  /** The steps of something, from the long list of steps or that of events. */
  steps?(id: string, of: "steps" | "events"): { state: LongList["state"]; parts: PartView[] };
  /** Everything that gives something, the most first. */
  whatGives?(words: string): FoundPays;
  /** Something that is there only once was done, or it wasn't after all. */
  gotIt?(what: Gotten, on: boolean): void;
  hasGot?(what: Gotten): boolean;
  /** Somebody counts for the teams, or not. Somebody the app doesn't know yet is ticked with the number of extra copies. */
  count?(id: string, as: "in" | "out" | number | null): void;
}

/** The button that starts the game itself. */
export interface StartView {
  state: "ready" | "update" | "starting" | "open" | "missing";
  label: string;
  go(): void;
  /** What pressing it does or what it waits for, where that isn't plain. */
  note?: string;
  /** The note is worth seeing even where only the button fits. */
  news?: boolean;
  other?: { label: string; go(): void };
}
/** `missed` is about how many pulls a month stay behind. */
export interface TempoView { how: "all" | "essentials" | "rest"; until?: string; missed: string; set(how: "all" | "essentials" | "rest"): void }

export interface Game { skin: Skin; content: GameContent; act: Actions; /** There is a map to explore. */ map?: boolean; /** Missing where games can't be started. */ start?: StartView; tempo?: TempoView }

/** The worth of a piece that lies open on the screen. All shares in whole percent. */
export interface GlanceView {
  tone: "good" | "fair" | "poor";
  title: string;
  note: string;
  /** How many of a hundred finished pieces with the same main stat fall short of it. */
  beats: number;
  now: number;
  likely: number;
  /** "At +20", if it isn't there yet. */
  end?: string;
  /** What somebody wears in its place now. */
  worn?: { name: string; at: number };
  stats: { name: string; /** Somebody it suits wants this. */ good: boolean }[];
  warn?: string;
  also?: string;
}
