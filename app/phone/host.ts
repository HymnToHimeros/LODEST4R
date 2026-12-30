import type { Host } from "../core/host";
import { far } from "../ui/far";

const onPc = async (): Promise<never> => { throw new Error("This is done on your PC."); };

/** What a page on the phone can do by itself. It is little, and everything else stays with the PC. */
export const farHost: Host = {
  load: async () => ({ text: null, previous: null }), save: onPc, onOtherSave: () => {}, setTitles: onPc, setHotkeys: onPc,
  openLogin: onPc, lookLogin: onPc, closeLogin: onPc, signIn: onPc, ask: onPc, forgetLogin: onPc, forgetBrowser: onPc, askOpen: onPc,
  savePicture: onPc, dropPicture: onPc, startHelper: onPc, lookHelper: onPc, stopHelper: onPc, remind: onPc, setLink: onPc,
  kept: async (name, url, days) => new TextDecoder().decode(await far!.kept(name, url, days)),
  // The newer way to copy only exists on pages that came over the internet, locked.
  copy: async (text) => {
    const t = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
    t.style.cssText = "position:fixed;top:0;opacity:0";
    (document.querySelector("dialog[open]") ?? document.body).append(t);
    t.select();
    const did = document.execCommand("copy");
    t.remove();
    if (!did) throw new Error("Your phone didn't let it be copied.");
  },
  openPage: async (url) => void open(url, "_blank", "noopener"),
};
