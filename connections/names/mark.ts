// Each game's own icon, as its maker shows it in Apple's App Store. The store is asked for the address because it changes with every season of the game.

export async function markOf(get: (name: string, url: string, days: number) => Promise<string>, id: number): Promise<Record<string, string>> {
  try {
    const url = JSON.parse(await get(`mark-${id}.json`, `https://itunes.apple.com/lookup?id=${id}`, 14)).results?.[0]?.artworkUrl512;
    return /^https:\/\/[\w.-]+\.mzstatic\.com\//.test(url) ? { game: url } : {};
  } catch { return {}; }
}
