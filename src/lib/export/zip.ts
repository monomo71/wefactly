import "server-only";

import { Zip, ZipDeflate } from "fflate";

export type ZipEntry = { name: string; data: Uint8Array };

/** Een zipbestand kan zonder uitbreiding niet groter zijn dan 4 GB. */
const MAX_BYTES = 4_000_000_000;

/** Maakt een zipbestand stuk voor stuk, zodat een grote administratie niet in het geheugen hoeft te passen. */
export async function* zipStream(entries: AsyncIterable<ZipEntry>): AsyncGenerator<Uint8Array> {
  const ready: Uint8Array[] = [];
  let failure: Error | null = null;
  let size = 0;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    else ready.push(chunk);
  });
  function* flush() {
    if (failure) throw failure;
    for (const chunk of ready.splice(0)) {
      size += chunk.length;
      yield chunk;
    }
    if (size > MAX_BYTES) throw new Error("De administratie is te groot voor één zipbestand.");
  }
  for await (const { name, data } of entries) {
    const file = new ZipDeflate(name, { level: 6 });
    zip.add(file);
    file.push(data, true);
    yield* flush();
  }
  zip.end();
  yield* flush();
}
