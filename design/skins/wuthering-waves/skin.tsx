import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import { Sign } from "./Sign";
import "./skin.css";

/** A short sound. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-10.800-2h1.600v4h-1.600ZM-5.800-6h1.600v12h-1.600ZM-.8-11.500H.8v23H-.8ZM4.200-6h1.600v12H4.200ZM9.200-2h1.600v4H9.200Z" /></svg>;

export const skin: Skin = { id: "wuthering-waves", order: 4, scene, focus: 82, Mark, Sign };
