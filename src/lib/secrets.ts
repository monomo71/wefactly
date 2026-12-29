import "server-only";

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/** Versleutelt wachtwoorden en tokens voor de database. De sleutel komt uit BETTER_AUTH_SECRET. */

function key() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET ontbreekt.");
  return Buffer.from(hkdfSync("sha256", secret, "", "wefactly-geheimen-v1", 32));
}

/** `context` hoort bij de plek van het geheim. Op een andere plek is het niet te openen. */
export function encrypt(value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv).setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

/** Geeft null als de waarde niet te openen is, bijvoorbeeld na een nieuwe BETTER_AUTH_SECRET. */
export function decrypt(value: string, context: string) {
  try {
    const bytes = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(context));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
