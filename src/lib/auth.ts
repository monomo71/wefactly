import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, organization } from "better-auth/plugins";

import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  appName: "weFactly",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  plugins: [
    // Een organisatie is een klant van weFactly. Alle bedrijfsdata hangt aan een organisatie.
    organization({
      organizationLimit: 5,
      organizationHooks: {
        afterCreateOrganization: async ({ organization: created }) => {
          await db
            .insert(schema.customerGroup)
            .values(["Zakelijk", "Particulier"].map((name) => ({ organizationId: created.id, name })))
            .onConflictDoNothing();
          await db
            .insert(schema.productUnit)
            .values(["stuk", "uur", "dag", "maand", "meter", "m²", "kg", "km"].map((name) => ({ organizationId: created.id, name })))
            .onConflictDoNothing();
        },
      },
    }),
    // Rol "admin" op een gebruiker is de beheerder van heel weFactly, niet van een organisatie.
    admin(),
    // Moet als laatste staan.
    nextCookies(),
  ],
});
