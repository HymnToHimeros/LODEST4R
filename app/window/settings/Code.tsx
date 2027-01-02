import { encode } from "uqr";

/** The address as a pattern a phone's camera can read. Always dark on light, because many cameras need it so. */
export function Code({ text }: { text: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 3 });
  const path = data.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
  return <svg class="phone-code" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Code for your phone's camera" shapeRendering="crispEdges"><rect width={size} height={size} fill="#f6f1ea" /><path d={path} fill="#17131c" /></svg>;
}
