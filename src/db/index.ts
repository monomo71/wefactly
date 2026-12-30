import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL ontbreekt. Kopieer .env.example naar .env.");

// Hergebruik de verbindingen als Next.js tijdens het ontwikkelen herlaadt.
const globalForDb = globalThis as unknown as { pool?: Pool };
const pool = globalForDb.pool ?? new Pool({
  connectionString,
  max: Number(process.env.DATABASE_POOL_MAX) || 10,
  // Liever een foutmelding dan een app die voor altijd wacht op een vrije verbinding.
  connectionTimeoutMillis: 10_000,
});
// Een ongebruikte verbinding kan wegvallen, bijvoorbeeld bij het terugzetten van een back-up. De pool maakt dan een nieuwe.
if (pool.listenerCount("error") === 0) pool.on("error", (error) => console.error("Verbinding met de database verbroken", error.message));
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });

/** De database zelf of een lopende transactie. Geef binnen een transactie altijd `tx` door: `db` vraagt een tweede verbinding, en als die op zijn wacht iedereen op elkaar. */
export type Reader = typeof db | Transaction;
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
