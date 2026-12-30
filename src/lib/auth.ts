import { after } from "next/server";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, organization } from "better-auth/plugins";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { notifyMemberJoined } from "@/lib/notifications";
import { sendPasswordMail, sendVerificationMail } from "@/lib/mail/platform";

export const auth = betterAuth({
  appName: "weFactly",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  // input: false, zodat een foto alleen via saveAccount kan worden gekozen.
  user: { additionalFields: { avatarId: { type: "string", required: false, input: false } } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) => sendPasswordMail(user, url),
    // Wie de link uit de mail gebruikt, heeft ook bewezen dat het adres klopt.
    onPasswordReset: async ({ user }) => {
      await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, user.id));
    },
  },
  // Of bevestigen verplicht is, bepaalt requireSession.
  emailVerification: {
    sendOnSignUp: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: ({ user, url }) => sendVerificationMail(user, url),
  },
  // Mailen gebeurt na het antwoord. Zo is aan de wachttijd niet te zien of een account bestaat.
  advanced: { backgroundTasks: { handler: (task) => after(() => task) } },
  plugins: [
    // Een organisatie is een klant van weFactly. Alle bedrijfsdata hangt aan een organisatie.
    organization({
      organizationLimit: 5,
      organizationHooks: {
        afterAcceptInvitation: async ({ member, user, organization: joined }) => {
          await notifyMemberJoined(joined.id, { id: member.id, userId: user.id, name: user.name, email: user.email });
        },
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
