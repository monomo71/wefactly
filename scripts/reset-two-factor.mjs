// Laat iemand inloggen in twee stappen opnieuw instellen: npm run inloggen:herstel -- naam@voorbeeld.nl
// Voor een beheerder die zijn telefoon en herstelcodes kwijt is. Met --iedereen geldt het voor alle gebruikers, na verhuizen zonder de oude BETTER_AUTH_SECRET.
import pg from "pg";

const target = process.argv[2]?.trim().toLowerCase();
if (!target) {
  console.error("Geef een e-mailadres op: npm run inloggen:herstel -- naam@voorbeeld.nl");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const everyone = target === "--iedereen";
const { rows } = await client.query(`update "user" set two_factor_enabled = false where $1 or email = $2 returning id`, [everyone, target]);
const ids = rows.map((row) => row.id);
await client.query("delete from two_factor where user_id = any($1)", [ids]);
await client.query("delete from session where user_id = any($1)", [ids]);
await client.query("delete from verification where value = any($1) and identifier like 'trust-device-%'", [ids]);
await client.end();

if (ids.length === 0) {
  console.error(everyone ? "Er zijn nog geen gebruikers." : `Geen gebruiker gevonden met ${target}.`);
  process.exit(1);
}
console.log(everyone ? `${ids.length} gebruikers stellen bij het inloggen de tweede stap opnieuw in.` : `${target} stelt bij het inloggen de tweede stap opnieuw in.`);
