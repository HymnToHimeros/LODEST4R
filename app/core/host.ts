import { act, newState, readState, type Action } from "./state";
import { withoutAuto } from "./map";
import type { Voice } from "./dialogue";
import type { Word } from "./panel";
import type { Again, Ask, LoginPlan, Puzzle } from "./connection";
import type { Live } from "./live";
import type { Ground } from "./sync/keeper";
import type { AppState, Settings } from "./types";

export interface OverlayMode {
  /** The title of the game in front, empty for the desktop, null when nothing may be drawn. */
  game: string | null;
  deck: boolean;
  moving: boolean;
  /** The exploration map is open. */
  map: boolean;
  /** The blueprints and the guide are open beside the game. */
  desk: boolean;
  /** The worth of the piece of gear on the screen is being shown. */
  look: boolean;
  /** Something is being looked up. */
  find: boolean;
  /** The story is read aloud. */
  voice: boolean;
  /** The bar and the cards are hidden, and only the voice keeps the overlay there. */
  bare: boolean;
}

/** What was read on the screen, in dots of the game's window. */
export interface Glanced { words: Word[]; /** All of the window, and not only where the piece was. */ all: boolean; width: number; height: number }
export interface Spot { x: number; y: number; width: number; height: number }
/** Whatever reads the screen while a piece is looked at. */
export interface Reader { /** Until the returned function is called. */ watch(cb: (g: Glanced) => void, failed: (why: string) => void): () => void; /** Where to look from now on. */ at(s: Spot | null): void; /** How many dots make one of the page's. */ dots: number }

/** What stood at the top right of a game's window, read twice from one picture, and along its lowest line. Places are dots of that window. */
export interface TopSeen { title: string; words: Word[]; again: Word[]; foot: Word[]; width: number; height: number }

/** What the page in the small window says about itself. */
export interface GuideNow { title: string; url: string; at: number | null; long: number | null; plays: boolean }
type Place = { x: number; y: number; width: number; height: number };
/** The small window over the game with a website in it, and reading the screen once for it. */
export interface GuideWindow {
  words(): Promise<Glanced>;
  open(url: string, from: number | undefined, at: Place, solid: number): Promise<void>;
  place(at: Place, solid: number): void;
  tell(what: "play" | "back" | "on" | "before"): void;
  close(): void;
  /** Lets the person type into the overlay, or gives the keyboard back to the game. */
  type(on: boolean): void;
  watch(cb: (now: GuideNow | null) => void): () => void;
}
export interface HowToSay { voice?: string; pitch: number; speed: number; volume: number }
export interface StoryLine { at: number; who: string; text: string }
export interface StoryDay { day: string; lines: StoryLine[] }
/** The voices of Windows, and what they read. */
export interface Speaker {
  voices(): Promise<Voice[]>;
  say(text: string, how: HowToSay): Promise<number>;
  hush(): void;
  /** Reads that part of the screen until the returned function is called. */
  watch(part: { left: number; top: number; right: number; bottom: number }, cb: (g: Glanced) => void, failed: (why: string) => void): () => void;
  keep(game: string, day: string, line: StoryLine): Promise<void>;
  story(game: string): Promise<StoryDay[]>;
  drop(game: string, day: string): Promise<void>;
}

/** How well a listener understands its game. Says nothing about who is playing. */
export interface HeardNotes { signedIn: boolean; bag: number; characters: number; /** What was paid for pulls, and how many pulls were understood. */ spent: number; pulls: number; missed: number; /** How the messages around a missed one were built. */ messages: string[]; /** Messages that have something of a pull and weren't recognised. */ like?: string[]; /** What came once the bag was known, in numbers: changed things, changed numbers of the player, messages packed or cut, messages that couldn't be read, conversations, things with another beginning, and each kind of message. */ after?: { things: number; own: number; packed: number; unread: number; talks: number; strange: number; dust: number; kinds: string } }
export interface HelperLook { state: string; text: string; /** The whole account. */ file?: unknown; files: number; /** The small numbers that change while playing. */ live?: unknown; /** How the listening itself goes. */ path?: { way: string; packets: number; understood: number; holes: number | null; biggest: number; /** Missing if this listener doesn't say. */ notes?: HeardNotes | null } | null }

/** Where a game is on this PC. `by` says what starts it: the file the person chose, a shop, the game itself or its makers' launcher. */
export interface FoundGame { by: "chosen" | "steam" | "epic" | "game" | "maker" | null; path: string; /** The launcher's name, if it is there. */ maker: string | null; version: string | null; photos: boolean; /** It wants administrator rights: "given" if Windows was told yes for good, "once" if it still has to ask. */ rights?: "given" | "once" | null; /** This game can be started without its launcher: true when that is switched on, false when off. Missing when it can't. */ direct?: boolean | null }
/** The newest version, and the next one while it can be downloaded ahead. */
export interface Versions { now: string; soon: string | null }

/** A newer version of LODEST4R itself. `notes` is what is new, one thing on each line. */
export interface Newer { version: string; notes: string }

/** The door for the person's phone: what the phone has to open, and how many seconds ago one last asked. */
export interface PhoneHere { on: boolean; links: string[]; seen: number | null }

/** Getting a new login without the person. No window ever sees one: the Windows side puts it beside the one that is there, under its name with "-next", and it only takes that place once somebody tried it. */
export interface Renewing {
  /** Asks a website for the key that brings new logins later, and locks it away beside the one before. What the person typed stands in the question, locked for the website alone. Gives back the answer without the key. */
  swap(key: string, hosts: string[], a: Ask): Promise<string>;
  /** Asks for new logins with that key, for these saved ones and the cookies each of them needs. Gives back the top of the answer, and for which of them there is one. */
  renew(key: string, slots: [slot: string, cookies: string[]][], again: Again): Promise<{ answer: string; slots: string[] }>;
  /** Puts what was tried in its place, or throws it away. Only with `first` may it be the first one there. False if it didn't go in. */
  settle(slot: string, good: boolean, first?: boolean): Promise<boolean>;
  /** Shows the person a website's human check in the sign-in's own browser, and waits for them. */
  prove(browser: string, p: Puzzle): Promise<Record<string, string>>;
}

/** The LODEST4R account, and the game logins in it. No window ever sees a login: it only hands them from one lock into another. */
export interface AccountHere extends Ground {
  /** Hands over the key for the game logins. Nothing gives it back. */
  key(data: string): Promise<void>;
  /** A saved login, locked for the account. `mark` changes whenever the login does. Nothing if there is none. */
  shut(slot: string): Promise<{ text: string; mark: string } | null>;
  /** Puts a login from the account beside the one on this PC, to be tried (see Renewing), and gives back its mark. */
  open(slot: string, text: string): Promise<string>;
  /** Leaves a copy of a login on the server, for the daily check-in. */
  give(slot: string, site: string, headers: Record<string, string>): Promise<{ status: number; text: string }>;
}

/** What the screens need from whatever they run in: the Windows shell or a plain web page. */
export interface Host {
  load(): Promise<{ text: string | null; previous: string | null }>;
  /** False means something else saved first and the caller must reload. */
  save(text: string, baseRev: number): Promise<boolean>;
  onOtherSave(cb: () => void): void;
  /** The window titles to lie over, and whether to show on the empty desktop too. */
  setTitles(titles: string[], onDesktop: boolean): Promise<void>;
  /** With null none of them is caught, while Settings waits for new keys. */
  setHotkeys(keys: Settings["hotkeys"] | null): Promise<void>;
  /** Since when it is known which window is in front, and when each of those titles last was. */
  seen?(): Promise<{ since: number; titles: Record<string, number> }>;
  /** Tells the title of the game that has just come to the front, or nothing when it leaves. */
  onGame?(cb: (title: string | null) => void): void;
  /** Opens the website in this login's own browser window. */
  openLogin(browser: string, plan: LoginPlan): Promise<void>;
  /** Is someone signed in there by now? Locks a new login away. */
  lookLogin(browser: string, key: string, plan: LoginPlan): Promise<"closed" | "waiting" | "same" | "new">;
  closeLogin(): Promise<void>;
  /** Asks a website with what the person just typed, and locks the login it gives back away. Gives back the answer without that login. */
  signIn(key: string, plan: LoginPlan, typed: Record<string, string>): Promise<string>;
  /** Asks a website with the stored login. Gives back only the answer. */
  ask(key: string, a: Ask): Promise<string>;
  forgetLogin(key: string): Promise<void>;
  /** Missing where logins can't renew themselves. */
  renewing?: Renewing;
  /** Erases everything the login's own browser remembers. */
  forgetBrowser(browser: string): Promise<void>;
  /** Asks one of these websites without any login. */
  askOpen(hosts: string[], a: Ask): Promise<string>;
  /** A public list from the web, or the copy on this PC if it is younger than `days`. */
  kept(name: string, url: string, days: number): Promise<string>;
  /** Keeps a picture of the person's own on this PC, made smaller, and gives the name to ask for it by. */
  savePicture(picture: Blob): Promise<string>;
  dropPicture(name: string): Promise<void>;
  /** Puts a finished picture into the person's own Pictures folder, and gives back where. */
  saveImage?(picture: Blob, name: string): Promise<string>;
  /** Puts a picture on the desktop. */
  wallpaper?(picture: Blob): Promise<void>;
  copy(text: string): Promise<void>;
  /** Shows a website in the person's own browser. */
  openPage(url: string): Promise<void>;
  /** The links to the pull history that a game left on this PC, newest first. It only reads the files the game wrote. */
  findHistory?(game: string, quick?: boolean): Promise<string>;
  /** Starts LODEST4R a second time, only to listen to one game. Windows asks the person first for more rights. With `quietly` it only starts if Windows doesn't have to ask. */
  startHelper(name: string, quietly?: boolean): Promise<void>;
  /** How it is going. `file` comes only if there is a newer one than number `known`. */
  lookHelper(known: number): Promise<HelperLook>;
  stopHelper(): Promise<void>;
  /** Lets it fetch its lists ahead, so it can listen at once later. */
  /** How the last listening went, also if LODEST4R was closed since. */
  lastHelper?(name: string): Promise<{ at: number; path: NonNullable<HelperLook["path"]> } | null>;
  readyHelper?(name: string): Promise<void>;
  /** Whether Windows lets it start without asking. "old" if that was allowed for an earlier version. */
  helperAllowed?(): Promise<"yes" | "no" | "old">;
  /** Gives or takes that permission. Windows asks for it once. */
  allowHelper?(on: boolean): Promise<void>;
  /** The games whose window is open, by title, and then every time that changes. */
  onOpen?(cb: (titles: string[]) => void): void;
  /** Reads the top right of these games' windows now and then, for as long as one of them is in front. With none it stops. */
  watchTop?(titles: string[]): Promise<void>;
  /** What stood there, or why Windows can't read at all. */
  onTop?(cb: (seen: TopSeen) => void, failed: (why: string) => void): void;
  /** How large everything in the app window is, 1 being the usual. */
  zoom?(share: number): Promise<void>;
  /** Whether Windows starts LODEST4R by itself, and the way to change that. It then waits in the tray. */
  startsAlong?(): Promise<boolean>;
  startAlong?(on: boolean): Promise<void>;
  /** Puts a backup into the person's own Documents folder, and gives back where. */
  saveBackup?(text: string, name: string): Promise<string>;
  findGame?(id: string): Promise<FoundGame>;
  /** Starts a game, or with `through` its makers' launcher. Gives back what was started. */
  startGame?(id: string, through: boolean): Promise<string>;
  /** Windows lets the person pick the file. False if they didn't. */
  chooseGame?(id: string): Promise<boolean>;
  unchooseGame?(id: string): Promise<void>;
  /** From then on Windows asks again at every start. */
  askAgain?(): Promise<void>;
  /** Turns on or off starting this game without its launcher. Only some games can; off by default. */
  setDirect?(id: string, on: boolean): Promise<void>;
  /** Nothing if nobody can tell for this game. */
  newestGame?(id: string): Promise<Versions | null>;
  /** The pictures taken in a game since then, by name, oldest first. */
  photosOf?(id: string, since: number): Promise<{ name: string; at: number }[]>;
  photoWallpaper?(id: string, name: string): Promise<void>;
  /** The games to offer in the tray, and what to do when one is pressed there. */
  setTray?(games: [id: string, name: string][]): Promise<void>;
  onTray?(cb: (id: string) => void): void;
  /** Shows a message in the corner of the screen, the way Windows does for every program. */
  remind(title: string, text: string): Promise<void>;
  /** What approved apps may read, and which games each may start, by the fingerprint of their key. */
  setLink(on: boolean, views: Record<string, string>, starts: Record<string, string[]>): Promise<void>;
  /** The voices of Windows, and the story they read. */
  speaker?: Speaker;
  /** Erases what the websites in the small window remember. */
  forgetGuide?(): Promise<void>;
  /** Missing where LODEST4R can't renew itself. */
  update?: {
    look(): Promise<Newer | null>;
    /** Fetches it and installs it. If that works, it never comes back from here. */
    go(share: (percent: number) => void): Promise<void>;
    /** How the update before this start went, told once. */
    was(): Promise<{ from: string; worked: boolean } | null>;
  };
  /** Missing where there is no way to the account. */
  account?: AccountHere;
  /** The page on the person's own phone. */
  phone?: {
    set(on: boolean): Promise<PhoneHere>;
    /** A new code. The old one stops working. */
    renew(): Promise<PhoneHere>;
    look(): Promise<PhoneHere>;
    tell(text: string): Promise<void>;
    /** A phone asks for something to be done. `done` answers it, with why not if it wasn't. */
    onAsk(cb: (id: number, text: string) => void): () => void;
    done(id: number, error: string): Promise<void>;
  };
}

/** Holds the current state, saves every change, and copes with two windows changing it at once. */
export class Store {
  state: AppState = newState();
  notice = "";
  /** Goes up whenever something outside the saved state changed, for whoever keeps what they worked out from it. */
  turn = 0;
  /** What the LODEST4R server said. It is read like the rest of the state, but it is never saved with it. */
  private live: Record<string, Live> = {};
  private listeners = new Set<() => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private host: Host;

  constructor(host: Host) {
    this.host = host;
  }

  async start() {
    await this.reload();
    this.host.onOtherSave(() => {
      this.queue = this.queue.then(() => this.reload());
    });
  }

  subscribe(cb: () => void) {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }

  say(text: string) {
    this.notice = text;
    this.tell();
  }

  /** Something outside the saved state changed, so draw again. */
  refresh() {
    this.turn++;
    this.tell();
  }

  tellLive(live: Record<string, Live>) {
    this.live = live;
    this.put(this.state);
    this.refresh();
  }
  private put({ live: _, ...s }: AppState) { this.state = Object.keys(this.live).length ? { ...s, live: this.live } : s; }

  async do(...actions: Action[]): Promise<void> {
    await this.change((s) => actions.reduce((x, a) => act(x, a, Date.now()), s));
  }
  /** Once everything that was changed so far is saved. */
  async settled(): Promise<void> { await this.queue; }
  /** Puts in what another device of this person changed. False if that couldn't be saved. */
  join(fn: (s: AppState) => AppState): Promise<boolean> { return this.change(fn); }

  restore(text: string): boolean {
    const next = readState(text);
    if (!next) return false;
    void this.change((s) => ({ ...next, data: Object.fromEntries(Object.entries(next.data).map(([id, d]) => [id, withoutAuto(d)])), connections: {}, grants: [], settings: { ...next.settings, phone: false, keepLogins: s.settings.keepLogins }, rev: s.rev + 1, sync: s.sync, clashes: s.clashes, safe: s.safe, logins: s.logins }));
    return true;
  }

  private change(fn: (s: AppState) => AppState): Promise<boolean> {
    const job = this.queue.then(async () => {
      for (let tries = 0; tries < 5; tries++) {
        const { live: _, ...base } = this.state;
        const next = fn(base);
        if (next === base) return true;
        if (await this.host.save(JSON.stringify(next), base.rev)) {
          this.put(next);
          this.tell();
          return true;
        }
        await this.reload();
      }
      throw new Error("Another window kept changing things.");
    }).catch((e) => { this.say(`That wasn't saved. ${e instanceof Error ? e.message : String(e)}`); return false; });
    this.queue = job;
    return job;
  }

  private async reload() {
    const { text, previous } = await this.host.load();
    const main = text === null ? null : readState(text);
    if (main) this.put(main);
    else if (text !== null) {
      const old = previous === null ? null : readState(previous);
      // Keep the damaged file's number so the next save can replace it. What is missing in the older copy wasn't thrown away by anybody.
      this.put(old ? { ...old, sync: undefined } : newState());
      this.notice = old ? "Your saved file was damaged, so the copy before it was opened." : "Your saved file was damaged and couldn't be opened.";
    }
    this.tell();
  }

  protected tell() {
    for (const l of this.listeners) l();
  }
}
