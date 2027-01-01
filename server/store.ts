// The server's way to its own database. The key for it is given to the function by the hosting service and never leaves it.

export interface Env { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string; SUPABASE_SECRET_KEYS?: string }

export class Store {
  #key: string;
  constructor(private at: string, key: string) { this.#key = key; }

  static from(env: Env): Store {
    const key = env.SUPABASE_SERVICE_ROLE_KEY ?? (JSON.parse(env.SUPABASE_SECRET_KEYS ?? "{}") as Record<string, string>).default;
    if (!env.SUPABASE_URL || !key) throw new Error("The server's own key is missing.");
    return new Store(env.SUPABASE_URL, key);
  }

  async #ask<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
    const r = await fetch(`${this.at}${path}`, {
      method, signal: AbortSignal.timeout(30_000), ...(body !== undefined && { body: JSON.stringify(body) }),
      headers: { apikey: this.#key, ...(this.#key.startsWith("eyJ") && { authorization: `Bearer ${this.#key}` }), "content-type": "application/json", ...headers },
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`The database said ${r.status}: ${text.slice(0, 300)}`);
    return (text ? JSON.parse(text) : undefined) as T;
  }

  /** One of the functions in server/database/. */
  call<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> { return this.#ask("POST", `/rest/v1/rpc/${name}`, args); }
  read<T>(table: string, query: string): Promise<T[]> { return this.#ask("GET", `/rest/v1/${table}?${query}`); }
  write(table: string, rows: object | object[], also = ""): Promise<unknown> {
    return this.#ask("POST", `/rest/v1/${table}${also && `?${also}`}`, rows, { prefer: `return=minimal${also ? ",resolution=merge-duplicates" : ""}` });
  }
  change(table: string, which: string, to: object): Promise<unknown> { return this.#ask("PATCH", `/rest/v1/${table}?${which}`, to, { prefer: "return=minimal" }); }

  /** An address that one file may be written to for the next two hours. */
  async door(file: string): Promise<string> {
    const { url } = await this.#ask<{ url: string }>("POST", `/storage/v1/object/upload/sign/open/${file}`, {}, { "x-upsert": "true" });
    return `${this.at}/storage/v1${url}`;
  }
}
