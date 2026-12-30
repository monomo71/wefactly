import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { member, organization } from "@/db/schema";
import { BILLING_SECRET_CONTEXT, getBillingSettings } from "@/lib/billing/settings";
import { getMollieRecurring, PaymentError } from "@/lib/online-payments/mollie";
import { decrypt } from "@/lib/secrets";
import { requirePlatformAdmin } from "@/lib/session";

import { BillingForm } from "./billing-form";

export const metadata: Metadata = { title: "Betalen instellen" };

export default async function BillingPage() {
  const { user } = await requirePlatformAdmin();
  const [settings, companies] = await Promise.all([
    getBillingSettings(),
    db.select({ value: organization.id, label: organization.name }).from(member).innerJoin(organization, eq(organization.id, member.organizationId)).where(eq(member.userId, user.id)).orderBy(asc(organization.name)),
  ]);
  let problem = "";
  if (settings) {
    try {
      const key = decrypt(settings.secret, BILLING_SECRET_CONTEXT);
      if (!key) throw new PaymentError("De bewaarde sleutel is niet meer te openen. Vul hem opnieuw in.");
      if (!settings.sellerId) throw new PaymentError("Kies opnieuw in welk bedrijf de facturen moeten komen.");
      if (!(await getMollieRecurring(key)).canCollect) throw new PaymentError("Automatische incasso staat uit bij Mollie. Pakketten kunnen nu niet worden verlengd.");
    } catch (error) {
      if (!(error instanceof PaymentError)) throw error;
      problem = error.message;
    }
  }
  return <BillingForm key={settings?.updatedAt.getTime()} settings={settings && { sellerId: settings.sellerId ?? "", isTest: settings.isTest }} companies={companies} problem={problem} />;
}
