// Maakt een bestaande gebruiker beheerder van heel weFactly: npm run beheerder -- naam@voorbeeld.nl
import pg from "pg";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Geef een e-mailadres op: npm run beheerder -- naam@voorbeeld.nl");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rowCount } = await client.query(`update "user" set role = 'admin' where email = $1`, [email]);
await client.end();

if (rowCount === 0) {
  console.error(`Geen gebruiker gevonden met ${email}. Registreer eerst in de app.`);
  process.exit(1);
}
console.log(`${email} is nu beheerder van weFactly.`);
