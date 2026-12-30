import "server-only";

import type pg from "pg";

/**
 * Haalt één bedrijf helemaal uit een database. Werkt op de echte database en op een teruggezette back-up,
 * daarom met gewone SQL: een oudere back-up heeft misschien nog niet alle tabellen van nu.
 */

type Target = { organizationId: string; userIds: string[] };

/** Accounts die alleen bij dit bedrijf horen. Een beheerder van weFactly blijft altijd bestaan. */
export async function findOrphans(client: Pick<pg.ClientBase, "query">, organizationId: string) {
  const { rows } = await client.query<{ id: string }>(
    `select u.id from "user" u
     where u.role is distinct from 'admin'
       and exists (select 1 from member m where m.user_id = u.id and m.organization_id = $1)
       and not exists (select 1 from member m where m.user_id = u.id and m.organization_id <> $1)`,
    [organizationId],
  );
  return rows.map((row) => row.id);
}

/** Alle bestanden van het bedrijf en de accounts, als pad in STORAGE_DIR. Oude logo's staan nog in facturen en offertes. */
async function listFiles(client: Pick<pg.ClientBase, "query">, { organizationId, userIds }: Target) {
  const { rows } = await client.query<{ name: string }>(
    `select 'producten/' || image_id || size as name from product, unnest(array['-groot.webp', '-klein.webp']) size where organization_id = $1 and image_id is not null
     union select 'logo/' || logo_id || '-groot.png' from (
       select logo_id::text from organization_settings where organization_id = $1
       union select parties->'company'->>'logoId' from invoice where organization_id = $1
       union select parties->'company'->>'logoId' from quote where organization_id = $1
     ) logos where logo_id is not null
     union select 'verzonden/' || id || '.pdf' from mail_message where organization_id = $1 and attachment_hash <> ''
     union select 'avatar/' || avatar_id || '-groot.webp' from "user" where id = any($2) and avatar_id is not null`,
    [organizationId, userIds],
  );
  // Een oudere back-up heeft nog geen tickets.
  const { rows: found } = await client.query<{ exists: boolean }>("select to_regclass('public.ticket_message') is not null as exists");
  const { rows: images } = found[0].exists
    ? await client.query<{ name: string }>("select 'tickets/' || m.image_id || '-groot.webp' as name from ticket_message m join ticket t on t.id = m.ticket_id where t.organization_id = $1 and m.image_id is not null", [organizationId])
    : { rows: [] };
  return [...rows, ...images].map((row) => row.name);
}

/** Verwijdert alles binnen de lopende transactie. Geeft de bestanden die daarna ook weg moeten, of null als er niets van dit bedrijf in stond. */
export async function purgeRows(client: Pick<pg.ClientBase, "query">, target: Target): Promise<string[] | null> {
  const { rows } = await client.query("select 1 from organization where id = $1 union all select 1 from \"user\" where id = any($2)", [target.organizationId, target.userIds]);
  if (rows.length === 0) return null;
  const files = await listFiles(client, target);
  // In deze volgorde, omdat facturen naar offertes, klanten en producten verwijzen. De rest gaat mee met het bedrijf.
  for (const table of ["invoice", "quote", "product", "customer"]) await client.query(`delete from ${table} where organization_id = $1`, [target.organizationId]);
  await client.query("delete from organization where id = $1", [target.organizationId]);
  // De nieuwsbrief hangt aan het e-mailadres. Een oudere back-up heeft die nog niet.
  const { rows: found } = await client.query<{ exists: boolean }>("select to_regclass('public.newsletter_subscriber') is not null as exists");
  if (found[0].exists) await client.query('delete from newsletter_subscriber where email in (select lower(email) from "user" where id = any($1))', [target.userIds]);
  await client.query('delete from "user" where id = any($1)', [target.userIds]);
  return files;
}
