"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNotNull } from "drizzle-orm";

import { db } from "@/db";
import { billingSettings, member, organization, subscription, subscriptionPayment } from "@/db/schema";
import { BILLING_SECRET_CONTEXT, getBillingSettings } from "@/lib/billing/settings";
import { syncPlanPayments } from "@/lib/billing/subscriptions";
import { toCompanyParty } from "@/lib/document-data";
import type { FormResult } from "@/lib/form-result";
import { missingOfCompany } from "@/lib/invoice-finalize";
import { findMollieMandate, getMollieRecurring, isMollieKey, isMollieTestKey, PaymentError } from "@/lib/online-payments/mollie";
import { decrypt, encrypt } from "@/lib/secrets";
import { requirePlatformAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";

const wrongKey = (message: string): FormResult => ({ ok: false, errors: { apiKey: message } });

/** Controleert of het bedrijf klanten een geldige factuur kan sturen. */
async function checkSeller(userId: string, sellerId: string) {
  const [seller] = await db
    .select({ id: organization.id, name: organization.name })
    .from(organization)
    .innerJoin(member, and(eq(member.organizationId, organization.id), eq(member.userId, userId)))
    .where(eq(organization.id, sellerId));
  if (!seller) return "Kies een bedrijf waar je zelf bij hoort.";
  const missing = missingOfCompany(toCompanyParty(await getSettings(seller)));
  return missing.length > 0 ? `Vul eerst de gegevens van ${seller.name} aan bij Instellingen > Bedrijf: ${missing.join(", ")}.` : null;
}

export async function saveBilling(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  const { user } = await requirePlatformAdmin();
  const sellerId = String(values.sellerId ?? "");
  const problem = await checkSeller(user.id, sellerId);
  if (problem) return { ok: false, errors: { sellerId: problem } };
  const existing = await getBillingSettings();
  const key = String(values.apiKey ?? "").trim() || (existing && decrypt(existing.secret, BILLING_SECRET_CONTEXT)) || "";
  if (!key) return wrongKey("Vul je API-sleutel van Mollie in.");
  if (!isMollieKey(key)) return wrongKey("Een API-sleutel begint met live_ of test_. Kopieer hem helemaal.");
  const isTest = isMollieTestKey(key);
  const isOtherMode = existing !== null && existing.isTest !== isTest;
  try {
    const { first, canCollect } = await getMollieRecurring(key);
    if (first.length === 0) return wrongKey("Er staat nog geen betaalmethode aan waarmee klanten kunnen beginnen. Zet bij Mollie eerst iDEAL aan.");
    if (!canCollect) return wrongKey("Automatische incasso staat nog uit. Zet bij Mollie SEPA-incasso aan, anders kan een pakket niet worden verlengd.");
    const [live] = await db
      .select({ customerId: subscription.providerCustomerId })
      .from(subscription)
      .where(and(eq(subscription.isTest, false), isNotNull(subscription.paidUntil), isNotNull(subscription.providerCustomerId)))
      .limit(1);
    if (live && isTest) return wrongKey("Er zijn klanten met een echt betaald pakket. Je kunt daarom niet terug naar een testsleutel.");
    // Machtigingen horen bij één Mollie-account en gaan niet mee naar een ander.
    if (live?.customerId) {
      const isKnown = await findMollieMandate(key, live.customerId).then(
        () => true,
        (error: unknown) => {
          if (error instanceof PaymentError && error.isRefused) return false;
          throw error;
        },
      );
      if (!isKnown) return wrongKey("Deze sleutel hoort bij een ander Mollie-account. Je klanten hebben daar geen machtiging gegeven.");
    }
  } catch (error) {
    if (!(error instanceof PaymentError)) throw error;
    return wrongKey(error.message);
  }
  if (existing) await syncPlanPayments();
  const row = { sellerId, secret: encrypt(key, BILLING_SECRET_CONTEXT), isTest };
  await db.transaction(async (tx) => {
    if (isOtherMode) {
      // Klanten en machtigingen uit de testmodus bestaan niet in het echte account.
      await tx.delete(subscriptionPayment).where(eq(subscriptionPayment.isTest, !isTest));
      await tx.delete(subscription).where(eq(subscription.isTest, !isTest));
    }
    await tx.insert(billingSettings).values({ id: 1, ...row }).onConflictDoUpdate({ target: billingSettings.id, set: { ...row, updatedAt: new Date() } });
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeBilling(): Promise<FormResult> {
  await requirePlatformAdmin();
  await syncPlanPayments();
  await db.delete(billingSettings);
  revalidatePath("/", "layout");
  return { ok: true };
}
