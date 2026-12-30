import type { Metadata } from "next";

import { requireOrganization } from "@/lib/session";
import { scopeOf } from "@/lib/ticket-scope";
import { getTicket, listTickets } from "@/lib/ticket-store";

import { HelpView } from "./help-view";

export const metadata: Metadata = { title: "Hulp" };

export default async function HelpPage({ searchParams }: { searchParams: Promise<{ bekijk?: string | string[] }> }) {
  const { user, organization } = await requireOrganization();
  const scope = scopeOf(organization, user.id);
  const { bekijk } = await searchParams;
  const opened = typeof bekijk === "string" ? await getTicket(bekijk, scope, { markRead: !organization.visit }) : null;
  return <HelpView tickets={await listTickets(scope)} opened={opened} />;
}
