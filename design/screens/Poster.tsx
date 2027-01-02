import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Art } from "./parts";
import { Picture } from "./Picture";
import type { Cover, Game } from "./types";

/** Somebody, or something worth having, hung up as a poster. Whoever can be pressed steps onto the page. */
export function Poster({ game, of, ware, on, press, children }: { game: Game; of: Cover; /** The picture of a thing, where there is nobody. */ ware?: string; on?: boolean; press?: () => void; children?: ComponentChildren }) {
  const { Dial } = game.skin;
  const [lost, lose] = useState(false);
  const inside = (
    <>
      {of.art ? <Art of={of.art} face={of.face} at={of.at} /> : ware && !lost ? <Picture of={ware} width={460} height={0} class="ware" failed={() => lose(true)} /> : <span class="stand-in" data-stand-in><Dial share={1} /></span>}
      <span class="poster-text"><strong>{of.name}</strong>{children}</span>
    </>
  );
  // On a narrow poster a long name is set smaller instead of being broken in two.
  const style = { "--tone": of.tone, "--long": Math.max(...of.name.split(/[\s-]+/).map((x) => x.length)) };
  return press && of.art ? <button type="button" class="poster" aria-pressed={on} title={`Show ${of.name}`} style={style} onClick={press}>{inside}</button> : <div class="poster" style={style}>{inside}</div>;
}
