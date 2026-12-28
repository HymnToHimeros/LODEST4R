import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import { Sign } from "./Sign";
import "./skin.css";

/** A keyhole. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M0-12A12 12 0 1 1 0 12 12 12 0 1 1 0-12ZM0-10.600A10.600 10.600 0 1 0 0 10.600 10.600 10.600 0 1 0 0-10.600ZM0-6.500A3.800 3.800 0 0 1 1.900.6L3.400 7H-3.400L-1.900.6A3.800 3.800 0 0 1 0-6.500Z" /></svg>;

export const skin: Skin = { id: "silver-palace", order: 6, scene, focus: 82, Mark, Sign };
