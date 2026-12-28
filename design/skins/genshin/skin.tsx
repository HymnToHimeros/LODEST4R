import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import { Sign } from "./Sign";
import "./skin.css";

/** A slim compass star. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-12Q.9-.9 12 0 .9.9 0 12-.9.9-12 0-.9-.9 0-12Z" /></svg>;

export const skin: Skin = { id: "genshin", order: 1, scene, focus: 72, Mark, Sign };
