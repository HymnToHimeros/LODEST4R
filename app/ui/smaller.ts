/** The longest side a kept picture may have. Enough to read a layout by, and to fill a window. */
const LONGEST = 2600;

/** Makes a picture of the person's own small enough to keep, whatever kind it was. */
export async function smaller(picture: Blob): Promise<Blob> {
  const from = await createImageBitmap(picture).catch(() => { throw new Error("That isn't a picture this program can read."); });
  const k = Math.min(1, LONGEST / Math.max(from.width, from.height));
  const paper = new OffscreenCanvas(Math.max(1, Math.round(from.width * k)), Math.max(1, Math.round(from.height * k)));
  paper.getContext("2d")!.drawImage(from, 0, 0, paper.width, paper.height);
  from.close();
  return paper.convertToBlob({ type: "image/webp", quality: 0.9 });
}
