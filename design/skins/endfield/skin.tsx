import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import { Sign } from "./Sign";
import "./skin.css";

/** A surveyor's mark. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M0-11.500 11.500 0 0 11.500-11.500 0ZM0-6.500-6.500 0 0 6.500 6.500 0ZM0-2.600 2.600 0 0 2.600-2.600 0Z" /></svg>;

export const skin: Skin = { id: "endfield", order: 5, scene, focus: 84, Mark, Sign };
