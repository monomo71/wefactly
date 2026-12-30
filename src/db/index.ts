import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL ontbreekt. Kopieer .env.example naar .env.");

// Hergebruik de verbindingen als Next.js tijdens het ontwikkelen herlaadt.
const globalForDb = globalThis as unknown as { pool?: Pool };
const pool = globalForDb.pool ?? new Pool({ connectionString });
// Een ongebruikte verbinding kan wegvallen, bijvoorbeeld bij het terugzetten van een back-up. De pool maakt dan een nieuwe.
if (pool.listenerCount("error") === 0) pool.on("error", (error) => console.error("Verbinding met de database verbroken", error.message));
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
