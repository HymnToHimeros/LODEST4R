import type { Skin } from "../../screens/types";
import scene from "./scene.svg?url&inline";

/** A slim four-point star. */
const Mark = () => <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-12Q.9-.9 12 0 .9.9 0 12-.9.9-12 0-.9-.9 0-12Z" /></svg>;

/** For any game that has no skin of its own yet. */
export const skin: Skin = { id: "plain", order: 99, scene, focus: 60, Mark };
