/** What a public list knows about one character: addresses of pictures, and what it is. */
export interface Look {
  /** Wide artwork with the character in the middle. */
  art: string;
  /** An upright picture for the gallery. Without one, the artwork is cut to fit. */
  card?: string;
  /** Head and shoulders, filling the picture to its edges. Never one that is cut round: it would leave empty corners in a tile. */
  face: string;
  skills: string[];
  /** Skill pictures by the skill's name, for games whose skills don't come in a fixed order. */
  named?: Record<string, string>;
  /** One for each extra copy. */
  ranks: string[];
  rarity: number;
  element?: string;
  kind?: string;
}

/** Looks things up by the name the game gives them. Spaces, signs and capitals don't matter. */
export interface Pictures {
  /** `id` is the number the account knows them by, if any. */
  person(name: string, id?: string): Look | undefined;
  /** The name of everybody there is. */
  everyone?: string[];
  gear(name: string): string | undefined;
  /** The same as large artwork, where the game has some. */
  gearArt?(name: string): string | undefined;
  piece(set: string, slot: string): string | undefined;
  thing(name: string): string | undefined;
  /** Which of `kinds` something in the bag belongs to, and what kind of weapon something is. */
  kind?(name: string): string | undefined;
  gearKind?(name: string): string | undefined;
  /** What the bag is sorted into, in the order it should stand. */
  kinds?: string[];
  /**
   * The game's own small icons, by the word the app uses: an element, a weapon type, the id of a stamina or a currency.
   * "game" is the icon of the game itself.
   */
  signs?: Record<string, string>;
  /** Only the icons are here so far. The names and pictures are on their way. */
  early?: boolean;
}

export interface PictureSource {
  packId: string;
  /** Icons whose address is known without asking first. The thin bar over the game needs no more than these. */
  signs?: Record<string, string>;
  /** Gets a text from the web, or the copy on this PC if it is younger than `days`. */
  load(get: (name: string, url: string, days: number) => Promise<string>): Promise<Pictures>;
}
