// Reads Zenless Zone Zero's files from the disk, for the tools and the tests.
import { disk } from "../core/disk.ts";
import { FILES } from "./app.ts";
import { data, type Everything } from "./index.ts";

export const files = () => disk(import.meta.url, FILES) as unknown as Everything;
export const load = () => data(files());
