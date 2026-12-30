import type { Metadata } from "next";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { customer, invoice } from "@/db/schema";
import { today } from "@/lib/dates";
import { getDue, toDueFields } from "@/lib/invoice";
import { getMailedOn } from "@/lib/mail/log";
import { getReminderSettings } from "@/lib/reminder-store";
import { canManageOrganization } from "@/lib/roles";
import { requireOrganization } from "@/lib/session";

import { RemindersForm } from "./reminders-form";

export const metadata: Metadata = { title: "Herinneringen" };

export default async function ReminderSettingsPage() {
  const { organization } = await requireOrganization();
  const [settings, open, mailedOn] = await Promise.all([
    getReminderSettings(organization.id),
    db
      .select({ invoice })
      .from(invoice)
      .innerJoin(customer, and(eq(customer.id, invoice.customerId), eq(customer.organizationId, invoice.organizationId)))
      .where(and(eq(invoice.organizationId, organization.id), eq(invoice.status, "final"), isNull(invoice.settledOn), eq(customer.autoReminders, true))),
    getMailedOn(organization.id, "invoice"),
  ]);
  const date = today();
  const overdueCount = open.filter(({ invoice: row }) => mailedOn.has(row.id) && getDue(toDueFields(row), date)).length;
  return <RemindersForm settings={settings} overdueCount={overdueCount} canEdit={canManageOrganization(organization.role)} />;
}
