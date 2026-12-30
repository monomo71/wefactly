import "server-only";

import path from "node:path";

/** Plek van een bestand in STORAGE_DIR. */
export function storagePath(...parts: string[]) {
  const root = path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR || "storage");
  return path.join(root, ...parts);
}
