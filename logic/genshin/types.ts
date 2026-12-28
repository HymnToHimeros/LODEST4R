// How a Genshin character is written down. Only what a player would call "how the kit works".
// No game number is typed here: "combat2.1" means "number 1 of the skill, at the talent level
// in use", and the real value is copied from the game data when the core runs.

export type Element = "pyro" | "hydro" | "electro" | "cryo" | "anemo" | "geo" | "dendro" | "physical";
/** "other" is damage that no bonus to a kind of attack reaches. */
export type Talent = "normal" | "charged" | "plunge" | "skill" | "burst" | "other";
export type StatId = "atk" | "atkFlat" | "hp" | "hpFlat" | "def" | "defFlat" | "em" | "er" | "cr" | "cd" | "dmg";

/** A number: a reference into the game data, or one the person or a rule sets. */
export type Num = number | string;

/** An amount that may depend on somebody's stats. */
export interface Amount {
  is?: Num;
  /** Times this stat of the owner. "baseAtk" is the attack before any bonus. */
  of?: "atk" | "baseAtk" | "hp" | "def" | "em" | "er" | "teamEm" | "burstCost";
  /** Only the part of the stat above this counts. */
  over?: number;
  times?: number;
  cap?: Num;
  /** Not more than this many times the owner's attack before bonuses. */
  capBase?: number;
}

export interface Only { con?: number; belowCon?: number; ifTeam?: string; notTeam?: string }

export interface Hit extends Only {
  /** Seconds after the move starts. */
  at: number;
  /** Share of a stat. Several are added up. */
  mv?: { is: Num; of: "atk" | "hp" | "em" | "def"; times?: number; /** Another number to multiply with, such as "160% of normal attack damage". */ by?: Num }[];
  el: Element;
  /** How much of the element it leaves: 1 weak, 2 strong, 4 very strong, 0 none. */
  gauge?: number;
  type: Talent;
  /** Hits sharing this name share the rule that not every hit applies its element. Missing: always applies. */
  icd?: string;
  /** Seconds and hits after which the element is applied again, if not the usual 2.5 and 3. */
  icdRule?: [number, number];
  name?: string;
  /** For the Raiden Shogun: extra share for each stack she has saved up. */
  perStack?: Num;
}

/** Something that keeps hitting after the move, whoever is on the field. */
export interface Summon extends Only {
  id: string;
  /** Seconds after the move until the first one can come. */
  after?: number;
  lasts: Num;
  every: Num;
  /** Without this it hits by itself. */
  on?: "normal" | "hit" | "reaction" | "electroReaction";
  /** One after another, starting again at the end. */
  hits: Hit[][];
  /** Keeps the bonuses its owner had when it was cast. */
  snapshot?: boolean;
  /** Elemental particles per hit, on average. */
  particles?: number;
  /** Energy to its owner per full turn of `hits`. */
  energy?: number;
}

export interface Buff extends Only {
  id: string;
  /** Missing means always. */
  after?: number;
  lasts?: Num;
  /** Each one it helps can use it on this many hits. */
  uses?: Num;
  to: "self" | "active" | "others" | "team" | "enemy" | "next";
  /** "shred" lowers the enemy's resistance. "add" is flat damage on a hit. "react" makes reactions stronger. */
  stat: StatId | "shred" | "add" | "react" | "amp";
  /** Only for these. "same" and "swirled" are filled in while the fight runs. */
  el?: Element | "swirled";
  type?: Talent[];
  reaction?: string[];
  who?: Element[];
  weapons?: string[];
  amount: Amount;
  /** What starts it, for ones that don't come from a move. */
  on?: "swirl" | "swap";
  /** Only starts while its owner is on the field. */
  onField?: boolean;
  /** For gear: the move that starts it. */
  from?: string;
  /** Two people wearing it don't add up. */
  single?: boolean;
  /** Only while its owner is away from the field. */
  away?: boolean;
  /** An average or a guess rather than a fact. Shown as such. */
  guess?: string;
}

export interface Move extends Only {
  /** Seconds until somebody else can act. */
  time: number;
  cd?: number;
  hits?: Hit[];
  summons?: Summon[];
  buffs?: Buff[];
  /** Normal attacks in it, for things that answer to them: seconds after the start. */
  normals?: number[];
  /** Particles on average, and seconds until they are picked up. */
  particles?: number;
  /** Energy the move gives straight away. */
  energy?: { to: "self" | "team"; is: Amount }[];
}

export interface Build {
  id: string;
  name: string;
  role: string;
  /** Missing: works with anybody. Otherwise the team needs all of these. */
  for?: string[];
  /** Other things the team must have, such as an element. */
  needs?: Element[];
  weapon: string;
  sets: string;
  main: [sands: StatId, goblet: Element | StatId, circlet: StatId];
  subs: StatId[];
  /** Where in the turn order the preparation belongs. Low goes first. */
  order: number;
  /** Cast before everybody else's preparation. */
  early?: string[];
  prepare: string[];
  /** Fights on the field with these, then repeats `fill` until the round is over. */
  field?: { moves: string[]; fill: string };
}

export interface Kit {
  id: string;
  name: string;
  element: Element;
  weapon: "sword" | "claymore" | "polearm" | "bow" | "catalyst";
  rarity: 4 | 5;
  /** Which talent levels go up at constellation 3 and 5. */
  ups: ["skill" | "burst" | "normal", "skill" | "burst" | "normal"];
  /** Where they come from, if partners care. */
  from?: "natlan";
  /** Reference to the burst's energy cost, or 0 if it needs none. */
  cost: Num;
  /** Burst is used once in this many rounds. */
  burstEvery?: number;
  moves: Record<string, Move>;
  always?: Buff[];
  /** Shows next to the score: what they do for staying alive. */
  comfort?: ("heals active" | "heals team" | "shield" | "resists")[];
  /** Things that can't be told from the text, or were simplified. */
  unsure?: string[];
  builds: Build[];
}

export interface Gear {
  buffs?: Buff[];
  /** Colourless particles it makes each round. */
  energy?: number;
  /** Energy it gives its owner each round. */
  flat?: number;
  note?: string;
}
