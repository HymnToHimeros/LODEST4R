import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";
import { Sign } from "./Sign";
import "./skin.css";

/** A tape reel. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M0-11A11 11 0 1 1 0 11 11 11 0 1 1 0-11ZM0-2.8A2.8 2.8 0 1 0 0 2.8 2.8 2.8 0 1 0 0-2.800ZM0-8.5A1.7 1.7 0 1 0 0-5.1 1.7 1.7 0 1 0 0-8.500ZM-5.9 1.7A1.7 1.7 0 1 0-5.9 5.1 1.7 1.7 0 1 0-5.9 1.700ZM5.9 1.7A1.7 1.7 0 1 0 5.9 5.1 1.7 1.7 0 1 0 5.9 1.700Z" /></svg>;

export const skin: Skin = { id: "zenless", order: 3, scene, focus: 88, Mark, Sign, standing: true };
