import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import { Sign } from "./Sign";
import "./skin.css";

/** A ringed world. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="5.4" /><ellipse rx="11" ry="3" transform="rotate(-24)" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>;

export const skin: Skin = { id: "star-rail", order: 2, scene, focus: 78, Mark, Sign };
