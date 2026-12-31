import "server-only";

import { execFile, spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import pg from "pg";

import { BackupError } from "@/lib/backups/error";

/** Alles wat met PostgreSQL zelf te maken heeft: een kopie maken, terugzetten in een proefdatabase, vergelijken en omwisselen. */

const run = promisify(execFile);
const MIGRATIONS = "drizzle";
/** Lopende sessies en eenmalige links horen niet in een back-up. De lijst met back-ups hoort bij de server, niet bij de gegevens. */
const SKIPPED = ["public.session", "public.verification", "public.backup"];
const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;

export type TableCheck = { name: string; rows: string; hash: string };

const liveUrl = () => new URL(process.env.DATABASE_URL ?? "");
export const databaseName = () => decodeURIComponent(liveUrl().pathname.slice(1));
function urlOf(database: string) {
  const url = liveUrl();
  url.pathname = `/${encodeURIComponent(database)}`;
  return url;
}

export async function withClient<T>(database: string, work: (client: pg.Client) => Promise<T>) {
  const client = new pg.Client({ connectionString: urlOf(database).toString() });
  // Zonder luisteraar stopt de hele app als de verbinding wegvalt.
  client.on("error", (error) => console.error("Verbinding voor de back-up verbroken", error.message));
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end().catch(() => {});
  }
}

/** Voert werk uit terwijl geen andere back-up of terugzetting voor deze database loopt. Geeft null als er al een bezig is. */
export async function withBackupLock<T>(work: () => Promise<T>): Promise<T | null> {
  // Via een andere database, want bij het terugzetten worden alle verbindingen met de eigen database verbroken.
  return withClient("postgres", async (client) => {
    const { rows } = await client.query("select pg_try_advisory_lock(hashtext('wefactly-back-up'), hashtext($1)) as free", [databaseName()]);
    return rows[0].free ? await work() : null;
  });
}

type Runner = (tool: "pg_dump" | "pg_restore", args: string[], io: { input?: string; output?: string }) => Promise<void>;

async function execute(command: string, args: string[], env: NodeJS.ProcessEnv, io: { input?: string; output?: string }) {
  const child = spawn(command, args, { env, stdio: ["pipe", "pipe", "pipe"] });
  let problem = "";
  child.stderr.on("data", (chunk: Buffer) => {
    problem = (problem + chunk.toString()).slice(-4000);
  });
  const closed = new Promise<number | null>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  const streams: Promise<unknown>[] = [];
  if (io.input) streams.push(pipeline(createReadStream(io.input), child.stdin));
  else child.stdin.end();
  if (io.output) streams.push(pipeline(child.stdout, createWriteStream(io.output, { mode: 0o600 })));
  else child.stdout.resume();
  const [code, ...results] = await Promise.allSettled([closed, ...streams]);
  if (code.status === "rejected") throw code.reason;
  // Stopt het programma met een fout, dan breekt de invoer ook af. De melding van het programma zegt dan meer.
  if (code.value !== 0) throw new Error(`${command} ${args[0]} stopte met code ${code.value}: ${problem.trim()}`);
  const failed = results.find((result) => result.status === "rejected");
  if (failed?.status === "rejected") throw failed.reason;
}

function localRunner(): Runner {
  return (tool, args, io) => {
    const databaseAt = args.indexOf("--dbname") + 1;
    const url = urlOf(args[databaseAt]);
    // Het wachtwoord gaat niet als argument mee: argumenten zijn voor andere gebruikers van de server zichtbaar.
    const password = decodeURIComponent(url.password);
    url.password = "";
    return execute(path.join(process.env.POSTGRES_BIN ?? "", tool), args.with(databaseAt, url.toString()), { ...process.env, PGPASSWORD: password }, io);
  };
}

const dockerArgs = ["compose", "exec", "-T", "database"];
function dockerRunner(): Runner {
  const username = decodeURIComponent(liveUrl().username);
  return (tool, args, io) => execute("docker", [...dockerArgs, tool, "--username", username, ...args], process.env, io);
}

const state = globalThis as unknown as { backupRunner?: Runner };

/** De programma's van PostgreSQL op deze server, of anders die in de databasecontainer uit compose.yaml. */
async function getRunner(client: pg.Client): Promise<Runner> {
  if (state.backupRunner) return state.backupRunner;
  const { rows } = await client.query("select current_setting('server_version_num')::int / 10000 as major");
  const { major } = rows[0] as { major: number };
  try {
    const { stdout } = await run(path.join(process.env.POSTGRES_BIN ?? "", "pg_dump"), ["--version"]);
    if (Number(/(\d+)(\.\d+)?/.exec(stdout)?.[1]) >= major) return (state.backupRunner = localRunner());
  } catch {
    // Niet geïnstalleerd. Dan via Docker.
  }
  try {
    const { username } = liveUrl();
    const {
      rows: [{ id }],
    } = await client.query<{ id: string }>("select system_identifier::text as id from pg_control_system()");
    const { stdout } = await run("docker", [...dockerArgs, "psql", "--username", decodeURIComponent(username), "--dbname", databaseName(), "-Atc", "select system_identifier from pg_control_system()"], { timeout: 30_000 });
    // Alleen als de container echt dezelfde databaseserver is als die in DATABASE_URL.
    if (stdout.trim() === id) return (state.backupRunner = dockerRunner());
  } catch {
    // Geen Docker, of de container draait niet.
  }
  throw new BackupError(`Het programma pg_dump ontbreekt op de server. Installeer de PostgreSQL-client, versie ${major} of nieuwer, of zet de map ervan in POSTGRES_BIN.`);
}

/** Aantal regels en een controlegetal over de inhoud van elke tabel. */
async function checkTables(client: pg.Client): Promise<TableCheck[]> {
  // De tekstvorm van een regel hangt van deze instellingen af, dus overal gelijk.
  await client.query("set timezone = 'UTC'; set datestyle = 'ISO, YMD'; set intervalstyle = 'postgres'; set extra_float_digits = 1; set bytea_output = 'hex'");
  const { rows: tables } = await client.query<{ schema: string; table: string }>(
    "select schemaname as schema, tablename as table from pg_tables where schemaname not in ('pg_catalog', 'information_schema') order by 1, 2",
  );
  const checks: TableCheck[] = [];
  for (const { schema, table } of tables) {
    const name = `${schema}.${table}`;
    if (SKIPPED.includes(name)) continue;
    const { rows } = await client.query<{ rows: string; hash: string }>(
      `select count(*)::text as rows, coalesce(sum(hashtextextended(_regel::text, 0)::numeric), 0)::text as hash from ${quoted(schema)}.${quoted(table)} as _regel`,
    );
    checks.push({ name, ...rows[0] });
  }
  return checks;
}

const contentTables = [
  ["Bedrijven", "public.organization"],
  ["Gebruikers", "public.user"],
  ["Klanten", "public.customer"],
  ["Producten", "public.product"],
  ["Offertes", "public.quote"],
  ["Facturen", "public.invoice"],
] as const;
export const toContents = (tables: TableCheck[]) => contentTables.map(([label, name]) => ({ label, total: Number(tables.find((table) => table.name === name)?.rows ?? 0) }));

/** Schrijft de database naar een bestand. De controlegetallen horen bij precies hetzelfde moment als de kopie. */
export async function dumpDatabase(file: string, database = databaseName()) {
  return withClient(database, async (client) => {
    const execTool = await getRunner(client);
    await client.query("begin transaction isolation level repeatable read read only");
    const { rows } = await client.query("select pg_export_snapshot() as snapshot, current_setting('server_version_num')::int / 10000 as major, now() as moment");
    const { snapshot, major } = rows[0] as { snapshot: string; major: number };
    const tables = await checkTables(client);
    await execTool("pg_dump", ["--dbname", database, "--format=custom", "--no-owner", "--no-privileges", `--snapshot=${snapshot}`, ...SKIPPED.map((name) => `--exclude-table-data=${name}`)], { output: file });
    await client.query("commit");
    return { tables, postgres: major };
  });
}

const trialPrefix = () => `${databaseName().slice(0, 40)}_proef_`;
const replacedPrefix = () => `${databaseName().slice(0, 40)}_oud_`;

export async function dropDatabase(name: string) {
  await withClient("postgres", (client) => client.query(`drop database if exists ${quoted(name)} with (force)`));
}

/**
 * Herstelt wat is blijven staan doordat de server tijdens een controle of het terugzetten stopte.
 * Alleen aanroepen binnen withBackupLock.
 */
export async function recoverDatabases() {
  const names = await withClient("postgres", async (client) => {
    // Tijdens het omwisselen is de database heel even op slot.
    const { rows: closed } = await client.query("select 1 from pg_database where datname = $1 and not datallowconn", [databaseName()]);
    if (closed.length > 0) await client.query(`alter database ${quoted(databaseName())} with allow_connections true`);
    // Een vervangen database staat ook in de veiligheidsback-up.
    const { rows } = await client.query<{ datname: string }>("select datname from pg_database where starts_with(datname, $1) or starts_with(datname, $2)", [trialPrefix(), replacedPrefix()]);
    return rows.map((row) => row.datname);
  });
  for (const name of names) await dropDatabase(name);
}

/** Zet een kopie terug in een nieuwe, lege proefdatabase en vergelijkt elke tabel. De aanroeper ruimt de proefdatabase op. */
export async function restoreToTrial(file: string, expected: { tables: TableCheck[]; postgres: number }, onCreated: (name: string) => void) {
  const name = trialPrefix() + Date.now().toString(36);
  const execTool = await withClient("postgres", async (client) => {
    const runner = await getRunner(client);
    try {
      await client.query(`create database ${quoted(name)} template template0`);
    } catch (error) {
      if ((error as { code?: string }).code !== "42501") throw error;
      throw new BackupError("De databasegebruiker mag geen proefdatabase maken. Geef die gebruiker het recht CREATEDB.");
    }
    return runner;
  });
  onCreated(name);
  try {
    await execTool("pg_restore", ["--dbname", name, "--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction"], { input: file });
  } catch (error) {
    console.error("Terugzetten in de proefdatabase mislukt", error);
    throw new BackupError("De database uit deze back-up is niet terug te zetten.");
  }
  const { tables, major } = await withClient(name, async (client) => {
    const { rows } = await client.query("select current_setting('server_version_num')::int / 10000 as major");
    return { tables: await checkTables(client), major: Number(rows[0].major) };
  });
  const found = new Map(tables.map((table) => [table.name, table]));
  for (const table of expected.tables) {
    const actual = found.get(table.name);
    const label = table.name.replace(/^public\./, "");
    if (!actual) throw new BackupError(`De tabel ${label} ontbreekt in de back-up.`);
    if (actual.rows !== table.rows) throw new BackupError(`De tabel ${label} heeft ${actual.rows} regels in plaats van ${table.rows}.`);
    // Het controlegetal is alleen vergelijkbaar binnen dezelfde versie van PostgreSQL.
    if (major === expected.postgres && actual.hash !== table.hash) throw new BackupError(`De inhoud van de tabel ${label} is anders dan bij het maken van de back-up.`);
  }
  if (found.size !== expected.tables.length) throw new BackupError("De back-up bevat andere tabellen dan verwacht.");
  return name;
}

/** Maakt een oudere back-up geschikt voor deze versie van weFactly. */
export async function upgradeTrial(name: string) {
  const known = Math.max(...readMigrationFiles({ migrationsFolder: MIGRATIONS }).map((item) => item.folderMillis));
  await withClient(name, async (client) => {
    const { rows } = await client.query<{ last: string | null }>("select max(created_at)::text as last from drizzle.__drizzle_migrations");
    if (Number(rows[0].last) > known) throw new BackupError("Deze back-up komt uit een nieuwere versie van weFactly. Werk weFactly eerst bij.");
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS });
  });
}

/** Werkt de tabellen bij naar deze versie van weFactly. Alleen in het Docker-image; anders doet npm run db:migrate dit. `before` draait alleen als er al gegevens zijn. */
export async function updateDatabase(before?: () => Promise<void>) {
  await withClient(databaseName(), async (client) => {
    // Start er nog een weFactly tegelijk, dan wacht die hier.
    await client.query("select pg_advisory_lock(hashtext('wefactly-bijwerken'))");
    if (before) {
      const { rows } = await client.query<{ isFilled: boolean }>(`select to_regclass('drizzle.__drizzle_migrations') is not null as "isFilled"`);
      if (rows[0].isFilled) await before();
    }
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS });
  });
}

/** Wisselt de proefdatabase om met de echte. Lukt dat niet, dan blijft alles zoals het was. */
export async function swapDatabase(trial: string) {
  const live = databaseName();
  const replaced = replacedPrefix() + Date.now().toString(36);
  await withClient("postgres", async (client) => {
    await client.query(`alter database ${quoted(live)} with allow_connections false`);
    let isSwapped = false;
    try {
      await client.query("select pg_terminate_backend(pid, 5000) from pg_stat_activity where datname = any($1) and usename = current_user and pid <> pg_backend_pid()", [[live, trial]]);
      await client.query("begin");
      await client.query(`alter database ${quoted(live)} rename to ${quoted(replaced)}`);
      await client.query(`alter database ${quoted(trial)} rename to ${quoted(live)}`);
      await client.query("commit");
      isSwapped = true;
    } finally {
      if (!isSwapped) {
        await client.query("rollback").catch(() => {});
        await client.query(`alter database ${quoted(live)} with allow_connections true`);
      }
    }
    // De oude gegevens staan nog in de veiligheidsback-up.
    await client.query(`drop database ${quoted(replaced)} with (force)`).catch((error) => console.error(`Oude database ${replaced} is niet verwijderd`, error));
  });
}
