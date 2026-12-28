// The maps of the other games, opened in the real program. Three fetch their pins from the internet, two start empty and take pins of one's own.
const FETCHED = ["Endfield", "Star Rail", "Wuthering"];
const OWN = ["Zenless", "Silver Palace"];

export async function checkMaps({ main, shot, check, wait }) {
  await main.click(".rail .low");
  await main.click(".parts button:has-text('Games')");
  for (const game of [...FETCHED, ...OWN]) {
    const add = main.locator(".shelf .connection", { hasText: game }).getByText("Add");
    if (await add.count()) { await add.click(); await wait(500); }
  }
  const open = async (game) => {
    await main.click(`.switcher button[title*='${game}']`);
    await main.waitForSelector(`.whose:has-text('${game}')`);
    // A game with more than a map keeps it behind World.
    if (await main.locator(".pages button:has-text('World')").count()) {
      await main.click(".pages button:has-text('World')");
      await main.click(".gates button:has-text('Explore')");
    } else await main.click(".pages button:has-text('Explore')");
    return main.waitForSelector(".map-bar", { timeout: 90000 }).then(() => true, () => false);
  };
  const left = async () => Number((await main.locator(".map-bar p b").first().innerText()).replace(/\D/g, ""));
  const file = (game) => game.toLowerCase().replace(" ", "-");

  for (const game of FETCHED) {
    const there = await open(game);
    await wait(6000);
    shot(`16-map-${file(game)}`);
    check(`the map of ${game} has pins`, there && (await left()) > 0, there ? `${await left()} left` : (await main.locator(".map-wait").allInnerTexts()).join(" "));
  }
  for (const game of OWN) {
    const there = await open(game);
    if (there) {
      await main.click(".map-bar button:has-text('Add a pin')");
      const box = await main.locator(".map-frame").boundingBox();
      await main.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
      await main.fill("#pin-name", "Windows check");
      await main.click("text=Save pin");
      await wait(1500);
      // Another page and back again, so it has to come from what was saved.
      await main.click(".pages button:has-text('Today')");
      await open(game);
    }
    await wait(1000);
    shot(`16-map-${file(game)}`);
    check(`a pin of one's own stays on the map of ${game}`, there && (await left()) === 1);
  }
}
