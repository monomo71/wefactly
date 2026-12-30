/** Leest de inhoud van een verzoek, of geeft null als die te groot is. Zo kan niemand het geheugen vullen. */
export async function readLimited(request: Request, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get("content-length")) > maxBytes) return null;
  if (!request.body) return "";
  const parts: Uint8Array[] = [];
  let size = 0;
  // Ook tellen tijdens het lezen, want de opgegeven grootte kan ontbreken.
  for await (const part of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += part.byteLength;
    if (size > maxBytes) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString("utf8");
}
