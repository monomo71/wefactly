"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { paymentAccount } from "@/db/schema";
import { refused } from "@/lib/access";
import { type FormResult, notAllowed } from "@/lib/form-result";
import { getPaymentAccount, paymentContext, syncOpenPayments } from "@/lib/online-payments";
import { getMollieMethods, isMollieKey, isMollieTestKey, PaymentError } from "@/lib/online-payments/mollie";
import { canManageOrganization } from "@/lib/roles";
import { encrypt } from "@/lib/secrets";
import { requireOrganization } from "@/lib/session";

const PATH = "/instellingen/online-betalen";

export async function saveMollie(values: Record<string, FormDataEntryValue>): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  const thankCustomer = "thankCustomer" in values;
  const key = String(values.apiKey ?? "").trim();
  const ofAccount = and(eq(paymentAccount.organizationId, organization.id), eq(paymentAccount.provider, "mollie"));
  const existing = await getPaymentAccount(organization.id);
  if (!key) {
    if (!existing) return { ok: false, errors: { apiKey: "Vul je API-sleutel van Mollie in." } };
    await db.update(paymentAccount).set({ thankCustomer }).where(ofAccount);
    revalidatePath(PATH);
    return { ok: true };
  }
  if (!isMollieKey(key)) return { ok: false, errors: { apiKey: "Een API-sleutel begint met live_ of test_. Kopieer hem helemaal." } };
  try {
    if ((await getMollieMethods(key)).length === 0) return { ok: false, errors: { apiKey: "Er staat nog geen betaalmethode aan. Zet bij Mollie eerst bijvoorbeeld iDEAL aan." } };
  } catch (error) {
    if (!(error instanceof PaymentError)) throw error;
    return { ok: false, errors: { apiKey: error.message } };
  }
  // Betalingen die nog lopen zijn straks misschien niet meer op te vragen met de nieuwe sleutel.
  if (existing) await syncOpenPayments({ organizationId: organization.id });
  const row = { secret: encrypt(key, paymentContext(organization.id)), isTest: isMollieTestKey(key), thankCustomer };
  await db
    .insert(paymentAccount)
    .values({ organizationId: organization.id, provider: "mollie", ...row })
    .onConflictDoUpdate({ target: [paymentAccount.organizationId, paymentAccount.provider], set: { ...row, updatedAt: new Date() } });
  revalidatePath(PATH);
  return { ok: true };
}

export async function removeMollie(): Promise<FormResult> {
  const { organization } = await requireOrganization();
  if (organization.restriction) return refused(organization.restriction);
  if (!canManageOrganization(organization.role)) return notAllowed;
  await syncOpenPayments({ organizationId: organization.id });
  await db.delete(paymentAccount).where(and(eq(paymentAccount.organizationId, organization.id), eq(paymentAccount.provider, "mollie")));
  revalidatePath(PATH);
  return { ok: true };
}
