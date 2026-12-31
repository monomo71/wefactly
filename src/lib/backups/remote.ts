import "server-only";

import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout as wait } from "node:timers/promises";
import type { ReadableStream as WebStream } from "node:stream/web";
import { AwsClient } from "aws4fetch";

import type { backupSettings } from "@/db/schema";
import { BackupError } from "@/lib/backups/error";
import { decrypt } from "@/lib/secrets";

/** Kopie van een back-up in opslag die met S3 werkt, zoals Hetzner, Scaleway, OVH, Backblaze, Cloudflare R2 of Amazon. */

export type Remote = { endpoint: string; region: string; bucket: string; folder: string; keyId: string; secret: string };
type Settings = typeof backupSettings.$inferSelect;

export const REMOTE_SECRET_CONTEXT = "backup:s3";
const SHORT = 30_000;
const LONG = 3 * 60 * 60_000;
/** Grens van S3 voor een bestand dat in één keer wordt verstuurd. */
const MAX_UPLOAD = 5 * 1024 ** 3;

/** Null als er geen kopie elders wordt bewaard. */
export function toRemote(settings: Settings): Remote | null {
  if (!settings.remoteEnabled) return null;
  const secret = decrypt(settings.remoteSecret, REMOTE_SECRET_CONTEXT);
  if (!secret) throw new BackupError("De geheime sleutel van de opslag is niet te openen. Vul hem opnieuw in bij de instellingen.");
  return { endpoint: settings.remoteEndpoint, region: settings.remoteRegion, bucket: settings.remoteBucket, folder: settings.remoteFolder, keyId: settings.remoteKeyId, secret };
}

/** Een onversleutelde verbinding mag alleen binnen het eigen netwerk, bijvoorbeeld naar een NAS. */
export function isAllowedEndpoint(value: string) {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, username, search, hash } = new URL(value);
  if (username || search || hash) return false;
  if (protocol === "https:") return true;
  const isPrivate = hostname === "localhost" || (isIP(hostname) === 4 && /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname));
  return protocol === "http:" && isPrivate;
}

const explanations: Record<string, string> = {
  InvalidAccessKeyId: "De sleutel-id is onbekend bij deze opslag.",
  SignatureDoesNotMatch: "De geheime sleutel klopt niet.",
  AccessDenied: "Deze sleutel mag dit niet in deze bucket. Geef hem rechten om te lezen, te schrijven en te verwijderen.",
  NoSuchBucket: "Deze bucket bestaat niet.",
  AuthorizationHeaderMalformed: "De regio klopt niet.",
  PermanentRedirect: "Het adres hoort niet bij deze bucket. Controleer het adres en de regio.",
  NoSuchKey: "Dit bestand staat niet meer in de opslag.",
  RequestTimeTooSkewed: "De klok van de server loopt niet gelijk.",
};

type Upload = { size: number; open: () => Readable };
const RETRIES = 2;

/**
 * Verstuurt een bestand met de grootte erbij. fetch laat die weg, en dan weigert onder andere Cloudflare R2 het bestand.
 * Volgt geen doorverwijzing: die zou de gegevens naar een ander adres kunnen sturen.
 */
function sendOnce(signed: Request, { size, open }: Upload, signal: AbortSignal) {
  return new Promise<Response>((resolve, reject) => {
    const send = signed.url.startsWith("https:") ? https.request : http.request;
    const outgoing = send(signed.url, { method: signed.method, headers: { ...Object.fromEntries(signed.headers), "content-length": size }, signal }, (incoming) => {
      const parts: Buffer[] = [];
      incoming.on("data", (part: Buffer) => parts.push(part));
      incoming.on("error", reject);
      incoming.on("end", () => resolve(new Response(Buffer.concat(parts).toString("utf8") || null, { status: incoming.statusCode ?? 500 })));
    });
    outgoing.on("error", reject);
    // Weigert de opslag al tijdens het versturen, dan telt het antwoord en niet de afgebroken verbinding.
    pipeline(open(), outgoing).catch((error) => outgoing.destroy(error));
  });
}

async function upload(client: AwsClient, url: string, headers: Record<string, string> | undefined, body: Upload, signal: AbortSignal) {
  for (let attempt = 0; ; attempt += 1) {
    const isLast = attempt === RETRIES;
    try {
      const response = await sendOnce(await client.sign(url, { method: "PUT", headers }), body, signal);
      if (isLast || (response.status < 500 && response.status !== 429)) return response;
    } catch (error) {
      if (isLast || signal.aborted) throw error;
    }
    await wait(500 * 2 ** attempt);
  }
}

async function request(remote: Remote, method: string, name: string, options: { query?: Record<string, string>; body?: Upload; sha256?: string; timeout?: number } = {}) {
  const client = new AwsClient({ accessKeyId: remote.keyId, secretAccessKey: remote.secret, service: "s3", region: remote.region, retries: RETRIES });
  const key = name && [remote.folder, name].filter(Boolean).join("/");
  const url = new URL(`${remote.endpoint.replace(/\/+$/, "")}/${encodeURIComponent(remote.bucket)}/${key.split("/").map(encodeURIComponent).join("/")}`);
  for (const [field, value] of Object.entries(options.query ?? {})) url.searchParams.set(field, value);
  let response: Response;
  try {
    const headers = options.sha256 ? { "x-amz-content-sha256": options.sha256 } : undefined;
    const signal = AbortSignal.timeout(options.timeout ?? SHORT);
    response = options.body
      ? await upload(client, url.toString(), headers, options.body, signal)
      : // Een doorverwijzing zou de gegevens naar een ander adres kunnen sturen.
        await client.fetch(url.toString(), { method, cache: "no-store", redirect: "manual", headers, signal });
  } catch (error) {
    console.error("Opslag niet bereikbaar", error);
    throw new BackupError("De opslag is niet bereikbaar. Controleer het adres en de verbinding.");
  }
  if (response.ok) return response;
  const text = method === "HEAD" ? "" : await response.text().catch(() => "");
  const code = /<Code>([^<]+)<\/Code>/.exec(text)?.[1] ?? "";
  console.error("Opslag weigert", method, response.status, code);
  throw new BackupError(explanations[code] ?? (response.status === 404 ? explanations.NoSuchKey : `De opslag geeft een fout (${[response.status, code].filter(Boolean).join(" ")}).`));
}

/** De opslag controleert zelf of het bestand goed is aangekomen, met het controlegetal dat wordt meegestuurd. */
export async function uploadRemote(remote: Remote, name: string, file: string, sha256: string) {
  const { size } = await stat(file);
  if (size > MAX_UPLOAD) throw new BackupError("De back-up is groter dan 5 GB. Zo'n grote kopie kan weFactly nog niet versturen.");
  await request(remote, "PUT", name, { body: { size, open: () => createReadStream(file) }, sha256, timeout: LONG });
  const response = await request(remote, "HEAD", name);
  if (Number(response.headers.get("content-length")) !== size) throw new BackupError("De kopie in de opslag heeft een andere grootte dan het origineel.");
}

export async function downloadRemote(remote: Remote, name: string, target: string) {
  const response = await request(remote, "GET", name, { timeout: LONG });
  if (!response.body) throw new BackupError("De opslag gaf een leeg antwoord.");
  await pipeline(Readable.fromWeb(response.body as WebStream), createWriteStream(target, { mode: 0o600 }));
}

export const deleteRemote = async (remote: Remote, name: string) => void (await request(remote, "DELETE", name));

export async function listRemote(remote: Remote) {
  const prefix = remote.folder ? `${remote.folder}/` : "";
  const files: { name: string; size: number }[] = [];
  let token = "";
  do {
    const response = await request(remote, "GET", "", { query: { "list-type": "2", prefix, ...(token && { "continuation-token": token }) } });
    const text = await response.text();
    for (const [, item] of text.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = /<Key>([^<]*)<\/Key>/.exec(item)?.[1] ?? "";
      files.push({ name: key.slice(prefix.length), size: Number(/<Size>(\d+)<\/Size>/.exec(item)?.[1] ?? 0) });
    }
    token = (/<NextContinuationToken>([^<]*)<\/NextContinuationToken>/.exec(text)?.[1] ?? "").replaceAll("&amp;", "&");
  } while (token);
  return files;
}

/** Schrijft, leest en verwijdert een klein bestand. Zo blijkt meteen of alle rechten er zijn. */
export async function testRemote(remote: Remote) {
  const name = `proef-${randomUUID()}.txt`;
  const text = "Proefbestand van weFactly. Dit mag weg.";
  await request(remote, "PUT", name, { body: { size: Buffer.byteLength(text), open: () => Readable.from([Buffer.from(text)]) } });
  const stored = await (await request(remote, "GET", name)).text();
  const files = await listRemote(remote);
  await deleteRemote(remote, name);
  if (stored !== text || !files.some((file) => file.name === name)) throw new BackupError("De opslag geeft het proefbestand niet goed terug.");
}
